import { redirect } from "next/navigation"
import { resolve } from "@/core/container"
import { ListMyWorkspaces } from "@/domain/workspaces/use-cases/list-my-workspaces.use-case"
import { requirePageActor } from "@/core/session"

export default async function HomePage() {
  const actor = await requirePageActor("/")
  const workspaces = await resolve(ListMyWorkspaces).execute({ actor })

  if (workspaces.length === 0) redirect("/onboarding")

  redirect(`/w/${workspaces[0].id}`)
}
