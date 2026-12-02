import { z } from "zod"

export const ResolveActionSchema = z.object({
  decision: z.enum(["approve", "reject"]),
})

export type TResolveActionValues = z.infer<typeof ResolveActionSchema>
