import { IActor } from "@/domain/shared/actor"
import { IWorkspace } from "@/domain/workspaces/entities/workspace.entity"
import { IWorkspaceRepository } from "@/domain/workspaces/ports/workspace.repository"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface ICreateWorkspaceRequest {
  name: string
}

export interface ICreateWorkspaceCommand {
  actor: IActor
  request: ICreateWorkspaceRequest
}

@injectable()
export class CreateWorkspace {
  constructor(
    @inject(TOKENS.WorkspaceRepository)
    private readonly repo: IWorkspaceRepository
  ) {}

  async execute({
    actor,
    request,
  }: ICreateWorkspaceCommand): Promise<IWorkspace> {
    const name = request.name.trim()
    const slug = toSlug(name)

    return await this.repo.create({ name, slug, ownerId: actor.id })
  }
}

const toSlug = (name: string) => {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)

  // Suffix keeps slugs unique without a lookup
  const suffix = Math.random().toString(36).slice(2, 8)

  return base ? `${base}-${suffix}` : `workspace-${suffix}`
}
