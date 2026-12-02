import type { ITestUser } from "./commands"
import { E2E_EMAIL_DOMAIN } from "./constants"

// A fresh user per test so specs never depend on each other
export const makeUser = (label: string): ITestUser => {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

  return {
    name: `${label} Tester`,
    email: `${label.toLowerCase()}-${id}@${E2E_EMAIL_DOMAIN}`,
    password: "e2e-password-123",
  }
}
