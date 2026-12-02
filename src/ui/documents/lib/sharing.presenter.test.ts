import { describe, expect, it } from "vitest"
import { IDocumentGrant } from "@/domain/documents/entities/document-access.entity"
import { TSharing } from "@/ui/documents/data/types"
import { SharingPresenter } from "@/ui/documents/lib/sharing.presenter"

const grants: IDocumentGrant[] = [
  { subjectType: "user", subjectId: "bob", access: "read" },
]

const documentSharing = SharingPresenter.fromDocument({
  documentId: "doc-1",
  title: "Contract.pdf",
  uploadedBy: "alice",
  visibility: "restricted",
  grants,
  inheritsAcl: true,
  folderName: "HR",
})

const folderSharing = SharingPresenter.fromFolder({
  folderId: "f-1",
  name: "Contracts",
  createdBy: "alice",
  visibility: "workspace",
  grants: [],
  inheritsAcl: false,
  parentName: "HR",
})

describe("SharingPresenter", () => {
  it("maps document sharing", () => {
    expect(documentSharing).toEqual({
      kind: "document",
      id: "doc-1",
      title: "Contract.pdf",
      ownerId: "alice",
      visibility: "restricted",
      grants,
      inheritsAcl: true,
      parentName: "HR",
    })
  })

  it("maps folder sharing", () => {
    expect(folderSharing).toEqual({
      kind: "folder",
      id: "f-1",
      title: "Contracts",
      ownerId: "alice",
      visibility: "workspace",
      grants: [],
      inheritsAcl: false,
      parentName: "HR",
    })
  })

  it("names who can always see the item", () => {
    expect(SharingPresenter.ownerHint(documentSharing)).toMatch(/^The uploader/)
    expect(SharingPresenter.ownerHint(folderSharing)).toMatch(/^The creator/)
  })

  it("explains inheritance from the parent", () => {
    const atRoot: TSharing = { ...documentSharing, parentName: null }

    expect(SharingPresenter.inheritanceNote(documentSharing)).toBe(
      "Uses the sharing of HR."
    )
    expect(SharingPresenter.inheritanceNote(folderSharing)).toBe(
      "Has its own sharing instead of HR's."
    )
    expect(SharingPresenter.inheritanceNote(atRoot)).toBeNull()
  })
})
