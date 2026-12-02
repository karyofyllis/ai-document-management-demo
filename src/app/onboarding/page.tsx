import { requirePageActor } from "@/core/session"
import { AuthShell } from "@/ui/auth/components/auth-shell"
import { CreateWorkspaceForm } from "@/ui/workspaces/components/create-workspace-form"

export default async function OnboardingPage() {
  await requirePageActor("/onboarding")

  return (
    <AuthShell>
      <CreateWorkspaceForm />
    </AuthShell>
  )
}
