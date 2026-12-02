import { IActor } from "@/domain/shared/actor"
import { AppError } from "@/domain/shared/app-error"
import {
  isConversationId,
  toConversationTitle,
  TTurnStatus,
} from "@/domain/ask/entities/conversation.entity"
import { ICitation } from "@/domain/ask/entities/source.entity"
import { IAgentAction } from "@/domain/agent/entities/agent-action.entity"
import { AgentToolbox } from "@/domain/agent/lib/agent-toolbox"
import { ASK_INSTRUCTIONS, buildAskPrompt } from "@/domain/ask/lib/build-prompt"
import { SearchSources } from "@/domain/ask/lib/search-sources"
import { TurnCitations } from "@/domain/ask/lib/turn-citations"
import {
  IAgentStream,
  IChatModelGateway,
} from "@/domain/ask/ports/chat-model.gateway"
import { IConversationRepository } from "@/domain/ask/ports/conversation.repository"
import { IAgentActionRepository } from "@/domain/agent/ports/agent-action.repository"
import { IReaderScope } from "@/domain/documents/entities/document-access.entity"
import { ILlmUsageRepository } from "@/domain/documents/ports/llm-usage.repository"
import { ITokenizer } from "@/domain/documents/ports/tokenizer.gateway"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { ILogger } from "@/domain/shared/ports/logger"
import {
  IRateLimit,
  IRateLimiterGateway,
} from "@/domain/shared/ports/rate-limiter.gateway"
import { rateLimitKey, takeOrThrow } from "@/domain/shared/rate-limit"
import { TOKENS } from "@/domain/shared/tokens"

export const ASK_QUESTION_MAX_LENGTH = 2000

const SOURCES_LIMIT = 8

// Every agent step sends the whole context again, so the rate limit reserves for all of them
export const MAX_AGENT_STEPS = 6

export interface IAskInput {
  conversationId: string
  // The chat client's message id: asking again with it overwrites the same turn
  messageId: string
  question: string
}

// Tokens held in the ask bucket for this turn, corrected once the real usage is known
interface IReservation {
  key: string
  tokens: number
}

interface ITurnRef {
  actor: IActor
  scope: IReaderScope
  conversationId: string
  turnId: string
  citations: TurnCitations
  reservation: IReservation
}

// What the route streams: answer text, the growing source list, suggested changes and tool activity
export type TAskEvent =
  | { type: "text"; text: string }
  | { type: "citations"; citations: ICitation[] }
  | { type: "action"; action: IAgentAction }
  | { type: "tool"; toolName: string }

export interface IAskAnswer {
  // Sources found before the model starts; searches add more through events
  citations: ICitation[]
  events: AsyncIterable<TAskEvent>
}

export interface IAskQuestionCommand {
  actor: IActor
  workspaceId: string
  input: IAskInput
  abortSignal?: AbortSignal
}

