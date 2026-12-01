import { TWorkspaceRole } from "@/domain/workspaces/entities/member.entity"

export interface IWorkspace {
  id: string
  name: string
  slug: string
  createdAt: Date
}

export interface IMyWorkspace extends IWorkspace {
  role: TWorkspaceRole
}
