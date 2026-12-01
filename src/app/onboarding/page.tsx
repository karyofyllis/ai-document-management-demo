import { requirePageActor } from "@/core/session"
import { CreateWorkspaceForm } from "@/features/workspaces/components/create-workspace-form"

export default async function OnboardingPage() {
  await requirePageActor("/onboarding")

  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <CreateWorkspaceForm />
    </main>
  )
}
