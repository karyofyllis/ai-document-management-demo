import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import {
  AGENT_ACTION_SCHEMAS,
  AGENT_ACTION_TTL_MS,
  IActionItemName,
  IAgentAction,
  IAgentActionSummary,
  TAgentActionInput,
  TAgentActionKind,
  TCreateFolderArgs,
  TMoveItemsArgs,
} from "@/domain/agent/entities/agent-action.entity"
import { folderPath, isInsideFolder } from "@/domain/agent/lib/folder-path"
import { IAgentActionRepository } from "@/domain/agent/ports/agent-action.repository"
import { IReaderScope } from "@/domain/documents/entities/document-access.entity"
import {
  isValidDocumentTitle,
  normalizeDocumentTitle,
} from "@/domain/documents/entities/document.entity"
import {
  isValidFolderName,
  IVisibleFolder,
  normalizeFolderName,
} from "@/domain/documents/entities/folder.entity"
import { FolderAccess } from "@/domain/documents/lib/folder-access"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IProposeActionCommand {
  actor: IActor
  workspaceId: string
  conversationId: string
  turnId: string
  kind: TAgentActionKind
  // From the model: validated here
  args: unknown
}

const badRequest = (message: string) =>
  new AppError("BAD_REQUEST", 400, message)

const quoted = (name: string) => `“${name}”`

const countLabel = (count: number) =>
  count === 1 ? "1 item" : `${count} items`

// Stores what the agent wants to change. Nothing runs until the user approves it (ResolveAction)
@injectable()
export class ProposeAction {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(FolderAccess) private readonly folderAccess: FolderAccess,
    @inject(TOKENS.DocumentRepository)
    private readonly documentRepo: IDocumentRepository,
    @inject(TOKENS.AgentActionRepository)
    private readonly repo: IAgentActionRepository
  ) {}

  async execute({
    actor,
    workspaceId,
    conversationId,
    turnId,
    kind,
    args,
  }: IProposeActionCommand): Promise<IAgentAction> {
    const scope = await this.allowedDocuments.execute({
      actor,
      workspaceId,
      minRole: "member",
    })

    const input = this.parse(kind, args)
    const folders = await this.folderAccess.listVisible(scope)
    const summary = await this.summarize(scope, folders, input)

    return await this.repo.create({
      workspaceId,
      userId: actor.id,
      conversationId,
      turnId,
      kind,
      args: input.args,
      summary,
      expiresAt: new Date(Date.now() + AGENT_ACTION_TTL_MS),
    })
  }

  private parse(kind: TAgentActionKind, args: unknown): TAgentActionInput {
    const parsed = AGENT_ACTION_SCHEMAS[kind].safeParse(args)
    if (!parsed.success) {
      throw badRequest(parsed.error.issues[0]?.message ?? "Invalid action")
    }

    return { kind, args: parsed.data } as TAgentActionInput
  }

  // Checks with the same rules the real use cases apply on approve, so impossible proposals fail now
  private async summarize(
    scope: IReaderScope,
    folders: IVisibleFolder[],
    input: TAgentActionInput
  ): Promise<IAgentActionSummary> {
    switch (input.kind) {
      case "create_folder": {
        const name = await this.checkNewFolder(scope, input.args)

        return {
          text: `Create folder ${quoted(name)} in ${folderPath(folders, input.args.parentId)}`,
          items: [{ type: "folder", name }],
        }
      }

      case "rename_folder": {
        const folder = await this.folderAccess.requireManageable(
          scope,
          input.args.folderId
        )
        const name = normalizeFolderName(input.args.name)
        if (!isValidFolderName(name)) {
          throw badRequest("Use a folder name up to 100 characters")
        }

        return {
          text: `Rename folder ${quoted(folder.name)} to ${quoted(name)}`,
          items: [{ type: "folder", name: folder.name }],
        }
      }

      case "rename_document": {
        const document = await this.requireManageableDocument(
          scope,
          input.args.documentId
        )
        const title = normalizeDocumentTitle(input.args.title)
        if (!isValidDocumentTitle(title)) {
          throw badRequest("Use a file name up to 200 characters")
        }

        return {
          text: `Rename file ${quoted(document.title)} to ${quoted(title)}`,
          items: [{ type: "document", name: document.title }],
        }
      }

      case "move_items":
        return await this.summarizeMove(scope, folders, input.args)
    }
  }

  private async summarizeMove(
    scope: IReaderScope,
    folders: IVisibleFolder[],
    args: TMoveItemsArgs
  ): Promise<IAgentActionSummary> {
    const ids = new Set(args.items.map((i) => `${i.type}:${i.id}`))
    if (ids.size !== args.items.length) {
      throw badRequest("Each item can be moved only once")
    }

    // The new folder is created in parentId, so that is where the items must be allowed to go
    const targetId = args.newFolder
      ? args.newFolder.parentId
      : (args.targetFolderId ?? null)
    const newFolderName = args.newFolder
      ? await this.checkNewFolder(scope, args.newFolder)
      : null

    if (!args.newFolder) await this.folderAccess.requireAddable(scope, targetId)

    const items: IActionItemName[] = []

    for (const item of args.items) {
      if (item.type === "document") {
        const document = await this.requireManageableDocument(scope, item.id)
        items.push({ type: "document", name: document.title })
        continue
      }

      const folder = await this.folderAccess.requireManageable(scope, item.id)
      if (isInsideFolder(folders, targetId, folder.id)) {
        throw badRequest(`Cannot move ${quoted(folder.name)} into itself`)
      }
      items.push({ type: "folder", name: folder.name })
    }

    const where = folderPath(folders, targetId)
    const text = newFolderName
      ? `Create folder ${quoted(newFolderName)} in ${where} and move ${countLabel(items.length)} into it`
      : `Move ${countLabel(items.length)} to ${where}`

    return { text, items }
  }

  private async checkNewFolder(scope: IReaderScope, args: TCreateFolderArgs) {
    const name = normalizeFolderName(args.name)
    if (!isValidFolderName(name)) {
      throw badRequest("Use a folder name up to 100 characters")
    }

    await this.folderAccess.requireAddable(scope, args.parentId)

    return name
  }

  private async requireManageableDocument(scope: IReaderScope, id: string) {
    const document = await this.documentRepo.findReadable(scope, id)
    if (!document) throw new AppError("NOT_FOUND", 404, "Document not found")
    if (!document.canManage) {
      throw new AppError("FORBIDDEN", 403, "You cannot change this document")
    }

    return document
  }
}
