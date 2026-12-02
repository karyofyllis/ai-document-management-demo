import { useRouter } from "next/navigation"
import { useTransition } from "react"

// Keeps isRedirecting true until the next page has loaded, so callers can keep their button disabled
export const useRedirect = () => {
  const router = useRouter()
  const [isRedirecting, startRedirect] = useTransition()

  const redirectTo = (href: string) => {
    startRedirect(() => {
      router.push(href)
      router.refresh()
    })
  }

  return {
    isRedirecting,
    redirectTo,
  }
}
