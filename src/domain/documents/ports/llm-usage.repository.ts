export interface IRecordLlmUsageInput {
  workspaceId: string
  // null for worker-side calls
  userId: string | null
  kind: "embed" | "chat"
  model: string
  inputTokens: number
  outputTokens: number
  costUsd: number
  latencyMs: number
}

export interface ILlmUsageRepository {
  record(input: IRecordLlmUsageInput): Promise<void>
}
