import {
  FakeDocumentRepository,
  makeSha,
} from "@/domain/documents/testing/fakes"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { FakeWorkspaceRepository } from "@/domain/workspaces/testing/fakes"
import { RequireMember } from "@/domain/workspaces/use-cases/require-member.use-case"

// ws-1: owner, admin, alice (member, uploads), bob (member), vera (viewer)
// ws-2: mallory (member of another workspace)
export const makeAclFixture = async () => {
  const workspaceRepo = new FakeWorkspaceRepository()
  const repo = new FakeDocumentRepository()
  const allowedDocuments = new AllowedDocuments(
    new RequireMember(workspaceRepo)
  )

  workspaceRepo.addMember("ws-1", "owner", "owner")
  workspaceRepo.addMember("ws-1", "admin", "admin")
  workspaceRepo.addMember("ws-1", "alice", "member")
  workspaceRepo.addMember("ws-1", "bob", "member")
  workspaceRepo.addMember("ws-1", "vera", "viewer")
  workspaceRepo.addMember("ws-2", "mallory", "member")

  const addDocument = async (id: string, seed: string) =>
    await repo.create({
      id,
      workspaceId: "ws-1",
      uploadedBy: "alice",
      title: `${id}.pdf`,
      mimeType: "application/pdf",
      sizeBytes: 500,
      sha256: makeSha(seed),
      r2Key: `ws/ws-1/docs/${id}/${id}.pdf`,
    })

  await addDocument("public-doc", "a")
  await addDocument("secret-doc", "b")
  await repo.updateSharing("ws-1", "secret-doc", "restricted", [])

  return {
    workspaceRepo,
    repo,
    allowedDocuments,
  }
}
