import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import {
  IDocumentGrant,
  MAX_DOCUMENT_GRANTS,
} from "@/domain/documents/entities/document-access.entity"
import { TDocumentVisibility } from "@/domain/documents/entities/document.entity"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { isWorkspaceRole } from "@/domain/workspaces/entities/member.entity"
import { IWorkspaceRepository } from "@/domain/workspaces/ports/workspace.repository"

export interface IUpdateDocumentSharingRequest {
  visibility: TDocumentVisibility
  grants: IDocumentGrant[]
}

export class UpdateDocumentSharing {
  constructor(
    private readonly allowedDocuments: AllowedDocuments,
    private readonly repo: IDocumentRepository,
    private readonly workspaceRepo: IWorkspaceRepository
  ) {}

  async execute(
    actor: IActor,
    workspaceId: string,
    documentId: string,
    request: IUpdateDocumentSharingRequest
  ): Promise<void> {
    const scope = await this.allowedDocuments.execute(
      actor,
      workspaceId,
      "viewer"
    )

    const document = await this.repo.findReadable(scope, documentId)
    if (!document) throw new AppError("NOT_FOUND", 404, "Document not found")
    if (!document.canManage) {
      throw new AppError("FORBIDDEN", 403, "You cannot share this document")
    }

    // Last one wins for a repeated subject
    const bySubject = new Map(
      request.grants.map((g) => [`${g.subjectType}:${g.subjectId}`, g])
    )
    const grants = [...bySubject.values()]

    if (grants.length > MAX_DOCUMENT_GRANTS) {
      throw new AppError("BAD_REQUEST", 400, "Too many people and roles")
    }

    const members = await this.workspaceRepo.listMembers(workspaceId)
    const memberIds = new Set(members.map((m) => m.userId))

    grants.forEach((g) => {
      if (g.subjectType === "role" && !isWorkspaceRole(g.subjectId)) {
        throw new AppError("BAD_REQUEST", 400, "Unknown role")
      }
      if (g.subjectType === "user" && !memberIds.has(g.subjectId)) {
        throw new AppError(
          "BAD_REQUEST",
          400,
          "You can only share with members"
        )
      }
    })

    await this.repo.updateSharing(
      workspaceId,
      documentId,
      request.visibility,
      grants
    )
  }
}
