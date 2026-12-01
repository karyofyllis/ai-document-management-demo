import { z } from "zod"

export const SignUpSchema = z.object({
  name: z.string().trim().min(2, "At least 2 characters").max(80),
  email: z.email("Enter a valid email"),
  password: z.string().min(8, "At least 8 characters").max(128),
})

export type TSignUpFormValues = z.infer<typeof SignUpSchema>
