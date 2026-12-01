"use client"

import { Button } from "@/components/ui/button"
import { useSignOut } from "@/features/auth/hooks/use-sign-out"

export function SignOutButton() {
  const { inProgress, handleSignOut } = useSignOut()

  return (
    <Button variant="outline" disabled={inProgress} onClick={handleSignOut}>
      {inProgress ? "Signing out..." : "Sign out"}
    </Button>
  )
}
