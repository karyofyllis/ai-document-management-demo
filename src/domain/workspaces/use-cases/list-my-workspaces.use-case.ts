import { IActor } from "@/domain/shared/actor"
import { IMyWorkspace } from "@/domain/workspaces/entities/workspace.entity"
import { IWorkspaceRepository } from "@/domain/workspaces/ports/workspace.repository"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IListMyWorkspacesCommand {
  actor: IActor
}

@injectable()
export class ListMyWorkspaces {
  constructor(
    @inject(TOKENS.WorkspaceRepository)
    private readonly repo: IWorkspaceRepository
  ) {}

  async execute({ actor }: IListMyWorkspacesCommand): Promise<IMyWorkspace[]> {
    return await this.repo.listForUser(actor.id)
  }
}
