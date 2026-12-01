import { redirect } from "next/navigation"
import { getActor } from "@/core/session"
import { SignUpForm } from "@/features/auth/components/sign-up-form"
import { toSafeRedirect } from "@/lib/safe-redirect"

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
