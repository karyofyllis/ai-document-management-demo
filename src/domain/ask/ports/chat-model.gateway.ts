export interface IChatStreamInput {
  instructions: string
  prompt: string
  abortSignal?: AbortSignal
}

export interface IChatUsage {
  model: string
  inputTokens: number
  outputTokens: number
  costUsd: number
  latencyMs: number
}

export interface IChatStream {
  textStream: AsyncIterable<string>
  // Settles once the stream ends, also after an abort
  usage: Promise<IChatUsage>
}

export interface IChatModelGateway {
  stream(input: IChatStreamInput): IChatStream
}
