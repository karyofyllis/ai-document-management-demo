import { z } from "zod"
import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import {
  CreateFolderArgsSchema,
  IAgentAction,
  MoveItemsArgsSchema,
  RenameDocumentArgsSchema,
  RenameFolderArgsSchema,
  TAgentActionKind,
} from "@/domain/agent/entities/agent-action.entity"
import { folderPath } from "@/domain/agent/lib/folder-path"
import { ProposeAction } from "@/domain/agent/use-cases/propose-action.use-case"
import { escapeAttribute, escapeText } from "@/domain/ask/lib/build-prompt"
import { SearchSources } from "@/domain/ask/lib/search-sources"
import { TurnCitations } from "@/domain/ask/lib/turn-citations"
import { IReaderScope } from "@/domain/documents/entities/document-access.entity"
import { GetDocument } from "@/domain/documents/use-cases/get-document.use-case"
import { ListDocuments } from "@/domain/documents/use-cases/list-documents.use-case"
import { ListFolders } from "@/domain/documents/use-cases/list-folders.use-case"
import { inject, injectable } from "@/domain/shared/di"

const SEARCH_LIMIT = 5
const LIST_LIMIT = 100

export interface IAgentTool<TInput = unknown> {
  name: string
  description: string
  inputSchema: z.ZodType<TInput>
  // Read tools run on their own; propose tools only store a suggestion for the user to approve
  kind: "read" | "propose"
  // Text for the model; anything taken from documents is escaped data
  execute(input: TInput): Promise<string>
}

// Everything a tool may act with comes from the session, never from the model's arguments
export interface IAgentToolContext {
  actor: IActor
  scope: IReaderScope
  conversationId: string
  turnId: string
  citations: TurnCitations
  abortSignal?: AbortSignal
  onAction: (action: IAgentAction) => void
}

const attr = (name: string, value: string | number | null) =>
  value === null ? "" : ` ${name}="${escapeAttribute(String(value))}"`

// Expected failures (not found, not allowed) go back to the model as text it can explain
const toolError = (error: unknown) => {
  if (error instanceof AppError)
    return `<error>${escapeText(error.message)}</error>`
  throw error
}

const tool = <TInput>(definition: IAgentTool<TInput>) =>
  definition as IAgentTool

@injectable()
export class AgentToolbox {
  constructor(
    @inject(SearchSources) private readonly searchSources: SearchSources,
    @inject(ListFolders) private readonly listFolders: ListFolders,
    @inject(ListDocuments) private readonly listDocuments: ListDocuments,
    @inject(GetDocument) private readonly getDocument: GetDocument,
    @inject(ProposeAction) private readonly proposeAction: ProposeAction
  ) {}

  build(context: IAgentToolContext): IAgentTool[] {
    return [
      this.searchTool(context),
      this.listFolderTool(context),
      this.documentInfoTool(context),
      this.proposeTool(context, {
        name: "propose_create_folder",
        kind: "create_folder",
        description: "Suggest creating a folder. The user must approve it.",
        inputSchema: CreateFolderArgsSchema,
      }),
      this.proposeTool(context, {
        name: "propose_rename_folder",
        kind: "rename_folder",
        description: "Suggest renaming a folder. The user must approve it.",
        inputSchema: RenameFolderArgsSchema,
      }),
      this.proposeTool(context, {
        name: "propose_rename_document",
        kind: "rename_document",
        description: "Suggest renaming a file. The user must approve it.",
        inputSchema: RenameDocumentArgsSchema,
      }),
      this.proposeTool(context, {
        name: "propose_move_items",
        kind: "move_items",
        description: `Suggest moving up to 25 files or folders into one folder. Give targetFolderId (null for the root) or newFolder to create the target first. The user must approve it.`,
        inputSchema: MoveItemsArgsSchema,
      }),
    ]
  }

