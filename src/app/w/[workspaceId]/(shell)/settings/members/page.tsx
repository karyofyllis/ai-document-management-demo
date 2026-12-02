import { resolve } from "@/core/container"
import { ListMembers } from "@/domain/workspaces/use-cases/list-members.use-case"
import { requirePageMember } from "@/core/session"
import { hasMinRole } from "@/domain/workspaces/entities/member.entity"
import { InviteMemberDialog } from "@/ui/workspaces/components/invite-member-dialog"
import { MembersTable } from "@/ui/workspaces/components/members-table"
import { WorkspacePresenter } from "@/ui/workspaces/lib/workspace.presenter"

export default async function MembersPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>
}) {
  const { workspaceId } = await params
  const { actor } = await requirePageMember(workspaceId, "viewer")
  const { me, members } = await resolve(ListMembers).execute({
    actor,
    workspaceId,
  })

  const rows = members.map((m) => WorkspacePresenter.toMemberRow(m, actor.id))
  const canInvite = hasMinRole(me.role, "admin")
  const roleOptions = WorkspacePresenter.toInviteRoleOptions(me.role)

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Members</h1>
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
