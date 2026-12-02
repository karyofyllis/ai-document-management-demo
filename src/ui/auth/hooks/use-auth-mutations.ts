import { useMutation, useQueryClient } from "@tanstack/react-query"
import { AuthApi } from "@/ui/auth/apis/auth-api"

// The session changed: drop every cached query so the next user never sees the last one's data
const useClearQueryCache = () => {
  const queryClient = useQueryClient()

  return () => queryClient.clear()
}

export const useSignInMutation = () => {
  const clearCache = useClearQueryCache()

  return useMutation({
    mutationFn: AuthApi.signIn,
    onSuccess: clearCache,
  })
}

export const useSignUpMutation = () => {
  const clearCache = useClearQueryCache()

  return useMutation({
    mutationFn: AuthApi.signUp,
    onSuccess: clearCache,
  })
}

export const useSignOutMutation = () => {
  const clearCache = useClearQueryCache()

  return useMutation({
    mutationFn: AuthApi.signOut,
    onSuccess: clearCache,
  })
}