@injectable()
export class AskQuestion {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(SearchSources) private readonly searchSources: SearchSources,
    @inject(AgentToolbox) private readonly toolbox: AgentToolbox,
    @inject(TOKENS.ChatModelGateway)
    private readonly chatModel: IChatModelGateway,
    @inject(TOKENS.LlmUsageRepository)
    private readonly usageRepo: ILlmUsageRepository,
    @inject(TOKENS.ConversationRepository)
    private readonly conversationRepo: IConversationRepository,
    @inject(TOKENS.AgentActionRepository)
    private readonly actionRepo: IAgentActionRepository,
    @inject(TOKENS.Tokenizer) private readonly tokenizer: ITokenizer,
    @inject(TOKENS.RateLimiterGateway)
    private readonly rateLimiter: IRateLimiterGateway,
    @inject(TOKENS.AskRateLimit) private readonly rateLimit: IRateLimit,
    @inject(TOKENS.ChatMaxOutputTokens)
    private readonly maxOutputTokens: number,
    @inject(TOKENS.Logger) private readonly logger: ILogger
  ) {}

  async execute({
    actor,
    workspaceId,
    input,
    abortSignal,
  }: IAskQuestionCommand): Promise<IAskAnswer> {
    const scope = await this.allowedDocuments.execute({
      actor,
      workspaceId,
      minRole: "viewer",
    })

    if (!isConversationId(input.conversationId) || !input.messageId) {
      throw new AppError("BAD_REQUEST", 400, "Invalid conversation")
    }

    const trimmed = input.question.trim()
    if (!trimmed || trimmed.length > ASK_QUESTION_MAX_LENGTH) {
      throw new AppError(
        "BAD_REQUEST",
        400,
        "Ask a question up to 2000 characters"
      )
    }

    // Checked before anything is saved or paid for; topped up once the prompt is built
    const reservation: IReservation = {
      key: rateLimitKey("ask", actor.id),
      tokens: this.tokensFor(trimmed),
    }

    await takeOrThrow(this.rateLimiter, {
      key: reservation.key,
      cost: reservation.tokens,
      limit: this.rateLimit,
    })

    let turnId: string
    try {
      await this.ensureConversation(scope, input.conversationId, trimmed)
      turnId = await this.conversationRepo.startTurn({
        workspaceId,
        conversationId: input.conversationId,
        clientMessageId: input.messageId,
        question: trimmed,
      })
    } catch (error) {
      await this.release(reservation)
      throw error
    }

    // Nothing streams yet: a failure here must not leave the turn "answering"
    try {
      // Asked again with the same message: the earlier attempt's cards can no longer be approved, and are hidden
      await this.actionRepo.supersedeTurn(workspaceId, turnId)

      return await this.answer(
        {
          actor,
          scope,
          conversationId: input.conversationId,
          turnId,
          citations: new TurnCitations(),
          reservation,
        },
        trimmed,
        abortSignal
      )
    } catch (error) {
      await this.finishTurn(scope, turnId, {
        answer: "",
        citations: [],
        status: abortSignal?.aborted ? "stopped" : "failed",
      })
      await this.release(reservation)
      throw error
    }
  }

  private async answer(
    turn: ITurnRef,
    question: string,
    abortSignal?: AbortSignal
  ): Promise<IAskAnswer> {
    const { actor, scope, conversationId, turnId, citations, reservation } =
      turn
    const sources = await this.searchSources.search(
      scope,
      question,
      SOURCES_LIMIT,
      abortSignal
    )

    // Stopped while searching: do not start (and pay for) the answer
    abortSignal?.throwIfAborted()

    // Always asked, also without sources: the request may be a change, not a question
    citations.add(sources)
    const prompt = buildAskPrompt(question, sources)

    // Sources made the prompt longer than the first estimate: hold the difference too
    const extra = this.tokensFor(prompt) - reservation.tokens
    if (extra > 0) {
      await this.rateLimiter.adjust({
        key: reservation.key,
        cost: extra,
        limit: this.rateLimit,
      })
      reservation.tokens += extra
    }

    // Suggestions arrive while a tool runs; the stream hands them on after its result
    const proposed: IAgentAction[] = []
    const tools = this.toolbox.build({
      actor,
      scope,
      conversationId,
      turnId,
      citations,
      abortSignal,
      onAction: (action) => proposed.push(action),
    })

    const chat = this.chatModel.streamAgent({
      instructions: ASK_INSTRUCTIONS,
      prompt,
      tools,
      maxSteps: MAX_AGENT_STEPS,
      abortSignal,
    })

    return {
      citations: citations.list,
      events: this.saveAfter(chat, turn, proposed, abortSignal),
    }
  }

  // A chat id that exists but is not this user's in this workspace is a 404
  private async ensureConversation(
    scope: IReaderScope,
    conversationId: string,
    question: string
  ) {
    const owned = await this.conversationRepo.findOwned(
      scope.workspaceId,
      scope.userId,
      conversationId
    )
    if (owned) return

    const existing = await this.conversationRepo.findById(conversationId)
    if (existing) {
      throw new AppError("NOT_FOUND", 404, "Conversation not found")
    }

    await this.conversationRepo.create({
      id: conversationId,
      workspaceId: scope.workspaceId,
      userId: scope.userId,
      title: toConversationTitle(question),
    })
  }

  // Runs the finally block on completion, error and when the reader stops early
  private async *saveAfter(
    chat: IAgentStream,
    turn: ITurnRef,
    proposed: IAgentAction[],
    abortSignal?: AbortSignal
  ): AsyncGenerator<TAskEvent> {
    const { scope, turnId, citations, reservation } = turn
    let answer = ""
    let status: TTurnStatus = "stopped"

    try {
      for await (const event of chat.events) {
        if (event.type === "text-delta") {
          answer += event.text
          yield { type: "text", text: event.text }
          continue
        }

        if (event.type === "tool-call") {
          yield { type: "tool", toolName: event.toolName }
          continue
        }

        // A tool that crashed: the model is told it failed, and we want to know why
        if (event.type === "tool-error") {
          this.logger.error("agent tool failed", {
            workspaceId: scope.workspaceId,
            turnId,
            toolName: event.toolName,
            error: event.error,
          })
        }

        for (const action of proposed.splice(0))
          yield { type: "action", action }
        if (event.toolName === "search_documents") {
          yield { type: "citations", citations: citations.list }
        }
      }

      status = abortSignal?.aborted ? "stopped" : "complete"
    } catch (error) {
      status = abortSignal?.aborted ? "stopped" : "failed"
      throw error
    } finally {
      await this.finishTurn(scope, turnId, {
        answer,
        citations: citations.list,
        status,
      })

      const usage = await chat.usage.catch(() => null)

      if (usage) {
        await this.recordUsage({
          workspaceId: scope.workspaceId,
          userId: scope.userId,
          kind: "chat",
          ...usage,
        })

        // Give back what the turn did not use; without usage the reservation stays
        const used = usage.inputTokens + usage.outputTokens
        await this.rateLimiter.adjust({
          key: reservation.key,
          cost: used - reservation.tokens,
          limit: this.rateLimit,
        })
      }
    }
  }

  private tokensFor(prompt: string) {
    const input = this.tokenizer.count(`${ASK_INSTRUCTIONS}\n${prompt}`)

    return (input + this.maxOutputTokens) * MAX_AGENT_STEPS
  }

  private async release(reservation: IReservation) {
    await this.rateLimiter.adjust({
      key: reservation.key,
      cost: -reservation.tokens,
      limit: this.rateLimit,
    })
  }

  // The answer was already streamed: a failed save must not turn it into an error
  private async finishTurn(
    scope: IReaderScope,
    turnId: string,
    input: Parameters<IConversationRepository["finishTurn"]>[2]
  ) {
    await this.conversationRepo
      .finishTurn(scope.workspaceId, turnId, input)
      .catch((error) => {
        this.logger.error("turn not saved", {
          workspaceId: scope.workspaceId,
          turnId,
          status: input.status,
          error,
        })
      })
  }

  // Usage is bookkeeping: a failed insert must not break the answer
  private async recordUsage(
    input: Parameters<ILlmUsageRepository["record"]>[0]
  ) {
    await this.usageRepo.record(input).catch((error) => {
      this.logger.warn("chat usage not recorded", {
        workspaceId: input.workspaceId,
        error,
      })
    })
  }
}
