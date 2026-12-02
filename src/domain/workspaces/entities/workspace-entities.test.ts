import { describe, expect, it } from "vitest"
import {
  IInvitation,
  isInvitationOpen,
} from "@/domain/workspaces/entities/invitation.entity"
import {
  hasMinRole,
  isWorkspaceRole,
  WORKSPACE_ROLES,
} from "@/domain/workspaces/entities/member.entity"

describe("isWorkspaceRole", () => {
  it.each(WORKSPACE_ROLES)("accepts %s", (role) => {
    expect(isWorkspaceRole(role)).toBe(true)
  })

  it.each(["Owner", "superuser", ""])("rejects %j", (value) => {
    expect(isWorkspaceRole(value)).toBe(false)
  })
})

describe("hasMinRole", () => {
  it("ranks owner > admin > member > viewer", () => {
    expect(hasMinRole("owner", "admin")).toBe(true)
    expect(hasMinRole("admin", "member")).toBe(true)
    expect(hasMinRole("member", "viewer")).toBe(true)
    expect(hasMinRole("viewer", "member")).toBe(false)
    expect(hasMinRole("admin", "owner")).toBe(false)
  })

  it.each(WORKSPACE_ROLES)("%s meets its own role", (role) => {
    expect(hasMinRole(role, role)).toBe(true)
  })
})

describe("isInvitationOpen", () => {
  const now = new Date("2026-06-01T12:00:00Z")

  const invitation = (overrides?: Partial<IInvitation>): IInvitation => ({
    id: "inv-1",
    workspaceId: "ws-1",
    workspaceName: "Acme",
    email: "bob@example.com",
    role: "member",
    status: "pending",
    inviterId: "alice",
    expiresAt: new Date("2026-06-02T12:00:00Z"),
    createdAt: new Date("2026-05-30T12:00:00Z"),
    ...overrides,
  })

  it("is open while pending and not expired", () => {
    expect(isInvitationOpen(invitation(), now)).toBe(true)
  })

  it("is closed once it expires", () => {
    expect(isInvitationOpen(invitation({ expiresAt: now }), now)).toBe(false)
  })

  it.each(["accepted", "rejected", "canceled"] as const)(
    "is closed when %s",
    (status) => {
      expect(isInvitationOpen(invitation({ status }), now)).toBe(false)
    }
  )
})
