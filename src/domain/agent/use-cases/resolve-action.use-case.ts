import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import {
  IActionItemResult,
  IAgentAction,
  IAgentActionResult,
  isExpired,
  TCreateFolderArgs,
  TMoveItemsArgs,
  TRenameDocumentArgs,
  TRenameFolderArgs,
} from "@/domain/agent/entities/agent-action.entity"
import { IAgentActionRepository } from "@/domain/agent/ports/agent-action.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { CreateFolder } from "@/domain/documents/use-cases/create-folder.use-case"
import { MoveDocument } from "@/domain/documents/use-cases/move-document.use-case"
import { MoveFolder } from "@/domain/documents/use-cases/move-folder.use-case"
import { RenameDocument } from "@/domain/documents/use-cases/rename-document.use-case"
import { RenameFolder } from "@/domain/documents/use-cases/rename-folder.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { IAuditEntry } from "@/domain/shared/audit-entry"
import { ILogger } from "@/domain/shared/ports/logger"
import { TOKENS } from "@/domain/shared/tokens"

export type TActionDecision = "approve" | "reject"

export interface IResolveActionCommand {
  actor: IActor
  workspaceId: string
  actionId: string
  decision: TActionDecision
}

const notFound = () => new AppError("NOT_FOUND", 404, "Action not found")

// Unexpected errors stay out of the card and the audit log
const toErrorMessage = (error: unknown) =>
  error instanceof AppError ? error.message : "Something went wrong"

