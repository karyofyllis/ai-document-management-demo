import { describe, expect, it } from "vitest"
import {
  canManageDocument,
  canReadDocument,
  IDocumentGrant,
  IReaderScope,
  rolesCoveredBy,
  toReaderScope,
} from "@/domain/documents/entities/document-access.entity"
import { IDocument } from "@/domain/documents/entities/document.entity"
import { TWorkspaceRole } from "@/domain/workspaces/entities/member.entity"

const scope = (userId: string, role: TWorkspaceRole): IReaderScope => ({
  workspaceId: "ws-1",
  userId,
  role,
  seesAll: role === "owner" || role === "admin",
})

const doc = (overrides?: Partial<IDocument>): IDocument => ({
  id: "doc-1",
  workspaceId: "ws-1",
  uploadedBy: "alice",
  title: "Contract.pdf",
  mimeType: "application/pdf",
  sizeBytes: 500,
  sha256: "a".repeat(64),
  r2Key: "ws/ws-1/docs/doc-1/Contract.pdf",
  folderId: null,
  inheritsAcl: false,
  visibility: "restricted",
  status: "ready",
  error: null,
  pageCount: 1,
  thumbnailKey: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
})

const userGrant = (
  subjectId: string,
  access: IDocumentGrant["access"] = "read"
): IDocumentGrant => ({ subjectType: "user", subjectId, access })

const roleGrant = (subjectId: string): IDocumentGrant => ({
  subjectType: "role",
  subjectId,
  access: "read",
})

describe("document access", () => {
  it("lets every member read a workspace document", () => {
    const workspaceDoc = doc({ visibility: "workspace" })

    expect(canReadDocument(scope("vera", "viewer"), workspaceDoc, [])).toBe(
      true
    )
    expect(canManageDocument(scope("bob", "member"), workspaceDoc, [])).toBe(
      false
    )
  })

  it.each([
    ["owner", true],
    ["admin", true],
    ["member", false],
    ["viewer", false],
  ] as const)("restricted, no grants: %s reads = %s", (role, expected) => {
    expect(canReadDocument(scope("someone", role), doc(), [])).toBe(expected)
  })

  it("lets the uploader read and manage", () => {
    expect(canReadDocument(scope("alice", "member"), doc(), [])).toBe(true)
    expect(canManageDocument(scope("alice", "member"), doc(), [])).toBe(true)
  })

  it("honours a user grant and its access level", () => {
    const grants = [userGrant("bob"), userGrant("vera", "manage")]

    expect(canReadDocument(scope("bob", "member"), doc(), grants)).toBe(true)
    expect(canManageDocument(scope("bob", "member"), doc(), grants)).toBe(false)
    expect(canManageDocument(scope("vera", "viewer"), doc(), grants)).toBe(true)
  })

  it("applies a role grant to that role and the ones above it", () => {
    const grants = [roleGrant("member")]

    expect(canReadDocument(scope("bob", "member"), doc(), grants)).toBe(true)
    expect(canReadDocument(scope("vera", "viewer"), doc(), grants)).toBe(false)
    expect(rolesCoveredBy("member")).toEqual(["member", "viewer"])
  })

  it("never grants across workspaces", () => {
    const otherScope = { ...scope("owner", "owner"), workspaceId: "ws-2" }

    expect(
      canReadDocument(otherScope, doc({ visibility: "workspace" }), [])
    ).toBe(false)
  })
})

describe("toReaderScope", () => {
  it.each([
    ["owner", true],
    ["admin", true],
    ["member", false],
    ["viewer", false],
  ] as const)("%s sees everything = %s", (role, expected) => {
    const member = {
      id: "m-1",
      workspaceId: "ws-1",
      userId: "alice",
      name: "Alice",
      email: "alice@example.com",
      role,
      createdAt: new Date(),
    }

    expect(toReaderScope(member)).toEqual({
      workspaceId: "ws-1",
      userId: "alice",
      role,
      seesAll: expected,
    })
  })
})
