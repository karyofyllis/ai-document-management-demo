import { beforeEach, describe, expect, it } from "vitest"
import { makeAclFixture } from "@/domain/documents/testing/acl-fixture"
import { GetDocument } from "@/domain/documents/use-cases/get-document.use-case"
import { makeActor } from "@/domain/workspaces/testing/fakes"

describe("GetDocument", () => {
  let useCase: GetDocument

  beforeEach(async () => {
    const fixture = await makeAclFixture()

    useCase = new GetDocument(fixture.allowedDocuments, fixture.repo)
  })

  it("returns a readable document", async () => {
    const document = await useCase.execute(
      makeActor("vera"),
      "ws-1",
      "public-doc"
    )

    expect(document.id).toBe("public-doc")
    expect(document.canManage).toBe(false)
  })

  it("returns 404 for a restricted document that was not shared", async () => {
    await expect(
      useCase.execute(makeActor("bob"), "ws-1", "secret-doc")
    ).rejects.toMatchObject({ status: 404 })
  })

  it("returns 404 to members of another workspace", async () => {
    await expect(
      useCase.execute(makeActor("mallory"), "ws-1", "public-doc")
    ).rejects.toMatchObject({ status: 404 })
  })
})
