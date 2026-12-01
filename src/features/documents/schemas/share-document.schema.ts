import { z } from "zod"
import {
  GRANT_ACCESS_LEVELS,
  GRANT_SUBJECT_TYPES,
  MAX_DOCUMENT_GRANTS,
} from "@/domain/documents/entities/document-access.entity"

export const DocumentGrantSchema = z.object({
  subjectType: z.enum(GRANT_SUBJECT_TYPES),
  subjectId: z.string().trim().min(1).max(255),
  access: z.enum(GRANT_ACCESS_LEVELS),
})

export const ShareDocumentSchema = z.object({
  visibility: z.enum(["workspace", "restricted"]),
  grants: z.array(DocumentGrantSchema).max(MAX_DOCUMENT_GRANTS),
})

export type TShareDocumentValues = z.infer<typeof ShareDocumentSchema>
