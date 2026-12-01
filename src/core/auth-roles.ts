import { createAccessControl } from "better-auth/plugins/access"
import {
  adminAc,
  defaultStatements,
  memberAc,
  ownerAc,
} from "better-auth/plugins/organization/access"

// Shared by server and client: no server imports here
const statements = {
  ...defaultStatements,
  document: ["read", "upload", "share", "delete"],
} as const

export const ac = createAccessControl(statements)

export const roles = {
  owner: ac.newRole({
    ...ownerAc.statements,
    document: ["read", "upload", "share", "delete"],
  }),
  admin: ac.newRole({
    ...adminAc.statements,
    document: ["read", "upload", "share", "delete"],
  }),
  member: ac.newRole({
    ...memberAc.statements,
    document: ["read", "upload"],
  }),
  viewer: ac.newRole({
    ...memberAc.statements,
    document: ["read"],
  }),
}
