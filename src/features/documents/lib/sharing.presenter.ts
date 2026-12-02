import {
  TDocumentSharing,
  TFolderSharing,
  TSharing,
} from "@/features/documents/data/types"

const fromDocument = (sharing: TDocumentSharing): TSharing => ({
  kind: "document",
  id: sharing.documentId,
  title: sharing.title,
  ownerId: sharing.uploadedBy,
  visibility: sharing.visibility,
  grants: sharing.grants,
  inheritsAcl: sharing.inheritsAcl,
  parentName: sharing.folderName,
})

const fromFolder = (sharing: TFolderSharing): TSharing => ({
  kind: "folder",
  id: sharing.folderId,
  title: sharing.name,
  ownerId: sharing.createdBy,
  visibility: sharing.visibility,
  grants: sharing.grants,
  inheritsAcl: sharing.inheritsAcl,
  parentName: sharing.parentName,
})

const ownerHint = (sharing: TSharing) =>
  sharing.kind === "document"
    ? "The uploader, owners and admins can always see it."
    : "The creator, owners and admins can always see it."

const inheritanceNote = (sharing: TSharing) => {
  if (!sharing.parentName) return null
  if (sharing.inheritsAcl) return `Uses the sharing of ${sharing.parentName}.`

  return `Has its own sharing instead of ${sharing.parentName}'s.`
}

export const SharingPresenter = {
  fromDocument,
  fromFolder,
  ownerHint,
  inheritanceNote,
}
