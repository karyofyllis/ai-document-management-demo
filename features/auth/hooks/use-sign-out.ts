import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { toast } from "sonner"
import { authClient } from "@/core/auth-client"

export const useSignOut = () => {
  const router = useRouter()
  const [isRedirecting, startRedirect] = useTransition()

  const handleSignOut = () => {
    startRedirect(async () => {
      const { error } = await authClient.signOut()

      if (error) {
        toast.error("Could not sign out")
        return
      }

      router.push("/sign-in")
      router.refresh()
    })
  }

  return {
    inProgress: isRedirecting,
    handleSignOut,
  }
}
