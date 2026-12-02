import { createAnthropic } from "@ai-sdk/anthropic"
import { createOpenAI } from "@ai-sdk/openai"
import { isStepCount, LanguageModel, streamText, tool, ToolSet } from "ai"
import {
  IAgentStreamInput,
  IAgentTool,
  IChatModelGateway,
  IChatUsage,
  TAgentEvent,
} from "@/domain/ask/ports/chat-model.gateway"
import { ITokenizer } from "@/domain/documents/ports/tokenizer.gateway"
import { AppError } from "@/domain/shared/app-error"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"
import { INFRA_TOKENS } from "@/infrastructure/tokens"

// USD per 1M tokens: [input, output]. Unknown models are recorded at 0
const PRICE_PER_MILLION: Record<string, [number, number]> = {
  "claude-sonnet-5-5": [3, 15],
  "claude-haiku-5-5": [1, 5],
  "claude-opus-5-5": [5, 25],
  "gpt-4.1-mini": [0.4, 1.6],
}

type TTokenCounts = { inputTokens?: number; outputTokens?: number }

export interface IAiSdkChatModelConfig {
  provider: "anthropic" | "openai"
  model: string
  anthropicApiKey?: string
  openAiApiKey: string
  temperature: number
  maxOutputTokens: number
}

@injectable()
export class AiSdkChatModelGateway implements IChatModelGateway {
  private readonly model: LanguageModel

  constructor(
    @inject(INFRA_TOKENS.AiSdkChatModelConfig)
    private readonly config: IAiSdkChatModelConfig,
    @inject(TOKENS.Tokenizer) private readonly tokenizer: ITokenizer
  ) {
    this.model =
      config.provider === "anthropic"
        ? createAnthropic({ apiKey: config.anthropicApiKey })(config.model)
        : createOpenAI({ apiKey: config.openAiApiKey })(config.model)
  }

  private toUsage(usage: TTokenCounts, startedAt: number): IChatUsage {
    const inputTokens = usage.inputTokens ?? 0
    const outputTokens = usage.outputTokens ?? 0
    const [inputPrice, outputPrice] = PRICE_PER_MILLION[this.config.model] ?? [
      0, 0,
    ]

    return {
      model: this.config.model,
      inputTokens,
      outputTokens,
      costUsd: (inputTokens * inputPrice + outputTokens * outputPrice) / 1e6,
      latencyMs: Math.round(performance.now() - startedAt),
    }
  }

  streamAgent(input: IAgentStreamInput) {
    const startedAt = performance.now()
    const { promise: usage, resolve } = Promise.withResolvers<IChatUsage>()
    let streamedText = ""

    // Stopped or failed mid-answer: the provider still bills the prompt and
    // what it streamed, so count them ourselves (cl100k, close enough to cost)
    const estimate = () =>
      this.toUsage(
        {
          inputTokens: this.tokenizer.count(
            `${input.instructions}\n${input.prompt}`
          ),
          outputTokens: this.tokenizer.count(streamedText),
        },
        startedAt
      )

    const result = streamText({
      model: this.model,
      instructions: input.instructions,
      prompt: input.prompt,
      tools: toToolSet(input.tools),
      stopWhen: isStepCount(input.maxSteps),
      // Claude 5 models ignore temperature and the SDK warns on every call
      temperature:
        this.config.provider === "anthropic"
          ? undefined
          : this.config.temperature,
      maxOutputTokens: this.config.maxOutputTokens,
      abortSignal: input.abortSignal,
      maxRetries: 1,
      onEnd: ({ totalUsage }) => resolve(this.toUsage(totalUsage, startedAt)),
      // Only completed steps report usage: estimate when none completed
      onAbort: ({ steps }) => {
        const sumOf = (key: keyof TTokenCounts) =>
          steps.reduce((sum, s) => sum + (s.usage[key] ?? 0), 0)

        if (sumOf("inputTokens") === 0) return resolve(estimate())

        resolve(
          this.toUsage(
            {
              inputTokens: sumOf("inputTokens"),
              outputTokens: sumOf("outputTokens"),
            },
            startedAt
          )
        )
      },
      onError: () => resolve(estimate()),
    })

    // streamText swallows errors; surface them so the route can report one
    async function* events(): AsyncGenerator<TAgentEvent> {
      let needsBreak = false

      for await (const part of result.stream) {
        switch (part.type) {
          case "text-delta": {
            // Text written before a tool call and after it: keep them apart
            const text =
              needsBreak && streamedText ? `\n\n${part.text}` : part.text
            needsBreak = false
            streamedText += text
            yield { type: "text-delta", text }
            break
          }
          case "start-step":
            needsBreak = true
            break
          case "tool-call":
            yield { type: "tool-call", toolName: part.toolName }
            break
          case "tool-result":
            yield { type: "tool-result", toolName: part.toolName }
            break
          case "tool-error":
            yield {
              type: "tool-error",
              toolName: part.toolName,
              error: part.error,
            }
            break
          case "error":
            throw new AppError(
              "INTERNAL",
              502,
              "The answer could not be generated",
              { cause: part.error }
            )
        }
      }
    }

    return { events: events(), usage }
  }
}

// The domain's tools as AI SDK tools; their execute already closes over the user
const toToolSet = (tools: IAgentTool[]): ToolSet =>
  Object.fromEntries(
    tools.map((t) => [
      t.name,
      tool({
        description: t.description,
        inputSchema: t.inputSchema,
        execute: async (args: unknown) => await t.execute(args),
      }),
    ])
  )
