import { IActor } from "@/domain/shared/actor"
import { IMyWorkspace } from "@/domain/workspaces/entities/workspace.entity"
import { IWorkspaceRepository } from "@/domain/workspaces/ports/workspace.repository"

export class ListMyWorkspaces {
  constructor(private readonly repo: IWorkspaceRepository) {}

  async execute(actor: IActor): Promise<IMyWorkspace[]> {
    return await this.repo.listForUser(actor.id)
  }
}
