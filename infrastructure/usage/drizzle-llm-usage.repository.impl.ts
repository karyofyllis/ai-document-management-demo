import { llmUsage } from "@/db/schema"
import {
  ILlmUsageRepository,
  IRecordLlmUsageInput,
} from "@/domain/documents/ports/llm-usage.repository"
import { TDb } from "@/infrastructure/db/client"

export class DrizzleLlmUsageRepository implements ILlmUsageRepository {
  constructor(private readonly db: TDb) {}

  async record(input: IRecordLlmUsageInput) {
    await this.db.insert(llmUsage).values({
      ...input,
      costUsd: input.costUsd.toFixed(6),
    })
  }
}
