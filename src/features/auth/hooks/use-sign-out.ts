import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { toast } from "sonner"
import { useSignOutMutation } from "@/features/auth/hooks/use-auth-mutations"

export const useSignOut = () => {
  const router = useRouter()
  const [isRedirecting, startRedirect] = useTransition()
  const signOutMutation = useSignOutMutation()

  const handleSignOut = () => {
    signOutMutation.mutate(undefined, {
      onSuccess: () => {
        startRedirect(() => {
          router.push("/sign-in")
          router.refresh()
        })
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
