import { useMutation } from "@tanstack/react-query"
import { AuthApi } from "@/features/auth/apis/auth-api"

export const useSignInMutation = () =>
  useMutation({
    mutationFn: AuthApi.signIn,
  })

export const useSignUpMutation = () =>
  useMutation({
    mutationFn: AuthApi.signUp,
  })

export const useSignOutMutation = () =>
  useMutation({
    mutationFn: AuthApi.signOut,
  })
