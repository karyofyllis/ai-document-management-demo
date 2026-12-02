import { z } from "zod"

export const SignInSchema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
})

export type TSignInFormValues = z.infer<typeof SignInSchema>
