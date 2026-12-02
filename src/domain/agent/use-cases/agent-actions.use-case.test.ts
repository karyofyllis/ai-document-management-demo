import { beforeEach, describe, expect, it } from "vitest"
import { TAgentActionKind } from "@/domain/agent/entities/agent-action.entity"
import { makeAgentFixture } from "@/domain/agent/testing/agent-fixture"
import { ReconcileAgentActions } from "@/domain/agent/use-cases/reconcile-agent-actions.use-case"
import { TActionDecision } from "@/domain/agent/use-cases/resolve-action.use-case"
import { makeActor } from "@/domain/workspaces/testing/fakes"

const CONVERSATION_ID = "11111111-1111-4111-8111-111111111111"
const TURN_ID = "22222222-2222-4222-8222-222222222222"

describe("agent actions", () => {
  let fx: Awaited<ReturnType<typeof makeAgentFixture>>

  const propose = (userId: string, kind: TAgentActionKind, args: unknown) =>
    fx.proposeAction.execute({
      actor: makeActor(userId),
      workspaceId: "ws-1",
      conversationId: CONVERSATION_ID,
      turnId: TURN_ID,
      kind,
      args,
    })

  const resolve = (
    userId: string,
    actionId: string,
    decision: TActionDecision
  ) =>
    fx.resolveAction.execute({
      actor: makeActor(userId),
      workspaceId: "ws-1",
      actionId,
      decision,
    })

  const folderNames = async () =>
    (
      await fx.folderRepo.listVisible({
        workspaceId: "ws-1",
        userId: "owner",
        role: "owner",
        seesAll: true,
      })
    )
      .map((f) => f.name)
      .toSorted()

  const folderOf = async (documentId: string) =>
    (await fx.repo.findById("ws-1", documentId))?.folderId

  beforeEach(async () => {
    fx = await makeAgentFixture()
  })

  describe("ProposeAction", () => {
    it("stores a pending suggestion with names for the card and changes nothing", async () => {
      const finance = await fx.folder("alice", "Finance")

      const action = await propose("alice", "move_items", {
        items: [{ type: "document", id: "public-doc" }],
        targetFolderId: finance.id,
      })

      expect(action).toMatchObject({
        status: "pending",
        userId: "alice",
        summary: {
          text: "Move 1 item to Finance",
          items: [{ type: "document", name: "public-doc.pdf" }],
        },
      })
      expect(action.expiresAt.getTime() - Date.now()).toBeGreaterThan(
        9 * 60_000
      )
      expect(await folderOf("public-doc")).toBeNull()
    })

    it("describes a new target folder in the same card", async () => {
      const action = await propose("alice", "move_items", {
        items: [{ type: "document", id: "public-doc" }],
        newFolder: { name: " Invoices ", parentId: null },
      })

      expect(action.summary.text).toBe(
        "Create folder “Invoices” in All files and move 1 item into it"
      )
      expect(await folderNames()).toEqual([])
    })

    it("refuses a viewer, and documents the user cannot read or manage", async () => {
      await expect(
        propose("vera", "create_folder", { name: "X", parentId: null })
      ).rejects.toMatchObject({ status: 403 })

      await expect(
        propose("bob", "rename_document", {
          documentId: "secret-doc",
          title: "x",
        })
      ).rejects.toMatchObject({ status: 404 })

      await expect(
        propose("bob", "rename_document", {
          documentId: "public-doc",
          title: "x",
        })
      ).rejects.toMatchObject({ status: 403 })
    })

    it("cannot reach another workspace's documents", async () => {
      await expect(
        fx.proposeAction.execute({
          actor: makeActor("mallory"),
          workspaceId: "ws-2",
          conversationId: CONVERSATION_ID,
          turnId: TURN_ID,
          kind: "move_items",
          args: {
            items: [{ type: "document", id: "public-doc" }],
            targetFolderId: null,
          },
        })
      ).rejects.toMatchObject({ status: 404 })
    })

    it("rejects bad batches", async () => {
      const items = Array.from({ length: 26 }, (_, i) => ({
        type: "document",
        id: `doc-${i}`,
      }))

      await expect(
        propose("alice", "move_items", { items, targetFolderId: null })
      ).rejects.toMatchObject({ status: 400 })

      await expect(
        propose("alice", "move_items", {
          items: [
            { type: "document", id: "public-doc" },
            { type: "document", id: "public-doc" },
          ],
          targetFolderId: null,
        })
      ).rejects.toMatchObject({ status: 400 })

      await expect(
        propose("alice", "move_items", {
          items: [{ type: "document", id: "public-doc" }],
          targetFolderId: null,
          newFolder: { name: "X", parentId: null },
        })
      ).rejects.toMatchObject({ status: 400 })
    })

    it("refuses moving a folder into itself", async () => {
      const parent = await fx.folder("alice", "Parent")
      const child = await fx.folder("alice", "Child", parent.id)

      await expect(
        propose("alice", "move_items", {
          items: [{ type: "folder", id: parent.id }],
          targetFolderId: child.id,
        })
      ).rejects.toMatchObject({ status: 400 })
    })
  })

  describe("ResolveAction", () => {
    it("runs an approved action as the user and writes an audit entry", async () => {
      const action = await propose("alice", "create_folder", {
        name: "Invoices",
        parentId: null,
      })

      const resolved = await resolve("alice", action.id, "approve")

      expect(resolved.status).toBe("done")
      expect(resolved.result?.createdFolderId).toBeDefined()
      expect(await folderNames()).toEqual(["Invoices"])
      expect(fx.actionRepo.audits).toEqual([
        expect.objectContaining({
          workspaceId: "ws-1",
          actorId: "alice",
          action: "agent_action.approved",
          targetType: "agent_action",
          targetId: action.id,
          meta: expect.objectContaining({
            kind: "create_folder",
            summary: "Create folder “Invoices” in All files",
            status: "done",
          }),
        }),
      ])
    })

    it("runs once when approved twice", async () => {
      const action = await propose("alice", "create_folder", {
        name: "Invoices",
        parentId: null,
      })

      await resolve("alice", action.id, "approve")
      const again = await resolve("alice", action.id, "approve")

      expect(again.status).toBe("done")
      expect(await folderNames()).toEqual(["Invoices"])
      expect(fx.actionRepo.audits).toHaveLength(1)
    })

    it("still reports a change that ran when its outcome cannot be saved", async () => {
      const action = await propose("alice", "create_folder", {
        name: "Invoices",
        parentId: null,
      })
      fx.actionRepo.failFinish = true

      const resolved = await resolve("alice", action.id, "approve")

      expect(resolved.status).toBe("done")
      expect(await folderNames()).toEqual(["Invoices"])
      expect(fx.actionRepo.audits).toHaveLength(0)
      expect(fx.logger.errors[0]).toMatchObject({
        message: "agent action outcome and audit entry not saved",
        context: { actionId: action.id, status: "done" },
      })
    })

    it("gives 404 to another user and to a non-member", async () => {
      const action = await propose("alice", "create_folder", {
        name: "Invoices",
        parentId: null,
      })

      await expect(resolve("bob", action.id, "approve")).rejects.toMatchObject({
        status: 404,
      })
      await expect(resolve("admin", action.id, "reject")).rejects.toMatchObject(
        {
          status: 404,
        }
      )
      await expect(
        fx.resolveAction.execute({
          actor: makeActor("mallory"),
          workspaceId: "ws-2",
          actionId: action.id,
          decision: "approve",
        })
      ).rejects.toMatchObject({ status: 404 })
      expect(await folderNames()).toEqual([])
    })

    it("refuses an expired suggestion with 409", async () => {
      const action = await propose("alice", "create_folder", {
        name: "Invoices",
        parentId: null,
      })
      fx.actionRepo.actions[0].expiresAt = new Date(Date.now() - 1)

      await expect(
        resolve("alice", action.id, "approve")
      ).rejects.toMatchObject({
        status: 409,
      })
      expect(fx.actionRepo.actions[0].status).toBe("expired")
      expect(await folderNames()).toEqual([])
    })

    it("rejects without running anything, and cannot be approved after", async () => {
      const action = await propose("alice", "create_folder", {
        name: "Invoices",
        parentId: null,
      })

      const rejected = await resolve("alice", action.id, "reject")

      expect(rejected.status).toBe("rejected")
      expect(fx.actionRepo.audits[0].action).toBe("agent_action.rejected")
      await expect(
        resolve("alice", action.id, "approve")
      ).rejects.toMatchObject({
        status: 409,
      })
      expect(await folderNames()).toEqual([])
    })

    it("re-checks access on approve: a user demoted since gets a failed action", async () => {
      const action = await propose("alice", "create_folder", {
        name: "Invoices",
        parentId: null,
      })
      const alice = fx.workspaceRepo.members.find(
        (m) => m.workspaceId === "ws-1" && m.userId === "alice"
      )
      if (alice) alice.role = "viewer"

      const resolved = await resolve("alice", action.id, "approve")

      expect(resolved.status).toBe("failed")
      expect(resolved.result?.error).toBeDefined()
      expect(await folderNames()).toEqual([])
    })

    it("creates the new folder first, then moves the items into it", async () => {
      const action = await propose("alice", "move_items", {
        items: [
          { type: "document", id: "public-doc" },
          { type: "document", id: "secret-doc" },
        ],
        newFolder: { name: "Archive", parentId: null },
      })

      const resolved = await resolve("alice", action.id, "approve")
      const createdId = resolved.result?.createdFolderId

      expect(resolved.status).toBe("done")
      expect(await folderOf("public-doc")).toBe(createdId)
      expect(await folderOf("secret-doc")).toBe(createdId)
    })

    it("keeps going when one item fails, and records each result", async () => {
      const target = await fx.folder("alice", "Target")
      const box = await fx.folder("alice", "Box")
      const action = await propose("alice", "move_items", {
        items: [
          { type: "folder", id: box.id },
          { type: "document", id: "public-doc" },
        ],
        targetFolderId: target.id,
      })

      // Changed after the proposal: moving Box into Target now means into itself
      await fx.moveFolder.execute({
        actor: makeActor("alice"),
        workspaceId: "ws-1",
        id: target.id,
        parentId: box.id,
      })

      const resolved = await resolve("alice", action.id, "approve")

      expect(resolved.status).toBe("failed")
      expect(resolved.result?.items).toEqual([
        expect.objectContaining({ type: "folder", name: "Box", ok: false }),
        expect.objectContaining({
          type: "document",
          name: "public-doc.pdf",
          ok: true,
        }),
      ])
      expect(await folderOf("public-doc")).toBe(target.id)
    })
  })

  describe("ReconcileAgentActions", () => {
    const claim = async (minutesAgo: number) => {
      const action = await propose("alice", "create_folder", {
        name: `Folder ${minutesAgo}`,
        parentId: null,
      })
      const stored = fx.actionRepo.actions.find((a) => a.id === action.id)
      if (stored) {
        stored.status = "running"
        stored.resolvedAt = new Date(Date.now() - minutesAgo * 60_000)
      }

      return action
    }

    it("closes actions running for over 5 minutes as outcome unknown, with an audit row", async () => {
      const stuck = await claim(6)
      const recent = await claim(1)

      const { closed } = await new ReconcileAgentActions(fx.actionRepo).execute(
        {
          now: new Date(),
        }
      )

      expect(closed).toEqual([stuck.id])
      expect(
        fx.actionRepo.actions.find((a) => a.id === stuck.id)
      ).toMatchObject({
        status: "failed",
        result: { error: "outcome unknown", outcomeUnknown: true },
      })
      expect(
        fx.actionRepo.actions.find((a) => a.id === recent.id)?.status
      ).toBe("running")
      expect(fx.actionRepo.audits).toEqual([
        expect.objectContaining({
          actorId: null,
          action: "agent_action.outcome_unknown",
          targetId: stuck.id,
          meta: expect.objectContaining({ approvedBy: "alice" }),
        }),
      ])
    })
  })
})
