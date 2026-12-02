import { IInvitation } from "@/domain/workspaces/entities/invitation.entity"
import {
  hasMinRole,
  IMember,
  INVITABLE_ROLES,
  TWorkspaceRole,
  WORKSPACE_ROLES,
} from "@/domain/workspaces/entities/member.entity"
import { IMyWorkspace } from "@/domain/workspaces/entities/workspace.entity"
import {
  TInvitationView,
  TMemberRow,
  TRoleBadgeVariant,
  TRoleOption,
  TWorkspaceOption,
} from "@/ui/workspaces/data/types"

const ROLE_LABELS: Record<TWorkspaceRole, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
  viewer: "Viewer",
}

const ROLE_VARIANTS: Record<TWorkspaceRole, TRoleBadgeVariant> = {
  owner: "default",
  admin: "default",
  member: "secondary",
  viewer: "outline",
}

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" })

// "Maria Papadopoulou" -> "MP", "maria@x.com" -> "M"
const initials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"

  const letters = [parts[0], parts.length > 1 ? parts.at(-1) : undefined]

  return letters
    .map((p) => p?.[0] ?? "")
    .join("")
    .toUpperCase()
}

export const WorkspacePresenter = {
  roleLabel: (role: TWorkspaceRole) => ROLE_LABELS[role],

  initials,

  toWorkspaceOption: (workspace: IMyWorkspace): TWorkspaceOption => ({
    id: workspace.id,
    name: workspace.name,
    href: `/w/${workspace.id}`,
    roleLabel: ROLE_LABELS[workspace.role],
    canViewUsage: hasMinRole(workspace.role, "admin"),
  }),

  toMemberRow: (member: IMember, meId: string): TMemberRow => ({
    id: member.id,
    name: member.name,
    email: member.email,
    initials: initials(member.name),
    role: member.role,
    roleRank: WORKSPACE_ROLES.indexOf(member.role),
    roleLabel: ROLE_LABELS[member.role],
    roleVariant: ROLE_VARIANTS[member.role],
    joinedAt: member.createdAt.getTime(),
    joinedLabel: dateFormat.format(member.createdAt),
    isMe: member.userId === meId,
  }),

  // UI hint only: InviteMember enforces the same rule
  toInviteRoleOptions: (myRole: TWorkspaceRole): TRoleOption[] =>
    INVITABLE_ROLES.filter((r) => r !== "admin" || myRole === "owner").map(
      (r) => ({ value: r, label: ROLE_LABELS[r] })
    ),

  toInvitationView: (invitation: IInvitation): TInvitationView => ({
    id: invitation.id,
    workspaceName: invitation.workspaceName,
    roleLabel: ROLE_LABELS[invitation.role],
    email: invitation.email,
    expiresLabel: dateFormat.format(invitation.expiresAt),
  }),
}
