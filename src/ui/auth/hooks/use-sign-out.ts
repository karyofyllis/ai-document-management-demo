import { toast } from "sonner"
import { useRedirect } from "@/shared/hooks/use-redirect"
import { useSignOutMutation } from "@/ui/auth/hooks/use-auth-mutations"

export const useSignOut = () => {
  const { isRedirecting, redirectTo } = useRedirect()
  const signOutMutation = useSignOutMutation()

  const handleSignOut = () => {
    signOutMutation.mutate(undefined, {
      onSuccess: () => {
        redirectTo("/sign-in")
      },
      onError: () => {
        toast.error("Could not sign out")
      },
    })
  }

  return {
    inProgress: signOutMutation.isPending || isRedirecting,
    handleSignOut,
  }
}
