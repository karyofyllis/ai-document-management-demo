import { z } from "zod"

export const CreateWorkspaceSchema = z.object({
  name: z.string().trim().min(2, "At least 2 characters").max(60),
})

export type TCreateWorkspaceFormValues = z.infer<typeof CreateWorkspaceSchema>
