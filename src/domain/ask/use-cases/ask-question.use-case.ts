import { IActor } from "@/domain/shared/actor"
import { AppError } from "@/domain/shared/app-error"
import {
  isConversationId,
  toConversationTitle,
  TTurnStatus,
} from "@/domain/ask/entities/conversation.entity"
import { ICitation } from "@/domain/ask/entities/source.entity"
import {
  ASK_INSTRUCTIONS,
  buildAskPrompt,
  NOT_FOUND_ANSWER,
} from "@/domain/ask/lib/build-prompt"
import { SearchSources } from "@/domain/ask/lib/search-sources"
import { TurnCitations } from "@/domain/ask/lib/turn-citations"
import {
  IChatModelGateway,
  IChatStream,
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
  scope: IReaderScope
  turnId: string
  citations: ICitation[]
  reservation: IReservation
}

export interface IAskAnswer {
  citations: ICitation[]
  textStream: AsyncIterable<string>
}

async function* single(text: string) {
  yield text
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
        { scope, turnId, citations: [], reservation },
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
    const { scope, turnId, reservation } = turn
    const sources = await this.searchSources.search(
      scope,
      question,
      SOURCES_LIMIT,
      abortSignal
    )

    if (sources.length === 0) {
      await this.finishTurn(scope, turnId, {
        answer: NOT_FOUND_ANSWER,
        citations: [],
        status: "complete",
      })
      await this.release(reservation)

      return { citations: [], textStream: single(NOT_FOUND_ANSWER) }
    }

    // Stopped while searching: do not start (and pay for) the answer
    abortSignal?.throwIfAborted()

    const citations = new TurnCitations().add(sources)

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

    const chat = this.chatModel.stream({
      instructions: ASK_INSTRUCTIONS,
      prompt,
      abortSignal,
    })

    return {
      citations,
      textStream: this.saveAfter(chat, { ...turn, citations }, abortSignal),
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
    chat: IChatStream,
    turn: ITurnRef,
    abortSignal?: AbortSignal
  ) {
    const { scope, turnId, citations, reservation } = turn
    let answer = ""
    let status: TTurnStatus = "stopped"

    try {
      for await (const delta of chat.textStream) {
        answer += delta
        yield delta
      }

      status = abortSignal?.aborted ? "stopped" : "complete"
    } catch (error) {
      status = abortSignal?.aborted ? "stopped" : "failed"
      throw error
    } finally {
      await this.finishTurn(scope, turnId, { answer, citations, status })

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
