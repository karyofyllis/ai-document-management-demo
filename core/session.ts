import "server-only"
import { headers } from "next/headers"
import { auth } from "@/core/auth"
import { container } from "@/core/container"
import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import { TWorkspaceRole } from "@/domain/workspaces/entities/member.entity"

export const getActor = async (): Promise<IActor | null> => {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return null

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
  }
}

export const requireActor = async () => {
  const actor = await getActor()
  if (!actor) throw new AppError("UNAUTHORIZED", 401, "Sign in required")

  return actor
}

export const requireMember = async (
  workspaceId: string,
  minRole: TWorkspaceRole
) => {
  const actor = await requireActor()
  const member = await container.requireMember.execute(
    workspaceId,
    actor.id,
    minRole
  )

  return {
    actor,
    member,
  }
}
