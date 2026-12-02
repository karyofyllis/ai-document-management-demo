import { authClient } from "@/core/auth-client"
import { TSignInFormValues } from "@/features/auth/schemas/sign-in.schema"
import { TSignUpFormValues } from "@/features/auth/schemas/sign-up.schema"

// Better Auth returns { error } instead of throwing; TanStack Query needs a throw
const unwrap = async <T>(
  request: Promise<{ data: T; error: { message?: string } | null }>,
  fallback: string
) => {
  const { data, error } = await request
  if (error) throw new Error(error.message ?? fallback)

  return data
}

export const AuthApi = {
  signIn: (input: TSignInFormValues) =>
    unwrap(authClient.signIn.email(input), "Could not sign in"),

  signUp: (input: TSignUpFormValues) =>
    unwrap(authClient.signUp.email(input), "Could not create the account"),

  signOut: () => unwrap(authClient.signOut(), "Could not sign out"),
}
