import { redirect } from "next/navigation"
import { getActor } from "@/core/session"
import { SignUpForm } from "@/ui/auth/components/sign-up-form"
import { toSafeRedirect } from "@/shared/lib/safe-redirect"

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const { next } = await searchParams
  const target = toSafeRedirect(next)
  const actor = await getActor()

  if (actor) redirect(target)

  return <SignUpForm next={target} />
}
