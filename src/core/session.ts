import "server-only"
import { headers } from "next/headers"
import { notFound, redirect } from "next/navigation"
import { cache } from "react"
import { auth } from "@/core/auth"
import { resolve } from "@/core/container"
import { RequireMember } from "@/domain/workspaces/use-cases/require-member.use-case"
import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import { TWorkspaceRole } from "@/domain/workspaces/entities/member.entity"

// Cached per request: layout and page share one session lookup
export const getActor = cache(async (): Promise<IActor | null> => {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return null

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
  }
})

export const requireActor = async () => {
  const actor = await getActor()
  if (!actor) throw new AppError("UNAUTHORIZED", 401, "Sign in required")

  return actor
}

// Page variants: redirect to sign-in or render the not-found page
export const requirePageActor = async (next: string) => {
  const actor = await getActor()
  if (!actor) redirect(`/sign-in?next=${encodeURIComponent(next)}`)

  return actor
}

export const requirePageMember = async (
  workspaceId: string,
  minRole: TWorkspaceRole
) => {
  const actor = await requirePageActor(`/w/${workspaceId}`)

  try {
    const member = await resolve(RequireMember).execute({
      workspaceId,
      userId: actor.id,
      minRole,
    })

    return {
      actor,
      member,
    }
  } catch (error) {
    if (error instanceof AppError && [403, 404].includes(error.status)) {
      notFound()
    }

    throw error
  }
}
