import { beforeEach, describe, expect, it } from "vitest"
import { makeAclFixture } from "@/domain/documents/testing/acl-fixture"
import { SearchItems } from "@/domain/documents/use-cases/search-items.use-case"
import { makeActor } from "@/domain/workspaces/testing/fakes"

describe("SearchItems", () => {
  let useCase: SearchItems

  beforeEach(async () => {
    const fixture = await makeAclFixture()

    await fixture.folderRepo.create({
      workspaceId: "ws-1",
      parentId: null,
      name: "Public Docs",
      createdBy: "alice",
    })

    useCase = new SearchItems(
      fixture.allowedDocuments,
      fixture.folderAccess,
      fixture.repo
    )
  })

  it("matches file and folder names, ignoring case", async () => {
    const results = await useCase.execute({
      actor: makeActor("alice"),
      workspaceId: "ws-1",
      query: "PUBLIC",
    })

    expect(results.documents.map((d) => d.id)).toEqual(["public-doc"])
    expect(results.folders.map((f) => f.name)).toEqual(["Public Docs"])
  })

  it("never returns a restricted document the reader cannot see", async () => {
    const forBob = await useCase.execute({
      actor: makeActor("bob"),
      workspaceId: "ws-1",
      query: "secret",
    })
    const forAdmin = await useCase.execute({
      actor: makeActor("admin"),
      workspaceId: "ws-1",
      query: "secret",
    })

    expect(forBob.documents).toEqual([])
    expect(forAdmin.documents.map((d) => d.id)).toEqual(["secret-doc"])
  })

  it("returns nothing for a blank query", async () => {
    const results = await useCase.execute({
      actor: makeActor("alice"),
      workspaceId: "ws-1",
      query: "   ",
    })

    expect(results.documents).toEqual([])
    expect(results.folders).toEqual([])
  })

  it("returns 404 to members of another workspace", async () => {
    await expect(
      useCase.execute({
        actor: makeActor("mallory"),
        workspaceId: "ws-1",
        query: "public",
      })
    ).rejects.toMatchObject({ status: 404 })
  })
})
