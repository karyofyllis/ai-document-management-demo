import { requirePageActor } from "@/core/session"
import { AuthShell } from "@/features/auth/components/auth-shell"
import { CreateWorkspaceForm } from "@/features/workspaces/components/create-workspace-form"

export default async function OnboardingPage() {
  await requirePageActor("/onboarding")

  return (
    <AuthShell>
      <CreateWorkspaceForm />
    </AuthShell>
  )
}
