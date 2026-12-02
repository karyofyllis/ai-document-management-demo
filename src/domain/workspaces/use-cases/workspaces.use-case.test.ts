import { beforeEach, describe, expect, it } from "vitest"
import {
  FakeWorkspaceRepository,
  makeActor,
} from "@/domain/workspaces/testing/fakes"
import { CreateWorkspace } from "@/domain/workspaces/use-cases/create-workspace.use-case"
import { ListMembers } from "@/domain/workspaces/use-cases/list-members.use-case"
import { ListMyWorkspaces } from "@/domain/workspaces/use-cases/list-my-workspaces.use-case"
import { RequireMember } from "@/domain/workspaces/use-cases/require-member.use-case"

describe("CreateWorkspace", () => {
  let repo: FakeWorkspaceRepository
  let useCase: CreateWorkspace

  beforeEach(() => {
    repo = new FakeWorkspaceRepository()
    useCase = new CreateWorkspace(repo)
  })

  it("trims the name and makes the creator the owner", async () => {
    const workspace = await useCase.execute({
      actor: makeActor("alice"),
      request: {
        name: "  Acme Legal  ",
      },
    })

    expect(workspace.name).toBe("Acme Legal")
    expect(await repo.findMember(workspace.id, "alice")).toMatchObject({
      role: "owner",
    })
  })

  it("builds a url safe slug with a random suffix", async () => {
    const workspace = await useCase.execute({
      actor: makeActor("alice"),
      request: {
        name: "Acme & Sons, Ltd.",
      },
    })

    expect(workspace.slug).toMatch(/^acme-sons-ltd-[a-z0-9]{1,6}$/)
  })

  it("drops accents instead of splitting the word", async () => {
    const workspace = await useCase.execute({
      actor: makeActor("alice"),
      request: {
        name: "Ácme Café",
      },
    })

    expect(workspace.slug).toMatch(/^acme-cafe-[a-z0-9]{1,6}$/)
  })

  it("gives two workspaces with the same name different slugs", async () => {
    const first = await useCase.execute({
      actor: makeActor("alice"),
      request: { name: "Acme" },
    })
    const second = await useCase.execute({
      actor: makeActor("alice"),
      request: { name: "Acme" },
    })

    expect(first.slug).not.toBe(second.slug)
  })

  it("falls back to a generic slug when the name has no usable letters", async () => {
    const workspace = await useCase.execute({
      actor: makeActor("alice"),
      request: {
        name: "工作区",
      },
    })

    expect(workspace.slug).toMatch(/^workspace-[a-z0-9]{1,6}$/)
  })

  it("caps the slug base at 40 characters", async () => {
    const workspace = await useCase.execute({
      actor: makeActor("alice"),
      request: {
        name: "a".repeat(100),
      },
    })

    expect(workspace.slug.split("-")[0]).toHaveLength(40)
  })
})

describe("ListMyWorkspaces", () => {
  let repo: FakeWorkspaceRepository
  let useCase: ListMyWorkspaces

  beforeEach(() => {
    repo = new FakeWorkspaceRepository()
    useCase = new ListMyWorkspaces(repo)
  })

  it("lists only the workspaces the actor belongs to, with their role", async () => {
    const create = new CreateWorkspace(repo)
    const mine = await create.execute({
      actor: makeActor("alice"),
      request: { name: "Mine" },
    })
    const shared = await create.execute({
      actor: makeActor("bob"),
      request: { name: "Shared" },
    })

    await create.execute({
      actor: makeActor("bob"),
      request: { name: "Private" },
    })
    repo.addMember(shared.id, "alice", "viewer")

    const workspaces = await useCase.execute({ actor: makeActor("alice") })

    expect(workspaces.map((w) => [w.id, w.role])).toEqual([
      [mine.id, "owner"],
      [shared.id, "viewer"],
    ])
  })

  it("returns an empty list for someone with no workspaces", async () => {
    expect(await useCase.execute({ actor: makeActor("stranger") })).toEqual([])
  })
})

describe("ListMembers", () => {
  let repo: FakeWorkspaceRepository
  let useCase: ListMembers

  beforeEach(() => {
    repo = new FakeWorkspaceRepository()
    useCase = new ListMembers(new RequireMember(repo), repo)

    repo.addMember("ws-1", "owner", "owner")
    repo.addMember("ws-1", "vera", "viewer")
    repo.addMember("ws-2", "mallory", "member")
  })

  it("lets any member see the members of their workspace", async () => {
    const result = await useCase.execute({
      actor: makeActor("vera"),
      workspaceId: "ws-1",
    })

    expect(result.me).toMatchObject({ userId: "vera", role: "viewer" })
    expect(result.members.map((m) => m.userId)).toEqual(["owner", "vera"])
  })

  it("hides the workspace from non-members with 404", async () => {
    await expect(
      useCase.execute({ actor: makeActor("mallory"), workspaceId: "ws-1" })
    ).rejects.toMatchObject({ status: 404 })
  })
})
