import { z } from "zod"

export const AGENT_ACTION_KINDS = [
  "create_folder",
  "rename_folder",
  "rename_document",
  "move_items",
] as const

export type TAgentActionKind = (typeof AGENT_ACTION_KINDS)[number]

export const AGENT_ACTION_STATUSES = [
  "pending",
  "running",
  "done",
  "failed",
  "rejected",
  "expired",
] as const

export type TAgentActionStatus = (typeof AGENT_ACTION_STATUSES)[number]

export const MOVE_ITEMS_LIMIT = 25
export const AGENT_ACTION_TTL_MS = 10 * 60 * 1000

// Approve runs in one request: still running after this, the request is gone
export const AGENT_ACTION_STUCK_AFTER_MS = 5 * 60 * 1000
export const OUTCOME_UNKNOWN_ERROR = "outcome unknown"

// Lengths are checked again by the use cases that run the action
const Name = z.string().trim().min(1).max(200)
const Id = z.string().trim().min(1).max(100)

export const CreateFolderArgsSchema = z.object({
  name: Name.describe("Name of the new folder"),
  parentId: Id.nullable().describe("Folder to create it in; null for the root"),
})

export const RenameFolderArgsSchema = z.object({
  folderId: Id,
  name: Name.describe("New folder name"),
})

export const RenameDocumentArgsSchema = z.object({
  documentId: Id,
  title: Name.describe("New file name, usually keeping the extension"),
})

export const MoveItemsArgsSchema = z
  .object({
    items: z
      .array(z.object({ type: z.enum(["folder", "document"]), id: Id }))
      .min(1)
      .max(MOVE_ITEMS_LIMIT),
    targetFolderId: Id.nullable()
      .optional()
      .describe("Existing folder to move into; null for the root"),
    newFolder: CreateFolderArgsSchema.optional().describe(
      "Create this folder first and move the items into it"
    ),
  })
  .refine((a) => (a.targetFolderId === undefined) !== !a.newFolder, {
    message: "Give either targetFolderId or newFolder",
  })

export type TCreateFolderArgs = z.infer<typeof CreateFolderArgsSchema>
export type TRenameFolderArgs = z.infer<typeof RenameFolderArgsSchema>
export type TRenameDocumentArgs = z.infer<typeof RenameDocumentArgsSchema>
export type TMoveItemsArgs = z.infer<typeof MoveItemsArgsSchema>

export type TAgentActionInput =
  | { kind: "create_folder"; args: TCreateFolderArgs }
  | { kind: "rename_folder"; args: TRenameFolderArgs }
  | { kind: "rename_document"; args: TRenameDocumentArgs }
  | { kind: "move_items"; args: TMoveItemsArgs }

export const AGENT_ACTION_SCHEMAS = {
  create_folder: CreateFolderArgsSchema,
  rename_folder: RenameFolderArgsSchema,
  rename_document: RenameDocumentArgsSchema,
  move_items: MoveItemsArgsSchema,
} satisfies Record<TAgentActionKind, z.ZodType>

export interface IActionItemName {
  type: "folder" | "document"
  name: string
}

// What the card shows, with the names as they were when proposed
export interface IAgentActionSummary {
  text: string
  items: IActionItemName[]
}

export interface IActionItemResult extends IActionItemName {
  id: string
  ok: boolean
  error?: string
}

export interface IAgentActionResult {
  items: IActionItemResult[]
  error?: string
  createdFolderId?: string
  // Closed by maintenance: it may have run fully, partly or not at all
  outcomeUnknown?: boolean
}

export interface IAgentAction {
  id: string
  workspaceId: string
  userId: string
  conversationId: string
  turnId: string
  kind: TAgentActionKind
  args: Record<string, unknown>
  summary: IAgentActionSummary
  status: TAgentActionStatus
  result: IAgentActionResult | null
  expiresAt: Date
  resolvedAt: Date | null
  // Set when the turn is asked again: the card belongs to an earlier attempt
  supersededAt: Date | null
  createdAt: Date
}

export const isExpired = (action: IAgentAction, now: Date) =>
  action.status === "pending" && action.expiresAt.getTime() <= now.getTime()
