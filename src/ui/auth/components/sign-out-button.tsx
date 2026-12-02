"use client"

import { Button } from "@/shared/components/ui/button"
import { useSignOut } from "@/ui/auth/hooks/use-sign-out"

export function SignOutButton() {
  const { inProgress, handleSignOut } = useSignOut()

  return (
    <Button variant="outline" disabled={inProgress} onClick={handleSignOut}>
      {inProgress ? "Signing out..." : "Sign out"}
    </Button>
  )
}