// The user's answer to a card. Approve runs the existing use cases as this user, now
@injectable()
export class ResolveAction {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(TOKENS.AgentActionRepository)
    private readonly repo: IAgentActionRepository,
    @inject(TOKENS.Logger) private readonly logger: ILogger,
    @inject(CreateFolder) private readonly createFolder: CreateFolder,
    @inject(RenameFolder) private readonly renameFolder: RenameFolder,
    @inject(RenameDocument) private readonly renameDocument: RenameDocument,
    @inject(MoveFolder) private readonly moveFolder: MoveFolder,
    @inject(MoveDocument) private readonly moveDocument: MoveDocument
  ) {}

  async execute({
    actor,
    workspaceId,
    actionId,
    decision,
  }: IResolveActionCommand): Promise<IAgentAction> {
    await this.allowedDocuments.execute({
      actor,
      workspaceId,
      minRole: "viewer",
    })

    // Another user's action is as unknown as a missing one
    const action = await this.repo.findOwned(workspaceId, actor.id, actionId)
    if (!action) throw notFound()

    const now = new Date()

    if (isExpired(action, now)) {
      await this.repo.expire(workspaceId, action.id)
      throw new AppError(
        "CONFLICT",
        409,
        "This suggestion expired. Ask again to get a new one"
      )
    }

    if (decision === "reject") return await this.reject(actor, action, now)

    // A second click, or a retry after a lost response: report what happened, run nothing again
    if (action.status !== "pending") return this.alreadyHandled(action)

    const claimed = await this.repo.claim(workspaceId, action.id, now)
    if (!claimed) return this.alreadyHandled(await this.reload(actor, action))

    const { status, result } = await this.run(actor, action)
    const audit = this.auditEntry(actor, action, "agent_action.approved", {
      status,
      result,
    })

    // The change already happened: report it even if its outcome and audit entry could not be saved
    try {
      await this.repo.finish(workspaceId, action.id, status, result, audit)
    } catch (error) {
      this.logger.error("agent action outcome and audit entry not saved", {
        workspaceId,
        actionId: action.id,
        status,
        result,
        error,
      })

      return { ...action, status, result, resolvedAt: now }
    }

    return await this.reload(actor, action)
  }

  private async reject(actor: IActor, action: IAgentAction, now: Date) {
    if (action.status === "rejected") return action
    if (action.status !== "pending") return this.alreadyHandled(action)

    const audit = this.auditEntry(actor, action, "agent_action.rejected", {
      status: "rejected",
    })
    const rejected = await this.repo.reject(
      action.workspaceId,
      action.id,
      now,
      audit
    )
    if (!rejected) return this.alreadyHandled(await this.reload(actor, action))

    return await this.reload(actor, action)
  }

  private alreadyHandled(action: IAgentAction) {
    if (["running", "done", "failed"].includes(action.status)) return action

    const message =
      action.status === "rejected"
        ? "This suggestion was rejected"
        : "This suggestion expired. Ask again to get a new one"

    throw new AppError("CONFLICT", 409, message)
  }

  private async reload(actor: IActor, action: IAgentAction) {
    const fresh = await this.repo.findOwned(
      action.workspaceId,
      actor.id,
      action.id
    )
    if (!fresh) throw notFound()

    return fresh
  }

  private async run(
    actor: IActor,
    action: IAgentAction
  ): Promise<{ status: "done" | "failed"; result: IAgentActionResult }> {
    const items = await this.runItems(actor, action).catch(
      (error): IAgentActionResult => ({
        items: [],
        error: toErrorMessage(error),
      })
    )
    const isDone =
      !items.error && items.items.length > 0 && items.items.every((i) => i.ok)

    return { status: isDone ? "done" : "failed", result: items }
  }

  private async runItems(
    actor: IActor,
    action: IAgentAction
  ): Promise<IAgentActionResult> {
    const { workspaceId } = action
    const [first] = action.summary.items

    const attempt = async (
      item: Omit<IActionItemResult, "ok" | "error">,
      work: () => Promise<unknown>
    ): Promise<IActionItemResult> => {
      try {
        await work()
        return { ...item, ok: true }
      } catch (error) {
        return { ...item, ok: false, error: toErrorMessage(error) }
      }
    }

    switch (action.kind) {
      case "create_folder": {
        const args = action.args as TCreateFolderArgs
        const folder = await this.createFolder.execute({
          actor,
          workspaceId,
          request: { name: args.name, parentId: args.parentId },
        })

        return {
          items: [
            { type: "folder", id: folder.id, name: folder.name, ok: true },
          ],
          createdFolderId: folder.id,
        }
      }

      case "rename_folder": {
        const args = action.args as TRenameFolderArgs
        const item = {
          type: "folder" as const,
          id: args.folderId,
          name: first.name,
        }

        return {
          items: [
            await attempt(item, () =>
              this.renameFolder.execute({
                actor,
                workspaceId,
                id: args.folderId,
                name: args.name,
              })
            ),
          ],
        }
      }

      case "rename_document": {
        const args = action.args as TRenameDocumentArgs
        const item = {
          type: "document" as const,
          id: args.documentId,
          name: first.name,
        }

        return {
          items: [
            await attempt(item, () =>
              this.renameDocument.execute({
                actor,
                workspaceId,
                documentId: args.documentId,
                title: args.title,
              })
            ),
          ],
        }
      }

      case "move_items":
        return await this.moveItems(actor, action, attempt)
    }
  }

  // One by one: a failed item does not stop the rest, and each result is kept
  private async moveItems(
    actor: IActor,
    action: IAgentAction,
    attempt: (
      item: Omit<IActionItemResult, "ok" | "error">,
      work: () => Promise<unknown>
    ) => Promise<IActionItemResult>
  ): Promise<IAgentActionResult> {
    const { workspaceId } = action
    const args = action.args as TMoveItemsArgs
    let targetId = args.targetFolderId ?? null
    let createdFolderId: string | undefined

    if (args.newFolder) {
      const folder = await this.createFolder.execute({
        actor,
        workspaceId,
        request: {
          name: args.newFolder.name,
          parentId: args.newFolder.parentId,
        },
      })
      targetId = folder.id
      createdFolderId = folder.id
    }

    const items: IActionItemResult[] = []

    for (const [index, item] of args.items.entries()) {
      const named = {
        type: item.type,
        id: item.id,
        name: action.summary.items[index]?.name ?? "",
      }

      const result = await attempt(named, () =>
        item.type === "document"
          ? this.moveDocument.execute({
              actor,
              workspaceId,
              documentId: item.id,
              folderId: targetId,
            })
          : this.moveFolder.execute({
              actor,
              workspaceId,
              id: item.id,
              parentId: targetId,
            })
      )
      items.push(result)
    }

    return { items, createdFolderId }
  }

  // No foreign key to the action or the chat: deleting the chat keeps the record
  private auditEntry(
    actor: IActor,
    action: IAgentAction,
    name: string,
    outcome: Record<string, unknown>
  ): IAuditEntry {
    return {
      workspaceId: action.workspaceId,
      actorId: actor.id,
      action: name,
      targetType: "agent_action",
      targetId: action.id,
      meta: {
        kind: action.kind,
        summary: action.summary.text,
        args: action.args,
        conversationId: action.conversationId,
        ...outcome,
      },
    }
  }
}
