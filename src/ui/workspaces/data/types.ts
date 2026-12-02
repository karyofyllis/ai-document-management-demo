import { TWorkspaceRole } from "@/domain/workspaces/entities/member.entity"

export type TRoleBadgeVariant = "default" | "secondary" | "outline"

export type TWorkspaceOption = {
  id: string
  name: string
  href: string
  roleLabel: string
  canViewUsage: boolean
}

export type TMemberRow = {
  id: string
  name: string
  email: string
  initials: string
  role: TWorkspaceRole
  // Owner first when sorting by role
  roleRank: number
  roleLabel: string
  roleVariant: TRoleBadgeVariant
  joinedAt: number
  joinedLabel: string
  isMe: boolean
}

export type TRoleOption = {
  value: string
  label: string
}

export type TInvitationView = {
  id: string
  workspaceName: string
  roleLabel: string
  email: string
  expiresLabel: string
}
