import { TWorkspaceRole } from "@/domain/workspaces/entities/member.entity"

export type TRoleBadgeVariant = "default" | "secondary" | "outline"

export type TWorkspaceOption = {
  id: string
  name: string
  href: string
  roleLabel: string
}

export type TMemberRow = {
  id: string
  name: string
  email: string
  initials: string
  role: TWorkspaceRole
  roleLabel: string
  roleVariant: TRoleBadgeVariant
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
