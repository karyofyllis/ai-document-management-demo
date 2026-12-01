import { redirect } from "next/navigation"
import { getActor } from "@/core/session"
import { SignInForm } from "@/features/auth/components/sign-in-form"
import { toSafeRedirect } from "@/lib/safe-redirect"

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
