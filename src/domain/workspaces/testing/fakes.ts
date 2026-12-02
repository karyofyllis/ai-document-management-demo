import { IActor } from "@/domain/shared/actor"
import { IInvitation } from "@/domain/workspaces/entities/invitation.entity"
import { IWorkspace } from "@/domain/workspaces/entities/workspace.entity"
import {
  IMember,
  TWorkspaceRole,
} from "@/domain/workspaces/entities/member.entity"
import {
  ICreateInvitationInput,
  IInvitationRepository,
} from "@/domain/workspaces/ports/invitation.repository"
import {
  ICreateWorkspaceInput,
  IWorkspaceRepository,
} from "@/domain/workspaces/ports/workspace.repository"

export const makeActor = (id: string): IActor => ({
  id,
  email: `${id}@example.com`,
  name: id,
})

export class FakeWorkspaceRepository implements IWorkspaceRepository {
  workspaces: IWorkspace[] = []
  members: IMember[] = []

  addMember(workspaceId: string, userId: string, role: TWorkspaceRole) {
    this.members.push({
      id: `${workspaceId}:${userId}`,
      workspaceId,
      userId,
      name: userId,
      email: `${userId}@example.com`,
      role,
      createdAt: new Date(),
    })
  }

  async create(input: ICreateWorkspaceInput) {
    const workspace = {
      id: input.slug,
      name: input.name,
      slug: input.slug,
      createdAt: new Date(),
    }

    this.workspaces.push(workspace)
    this.addMember(workspace.id, input.ownerId, "owner")

    return workspace
  }

  async findMember(workspaceId: string, userId: string) {
    return (
      this.members.find(
        (m) => m.workspaceId === workspaceId && m.userId === userId
      ) ?? null
    )
  }

  async findMemberByEmail(workspaceId: string, email: string) {
    return (
      this.members.find(
        (m) => m.workspaceId === workspaceId && m.email === email
      ) ?? null
    )
  }

  async listMembers(workspaceId: string) {
    return this.members.filter((m) => m.workspaceId === workspaceId)
  }

  async listForUser(userId: string) {
    return this.members
      .filter((m) => m.userId === userId)
      .flatMap((m) => {
        const workspace = this.workspaces.find((w) => w.id === m.workspaceId)

        return workspace ? [{ ...workspace, role: m.role }] : []
      })
  }
}

export class FakeInvitationRepository implements IInvitationRepository {
  invitations: IInvitation[] = []
  accepted: { invitationId: string; userId: string }[] = []

  async create(input: ICreateInvitationInput) {
    const invitation: IInvitation = {
      ...input,
      id: `inv-${this.invitations.length + 1}`,
      workspaceName: "Acme",
      status: "pending",
      createdAt: new Date(),
    }

    this.invitations.push(invitation)

    return invitation
  }

  async findById(id: string) {
    return this.invitations.find((i) => i.id === id) ?? null
  }

  async accept(invitation: IInvitation, userId: string) {
    this.accepted.push({ invitationId: invitation.id, userId })
  }
}
