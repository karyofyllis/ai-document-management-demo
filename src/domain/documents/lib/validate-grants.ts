import { AppError } from "@/domain/shared/app-error"
import {
  IDocumentGrant,
  MAX_DOCUMENT_GRANTS,
} from "@/domain/documents/entities/document-access.entity"
import { isWorkspaceRole } from "@/domain/workspaces/entities/member.entity"
import { IWorkspaceRepository } from "@/domain/workspaces/ports/workspace.repository"

// Same rules for documents and folders. Last one wins for a repeated subject
export const validateGrants = async (
  workspaceRepo: IWorkspaceRepository,
  workspaceId: string,
  requested: IDocumentGrant[]
) => {
  const bySubject = new Map(
    requested.map((g) => [`${g.subjectType}:${g.subjectId}`, g])
  )
  const grants = [...bySubject.values()]

  if (grants.length > MAX_DOCUMENT_GRANTS) {
    throw new AppError("BAD_REQUEST", 400, "Too many people and roles")
  }

  const members = await workspaceRepo.listMembers(workspaceId)
  const memberIds = new Set(members.map((m) => m.userId))

  grants.forEach((g) => {
    if (g.subjectType === "role" && !isWorkspaceRole(g.subjectId)) {
      throw new AppError("BAD_REQUEST", 400, "Unknown role")
    }
    if (g.subjectType === "user" && !memberIds.has(g.subjectId)) {
      throw new AppError("BAD_REQUEST", 400, "You can only share with members")
    }
  })

  return grants
}
