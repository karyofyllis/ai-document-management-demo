import { redirect } from "next/navigation"
import { getActor } from "@/core/session"
import { SignInForm } from "@/ui/auth/components/sign-in-form"
import { toSafeRedirect } from "@/shared/lib/safe-redirect"

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const { next } = await searchParams
  const target = toSafeRedirect(next)
  const actor = await getActor()

  if (actor) redirect(target)

  return <SignInForm next={target} />
}
