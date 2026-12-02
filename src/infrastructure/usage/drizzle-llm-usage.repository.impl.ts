import { llmUsage } from "@/db/schema"
import {
  ILlmUsageRepository,
  IRecordLlmUsageInput,
} from "@/domain/documents/ports/llm-usage.repository"
import { TDb } from "@/infrastructure/db/client"
import { inject, injectable } from "@/domain/shared/di"
import { INFRA_TOKENS } from "@/infrastructure/tokens"

@injectable()
export class DrizzleLlmUsageRepository implements ILlmUsageRepository {
  constructor(@inject(INFRA_TOKENS.Db) private readonly db: TDb) {}

  async record(input: IRecordLlmUsageInput) {
    await this.db.insert(llmUsage).values({
      ...input,
      costUsd: input.costUsd.toFixed(6),
    })
  }
}
