import { redirect } from "next/navigation"
import { container } from "@/core/container"
import { requirePageActor } from "@/core/session"

export default async function HomePage() {
  const actor = await requirePageActor("/")
  const workspaces = await container.listMyWorkspaces.execute(actor)

  if (workspaces.length === 0) redirect("/onboarding")

  redirect(`/w/${workspaces[0].id}`)
}
