export interface IAuditEntry {
  workspaceId: string
  // null when the system acted, e.g. maintenance
  actorId: string | null
  action: string
  targetType: string
  targetId: string | null
  // A copy of what happened: it must outlive the rows it describes
  meta: Record<string, unknown>
}
