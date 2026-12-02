import { describe, expect, it } from "vitest"
import { IMember } from "@/domain/workspaces/entities/member.entity"
import { WorkspacePresenter } from "@/ui/workspaces/lib/workspace.presenter"

const member = (overrides?: Partial<IMember>): IMember => ({
  id: "m-1",
  workspaceId: "ws-1",
  userId: "alice",
  name: "Maria Papadopoulou",
  email: "maria@example.com",
  role: "admin",
  createdAt: new Date("2026-03-04T10:00:00Z"),
  ...overrides,
})

describe("WorkspacePresenter.initials", () => {
  it.each([
    ["Maria Papadopoulou", "MP"],
    ["maria", "M"],
    ["Anna Maria de la Cruz", "AC"],
    ["  bob   smith ", "BS"],
    ["", "?"],
    ["   ", "?"],
  ])("%j is %s", (name, initials) => {
    expect(WorkspacePresenter.initials(name)).toBe(initials)
  })
})

describe("WorkspacePresenter.toWorkspaceOption", () => {
  it("links the workspace and labels the role", () => {
    const option = WorkspacePresenter.toWorkspaceOption({
      id: "ws-1",
      name: "Acme",
      slug: "acme-abc123",
      role: "owner",
      createdAt: new Date(),
    })

    expect(option).toEqual({
      id: "ws-1",
      name: "Acme",
      href: "/w/ws-1",
      roleLabel: "Owner",
      canViewUsage: true,
    })
  })

  it.each([
    ["admin", true],
    ["member", false],
    ["viewer", false],
  ] as const)("lets an %s see usage: %s", (role, canViewUsage) => {
    const option = WorkspacePresenter.toWorkspaceOption({
      id: "ws-1",
      name: "Acme",
      slug: "acme-abc123",
      role,
      createdAt: new Date(),
    })

    expect(option.canViewUsage).toBe(canViewUsage)
  })
})

describe("WorkspacePresenter.toMemberRow", () => {
  it("maps a member", () => {
    const row = WorkspacePresenter.toMemberRow(member(), "someone-else")

    expect(row).toMatchObject({
      id: "m-1",
      initials: "MP",
      role: "admin",
      roleRank: 1,
      roleLabel: "Admin",
      roleVariant: "default",
      joinedAt: new Date("2026-03-04T10:00:00Z").getTime(),
      isMe: false,
    })
  })

  it("marks the current user", () => {
    expect(WorkspacePresenter.toMemberRow(member(), "alice").isMe).toBe(true)
  })

  it("sorts owners first by rank", () => {
    const rank = (role: IMember["role"]) =>
      WorkspacePresenter.toMemberRow(member({ role }), "x").roleRank

    expect([
      rank("owner"),
      rank("admin"),
      rank("member"),
      rank("viewer"),
    ]).toEqual([0, 1, 2, 3])
  })
})

describe("WorkspacePresenter.toInviteRoleOptions", () => {
  it("lets an owner invite admins", () => {
    expect(
      WorkspacePresenter.toInviteRoleOptions("owner").map((o) => o.value)
    ).toEqual(["admin", "member", "viewer"])
  })

  it("hides the admin role from admins", () => {
    expect(
      WorkspacePresenter.toInviteRoleOptions("admin").map((o) => o.value)
    ).toEqual(["member", "viewer"])
  })
})

describe("WorkspacePresenter.toInvitationView", () => {
  it("maps an invitation", () => {
    const view = WorkspacePresenter.toInvitationView({
      id: "inv-1",
      workspaceId: "ws-1",
      workspaceName: "Acme",
      email: "bob@example.com",
      role: "viewer",
      status: "pending",
      inviterId: "alice",
      expiresAt: new Date("2026-03-11T10:00:00Z"),
      createdAt: new Date("2026-03-04T10:00:00Z"),
    })

    expect(view).toEqual({
      id: "inv-1",
      workspaceName: "Acme",
      roleLabel: "Viewer",
      email: "bob@example.com",
      expiresLabel: "11 Mar 2026",
    })
  })

  it("labels every role", () => {
    expect(WorkspacePresenter.roleLabel("member")).toBe("Member")
  })
})
