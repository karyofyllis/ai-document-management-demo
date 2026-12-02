import { z } from "zod"
import { DOCUMENT_TITLE_MAX_LENGTH } from "@/domain/documents/entities/document.entity"

export const RenameDocumentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter a name")
    .max(DOCUMENT_TITLE_MAX_LENGTH, "Use up to 200 characters"),
})

export type TRenameDocumentValues = z.infer<typeof RenameDocumentSchema>
