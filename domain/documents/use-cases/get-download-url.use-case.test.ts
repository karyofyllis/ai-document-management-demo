import { beforeEach, describe, expect, it } from "vitest"
import {
  FakeDocumentRepository,
  FakeStorageGateway,
  makeSha,
} from "@/domain/documents/testing/fakes"
import { GetDownloadUrl } from "@/domain/documents/use-cases/get-download-url.use-case"
import {
  FakeWorkspaceRepository,
  makeActor,
} from "@/domain/workspaces/testing/fakes"
import { RequireMember } from "@/domain/workspaces/use-cases/require-member.use-case"

describe("GetDownloadUrl", () => {
  let useCase: GetDownloadUrl

  beforeEach(async () => {
    const workspaceRepo = new FakeWorkspaceRepository()
    const repo = new FakeDocumentRepository()

    useCase = new GetDownloadUrl(
      new RequireMember(workspaceRepo),
      repo,
      new FakeStorageGateway()
    )

    workspaceRepo.addMember("ws-1", "viewer", "viewer")
    workspaceRepo.addMember("ws-2", "member", "member")

    await repo.create({
      id: "doc-1",
      workspaceId: "ws-1",
      uploadedBy: "viewer",
      title: "Contract.pdf",
      mimeType: "application/pdf",
      sizeBytes: 500,
      sha256: makeSha("a"),
      r2Key: "ws/ws-1/docs/doc-1/Contract.pdf",
    })
  })

  it("lets a viewer download", async () => {
    const url = await useCase.execute(makeActor("viewer"), "ws-1", "doc-1")

    expect(url).toContain("ws/ws-1/docs/doc-1")
  })

  it("returns 404 through another workspace", async () => {
    await expect(
      useCase.execute(makeActor("member"), "ws-2", "doc-1")
    ).rejects.toMatchObject({ status: 404 })
  })

  it("returns 404 for a non-member", async () => {
    await expect(
      useCase.execute(makeActor("stranger"), "ws-1", "doc-1")
    ).rejects.toMatchObject({ status: 404 })
  })
})
