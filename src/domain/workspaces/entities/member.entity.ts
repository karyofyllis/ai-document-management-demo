export const WORKSPACE_ROLES = ["owner", "admin", "member", "viewer"] as const

export type TWorkspaceRole = (typeof WORKSPACE_ROLES)[number]

export const INVITABLE_ROLES = ["admin", "member", "viewer"] as const

export type TInvitableRole = (typeof INVITABLE_ROLES)[number]

const ROLE_RANK: Record<TWorkspaceRole, number> = {
  viewer: 0,
  member: 1,
  admin: 2,
  owner: 3,
}

export const isWorkspaceRole = (value: string): value is TWorkspaceRole =>
  (WORKSPACE_ROLES as readonly string[]).includes(value)

export const hasMinRole = (role: TWorkspaceRole, minRole: TWorkspaceRole) =>
  ROLE_RANK[role] >= ROLE_RANK[minRole]

export interface IMember {
  id: string
  workspaceId: string
  userId: string
  name: string
  email: string
  role: TWorkspaceRole
  createdAt: Date
}
