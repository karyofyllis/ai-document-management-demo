import { z } from "zod"

export interface IAgentTool<TInput = unknown> {
  name: string
  description: string
  inputSchema: z.ZodType<TInput>
  // Read tools run on their own; propose tools only store a suggestion for the user to approve
  kind: "read" | "propose"
  // Text for the model; anything taken from documents is escaped data
  execute(input: TInput): Promise<string>
}

export interface IAgentStreamInput {
  instructions: string
  prompt: string
  tools: IAgentTool[]
  // Model calls in one turn: each tool round trip is a step
  maxSteps: number
  abortSignal?: AbortSignal
}

export type TAgentEvent =
  | { type: "text-delta"; text: string }
  | { type: "tool-call"; toolName: string }
  | { type: "tool-result"; toolName: string }
  | { type: "tool-error"; toolName: string; error: unknown }

export interface IChatUsage {
  model: string
  inputTokens: number
  outputTokens: number
  costUsd: number
  latencyMs: number
}

export interface IAgentStream {
  events: AsyncIterable<TAgentEvent>
  // Settles once the stream ends, also after an abort; sums every step
  usage: Promise<IChatUsage>
}

export interface IChatModelGateway {
  streamAgent(input: IAgentStreamInput): IAgentStream
}
