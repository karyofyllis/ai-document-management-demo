import { describe, expect, it } from "vitest"
import {
  IDocumentGrant,
  IReaderScope,
} from "@/domain/documents/entities/document-access.entity"
import {
  canAddTo,
  canManageFolder,
  canReadFolder,
  FOLDER_NAME_MAX_LENGTH,
  IFolder,
  isValidFolderName,
  IVisibleFolder,
  normalizeFolderName,
} from "@/domain/documents/entities/folder.entity"
import { TWorkspaceRole } from "@/domain/workspaces/entities/member.entity"

type TAddTarget = Pick<IVisibleFolder, "canRead" | "canManage" | "visibility">

const scope = (userId: string, role: TWorkspaceRole): IReaderScope => ({
  workspaceId: "ws-1",
  userId,
  role,
  seesAll: role === "owner" || role === "admin",
})

const folder = (overrides?: Partial<IFolder>): IFolder => ({
  id: "folder-1",
  workspaceId: "ws-1",
  parentId: null,
  name: "HR",
  createdBy: "alice",
  visibility: "restricted",
  inheritsAcl: false,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
})

const manageFor = (subjectId: string): IDocumentGrant => ({
  subjectType: "user",
  subjectId,
  access: "manage",
})

describe("folder access", () => {
  it("lets the creator read and manage a restricted folder", () => {
    expect(canReadFolder(scope("alice", "member"), folder(), [])).toBe(true)
    expect(canManageFolder(scope("alice", "member"), folder(), [])).toBe(true)
  })

  it("hides a restricted folder from other members", () => {
    expect(canReadFolder(scope("bob", "member"), folder(), [])).toBe(false)
  })

  it("lets every member read a workspace folder but not manage it", () => {
    const workspaceFolder = folder({ visibility: "workspace" })

    expect(canReadFolder(scope("vera", "viewer"), workspaceFolder, [])).toBe(
      true
    )
    expect(canManageFolder(scope("bob", "member"), workspaceFolder, [])).toBe(
      false
    )
  })

  it("honours a manage grant", () => {
    const grants = [manageFor("bob")]

    expect(canManageFolder(scope("bob", "member"), folder(), grants)).toBe(true)
  })

  it("never grants across workspaces", () => {
    const otherFolder = folder({ workspaceId: "ws-2", createdBy: "alice" })

    expect(canReadFolder(scope("alice", "member"), otherFolder, [])).toBe(false)
  })
})

describe("canAddTo", () => {
  const visible = (overrides?: Partial<TAddTarget>): TAddTarget => ({
    canRead: true,
    canManage: false,
    visibility: "workspace",
    ...overrides,
  })

  it("never lets a viewer add anything", () => {
    expect(canAddTo(scope("vera", "viewer"), null)).toBe(false)
    expect(
      canAddTo(scope("vera", "viewer"), visible({ canManage: true }))
    ).toBe(false)
  })

  it("lets a member add to the root", () => {
    expect(canAddTo(scope("bob", "member"), null)).toBe(true)
  })

  it("lets a member add to a readable workspace folder", () => {
    expect(canAddTo(scope("bob", "member"), visible())).toBe(true)
  })

  it("needs manage on a restricted folder", () => {
    const restricted = visible({ visibility: "restricted" })

    expect(canAddTo(scope("bob", "member"), restricted)).toBe(false)
    expect(
      canAddTo(scope("bob", "member"), { ...restricted, canManage: true })
    ).toBe(true)
  })

  it("refuses a folder the reader only sees on the path", () => {
    expect(canAddTo(scope("bob", "member"), visible({ canRead: false }))).toBe(
      false
    )
  })
})

describe("folder names", () => {
  it("strips control characters, collapses whitespace and trims", () => {
    expect(normalizeFolderName("  Q1\u0000  \t reports\n ")).toBe("Q1 reports")
  })

  it("accepts names from 1 to the max length", () => {
    expect(isValidFolderName("a")).toBe(true)
    expect(isValidFolderName("a".repeat(FOLDER_NAME_MAX_LENGTH))).toBe(true)
  })

  it("rejects empty and too long names", () => {
    expect(isValidFolderName("")).toBe(false)
    expect(isValidFolderName("a".repeat(FOLDER_NAME_MAX_LENGTH + 1))).toBe(
      false
    )
  })
})
