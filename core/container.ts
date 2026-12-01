import { AcceptInvitation } from "@/domain/workspaces/use-cases/accept-invitation.use-case"
import { CreateWorkspace } from "@/domain/workspaces/use-cases/create-workspace.use-case"
import { GetInvitation } from "@/domain/workspaces/use-cases/get-invitation.use-case"
import { InviteMember } from "@/domain/workspaces/use-cases/invite-member.use-case"
import { ListMembers } from "@/domain/workspaces/use-cases/list-members.use-case"
import { ListMyWorkspaces } from "@/domain/workspaces/use-cases/list-my-workspaces.use-case"
import { RequireMember } from "@/domain/workspaces/use-cases/require-member.use-case"
import { db } from "@/infrastructure/db/client"
import { DrizzleInvitationRepository } from "@/infrastructure/workspaces/drizzle-invitation.repository.impl"
import { DrizzleWorkspaceRepository } from "@/infrastructure/workspaces/drizzle-workspace.repository.impl"

// Composition root: the only place that wires ports to implementations
const workspaceRepo = new DrizzleWorkspaceRepository(db)
const invitationRepo = new DrizzleInvitationRepository(db)

const requireMember = new RequireMember(workspaceRepo)
const getInvitation = new GetInvitation(invitationRepo)

export const container = {
  requireMember,
  getInvitation,
  createWorkspace: new CreateWorkspace(workspaceRepo),
  listMyWorkspaces: new ListMyWorkspaces(workspaceRepo),
  listMembers: new ListMembers(requireMember, workspaceRepo),
  inviteMember: new InviteMember(requireMember, workspaceRepo, invitationRepo),
  acceptInvitation: new AcceptInvitation(getInvitation, invitationRepo),
}