  private searchTool({ scope, citations, abortSignal }: IAgentToolContext) {
    return tool({
      name: "search_documents",
      kind: "read",
      description:
        "Search the user's documents. Returns numbered sources that continue the [n] numbering of this answer.",
      inputSchema: z.object({ query: z.string().trim().min(1).max(500) }),
      execute: async ({ query }) => {
        const chunks = await this.searchSources.search(
          scope,
          query,
          SEARCH_LIMIT,
          abortSignal
        )
        if (chunks.length === 0) return "<sources></sources>"

        const numbered = citations.add(chunks)
        const blocks = chunks.map((chunk, index) => {
          const header = `<source${attr("n", numbered[index].n)}${attr("documentId", chunk.documentId)}${attr("title", chunk.title)}${attr("page", chunk.page)}>`

          return `${header}\n${escapeText(chunk.content)}\n</source>`
        })

        return `<sources>\n${blocks.join("\n\n")}\n</sources>`
      },
    })
  }

  private listFolderTool({ actor, scope }: IAgentToolContext) {
    return tool({
      name: "list_folder",
      kind: "read",
      description:
        "List the folders and files in a folder the user can see. folderId null is the root (All files).",
      inputSchema: z.object({ folderId: z.string().trim().min(1).nullable() }),
      execute: async ({ folderId }) => {
        try {
          const command = { actor, workspaceId: scope.workspaceId }
          const [folders, documents] = await Promise.all([
            this.listFolders.execute(command),
            this.listDocuments.execute({ ...command, folderId }),
          ])

          const children = folders
            .filter((f) => f.parentId === folderId)
            .slice(0, LIST_LIMIT)
            .map((f) => `<folder${attr("id", f.id)}${attr("name", f.name)} />`)
          const files = documents
            .slice(0, LIST_LIMIT)
            .map(
              (d) =>
                `<file${attr("id", d.id)}${attr("name", d.title)}${attr("status", d.status)} />`
            )

          const path = folderPath(folders, folderId)
          const lines = [...children, ...files]

          return `<folder_contents${attr("path", path)}>\n${lines.join("\n")}\n</folder_contents>`
        } catch (error) {
          return toolError(error)
        }
      },
    })
  }

  private documentInfoTool({ actor, scope }: IAgentToolContext) {
    return tool({
      name: "get_document_info",
      kind: "read",
      description:
        "Details of one file: name, folder, type, size, pages, status.",
      inputSchema: z.object({ documentId: z.string().trim().min(1) }),
      execute: async ({ documentId }) => {
        try {
          const command = { actor, workspaceId: scope.workspaceId }
          const [document, folders] = await Promise.all([
            this.getDocument.execute({ ...command, documentId }),
            this.listFolders.execute(command),
          ])

          return `<file${[
            attr("id", document.id),
            attr("name", document.title),
            attr("folderId", document.folderId),
            attr("path", folderPath(folders, document.folderId)),
            attr("type", document.mimeType),
            attr("sizeBytes", document.sizeBytes),
            attr("pages", document.pageCount),
            attr("status", document.status),
            attr("uploadedAt", document.createdAt.toISOString()),
            attr("uploadedBy", document.uploadedByName),
            attr("canChange", document.canManage ? "yes" : "no"),
          ].join("")} />`
        } catch (error) {
          return toolError(error)
        }
      },
    })
  }

  private proposeTool<TInput>(
    { actor, scope, conversationId, turnId, onAction }: IAgentToolContext,
    definition: {
      name: string
      kind: TAgentActionKind
      description: string
      inputSchema: z.ZodType<TInput>
    }
  ) {
    return tool({
      ...definition,
      kind: "propose",
      execute: async (args) => {
        try {
          const action = await this.proposeAction.execute({
            actor,
            workspaceId: scope.workspaceId,
            conversationId,
            turnId,
            kind: definition.kind,
            args,
          })
          onAction(action)

          return `<proposed${attr("actionId", action.id)} status="awaiting_user_approval">${escapeText(action.summary.text)}</proposed>\nNothing has changed yet. Tell the user to approve or reject the card.`
        } catch (error) {
          return toolError(error)
        }
      },
    })
  }
}
