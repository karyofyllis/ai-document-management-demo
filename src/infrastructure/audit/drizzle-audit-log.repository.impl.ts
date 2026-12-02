import { auditLog } from "@/db/schema"
import {
  IAuditEntry,
  IAuditLogRepository,
} from "@/domain/shared/ports/audit-log.repository"
import { TDb } from "@/infrastructure/db/client"
import { inject, injectable } from "@/domain/shared/di"
import { INFRA_TOKENS } from "@/infrastructure/tokens"

@injectable()
export class DrizzleAuditLogRepository implements IAuditLogRepository {
  constructor(@inject(INFRA_TOKENS.Db) private readonly db: TDb) {}

  async record(entry: IAuditEntry) {
    await this.db.insert(auditLog).values(entry)
  }
}
