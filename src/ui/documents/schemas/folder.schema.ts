import { z } from "zod"
import { FOLDER_NAME_MAX_LENGTH } from "@/domain/documents/entities/folder.entity"

export const FolderNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a name")
  .max(FOLDER_NAME_MAX_LENGTH, "Use up to 100 characters")

export const CreateFolderSchema = z.object({
  name: FolderNameSchema,
  // null = workspace root
  parentId: z.uuid("Invalid folder").nullable(),
})

export type TCreateFolderValues = z.infer<typeof CreateFolderSchema>

export const RenameFolderSchema = z.object({
  name: FolderNameSchema,
})

export type TRenameFolderValues = z.infer<typeof RenameFolderSchema>

export const UpdateFolderSchema = z.union([
  RenameFolderSchema,
  z.object({ parentId: z.uuid("Invalid folder").nullable() }),
])

export const MoveDocumentSchema = z.object({
  folderId: z.uuid("Invalid folder").nullable(),
})

export const FolderIdQuerySchema = z.uuid("Invalid folder").nullable()
