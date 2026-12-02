import { z } from "zod"

export const RequestUploadSchema = z.object({
  name: z.string().trim().min(1).max(255),
  sizeBytes: z.number().int().positive(),
  mimeType: z.string().min(1).max(255),
  sha256: z.string().regex(/^[a-fA-F0-9]{64}$/, "Invalid file checksum"),
  // null = workspace root
  folderId: z.uuid("Invalid folder").nullable().default(null),
})

export type TRequestUploadValues = z.infer<typeof RequestUploadSchema>

export const IdempotencyKeySchema = z
  .string({ error: "Idempotency-Key header is required" })
  .trim()
  .min(8, "Idempotency-Key header is invalid")
  .max(200, "Idempotency-Key header is invalid")
