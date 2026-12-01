import { IMember } from "@/domain/workspaces/entities/member.entity"
import {
  IMyWorkspace,
  IWorkspace,
} from "@/domain/workspaces/entities/workspace.entity"

export interface ICreateWorkspaceInput {
  name: string
  slug: string
  ownerId: string
}

export interface IWorkspaceRepository {
  create(input: ICreateWorkspaceInput): Promise<IWorkspace>
  findMember(workspaceId: string, userId: string): Promise<IMember | null>
  findMemberByEmail(workspaceId: string, email: string): Promise<IMember | null>
  listMembers(workspaceId: string): Promise<IMember[]>
  listForUser(userId: string): Promise<IMyWorkspace[]>
}
