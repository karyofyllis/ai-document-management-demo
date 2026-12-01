import { z } from "zod"
import { INVITABLE_ROLES } from "@/domain/workspaces/entities/member.entity"

export const InviteMemberSchema = z.object({
  email: z.email("Enter a valid email"),
  role: z.enum(INVITABLE_ROLES),
})

export type TInviteMemberFormValues = z.infer<typeof InviteMemberSchema>
