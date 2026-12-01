import { container } from "@/core/container"
import { requirePageMember } from "@/core/session"
import { hasMinRole } from "@/domain/workspaces/entities/member.entity"
import { InviteMemberDialog } from "@/features/workspaces/components/invite-member-dialog"
import { MembersTable } from "@/features/workspaces/components/members-table"
import { WorkspacePresenter } from "@/features/workspaces/lib/workspace.presenter"

export default async function MembersPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>
}) {
  const { workspaceId } = await params
  const { actor } = await requirePageMember(workspaceId, "viewer")
  const { me, members } = await container.listMembers.execute(
    actor,
    workspaceId
  )

  const rows = members.map((m) => WorkspacePresenter.toMemberRow(m, actor.id))
  const canInvite = hasMinRole(me.role, "admin")
  const roleOptions = WorkspacePresenter.toInviteRoleOptions(me.role)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold">Members</h1>
          <p className="text-sm text-muted-foreground">
            You are {WorkspacePresenter.roleLabel(me.role)} in this workspace.
          </p>
        </div>
        {canInvite && (
          <InviteMemberDialog
            workspaceId={workspaceId}
            roleOptions={roleOptions}
          />
        )}
      </div>

      <MembersTable members={rows} />
    </div>
  )
}
