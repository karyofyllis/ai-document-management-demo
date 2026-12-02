import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { nextCookies } from "better-auth/next-js"
import { organization } from "better-auth/plugins/organization"
import { ac, roles } from "@/core/auth-roles"
import { env } from "@/core/env"
import { db } from "@/infrastructure/db/client"

const organizationPlugin = organization({
  ac,
  roles,
  creatorRole: "owner",
  allowUserToCreateOrganization: true,
})

// Workspaces, members and invites go through our use cases only: the plugin's
// own HTTP routes would skip their role rules
const organizationPaths = Object.values(organizationPlugin.endpoints)
  .map((endpoint) => endpoint.path)
  .filter((path): path is string => Boolean(path))

// Also imported by the Better Auth CLI: keep it free of Next-only modules
export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  database: drizzleAdapter(db, { provider: "pg" }),
  emailAndPassword: { enabled: true },
  disabledPaths: organizationPaths,
  plugins: [organizationPlugin, nextCookies()],
})
