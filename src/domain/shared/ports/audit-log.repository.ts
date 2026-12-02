export interface IAuditEntry {
  workspaceId: string
  actorId: string
  action: string
  targetType: string
  targetId: string | null
  // A copy of what happened: it must outlive the rows it describes
  meta: Record<string, unknown>
}

export interface IAuditLogRepository {
  record(entry: IAuditEntry): Promise<void>
}
