import { ITestUser } from "../support/commands"
import { makeUser } from "../support/users"

const tile = (name: string) =>
  cy.get(`[data-slot="tile"]:has(> button[aria-label="${name}"])`)

const card = (summary: string) =>
  cy.get(`[role="group"][aria-label="Suggested change: ${summary}"]`)

// Suggestions are seeded as if the assistant had made them: no model is called
describe("suggested changes in Ask", () => {
  let owner: ITestUser
  let workspaceId: string
  let documentId: string
  let folderId: string

  const moveInvoice = {
    kind: "move_items" as const,
    summary: "Move 1 item to Invoices",
    items: [{ type: "document" as const, name: "Q3 invoice.pdf" }],
  }

  // A function, so ids from beforeEach are read once they exist
  const seed = (
    actions: () => Parameters<typeof cy.seedAgentActions>[0]["actions"]
  ) =>
    cy.then(() =>
      cy.seedAgentActions({
        workspaceId,
        email: owner.email,
        actions: actions(),
      })
    )

  const moveInvoiceArgs = () => ({
    items: [{ type: "document", id: documentId }],
    targetFolderId: folderId,
  })

  beforeEach(() => {
    owner = makeUser("Owner")

    cy.signUpWithWorkspace(owner, "Acme Legal").then((id) => {
      workspaceId = id
    })
    cy.then(() =>
      cy.seedDocument({
        workspaceId,
        email: owner.email,
        title: "Q3 invoice.pdf",
      })
    ).then((id) => {
      documentId = id
    })
    cy.then(() => cy.apiCreateFolder(workspaceId, "Invoices")).then((id) => {
      folderId = id
    })
  })

  it("moves the file only after the user approves the card", () => {
    seed(() => [{ ...moveInvoice, args: moveInvoiceArgs() }]).then(
      ({ conversationId }) => {
        cy.visit(`/w/${workspaceId}`)
        tile("Q3 invoice.pdf").should("be.visible")

        cy.visit(`/w/${workspaceId}/ask/${conversationId}`)
        card(moveInvoice.summary).within(() => {
          cy.contains("Waiting for your approval").should("be.visible")
          cy.contains("button", "Approve").click()
          cy.contains("Done").should("be.visible")
          cy.contains("button", "Approve").should("not.exist")
        })

        cy.visit(`/w/${workspaceId}/folders/${folderId}`)
        tile("Q3 invoice.pdf").should("be.visible")
      }
    )
  })

  it("changes nothing when the user rejects the card", () => {
    seed(() => [{ ...moveInvoice, args: moveInvoiceArgs() }]).then(
      ({ conversationId }) => {
        cy.visit(`/w/${workspaceId}/ask/${conversationId}`)
        card(moveInvoice.summary).within(() => {
          cy.contains("button", "Reject").click()
          cy.contains("Rejected").should("be.visible")
        })

        cy.reload()
        card(moveInvoice.summary).should("contain.text", "Rejected")

        cy.visit(`/w/${workspaceId}`)
        tile("Q3 invoice.pdf").should("be.visible")
      }
    )
  })

  it("shows expired and unknown outcomes without buttons", () => {
    seed(() => [
      {
        kind: "create_folder",
        args: { name: "Old", parentId: null },
        summary: "Create folder “Old” in All files",
        items: [{ type: "folder", name: "Old" }],
        expiresInMinutes: -1,
      },
      {
        kind: "create_folder",
        args: { name: "Lost", parentId: null },
        summary: "Create folder “Lost” in All files",
        items: [{ type: "folder", name: "Lost" }],
        status: "failed",
        result: { items: [], error: "outcome unknown", outcomeUnknown: true },
      },
    ]).then(({ conversationId }) => {
      cy.visit(`/w/${workspaceId}/ask/${conversationId}`)

      card("Create folder “Old” in All files").within(() => {
        cy.contains("Expired").should("be.visible")
        cy.get("button").should("not.exist")
      })
      card("Create folder “Lost” in All files").within(() => {
        cy.contains("Outcome unknown, check your files").should("be.visible")
        cy.get("button").should("not.exist")
      })
    })
  })

  it("does not let another member approve someone else's suggestion", () => {
    const member = makeUser("Member")

    seed(() => [
      {
        kind: "create_folder",
        args: { name: "Theirs", parentId: null },
        summary: "Create folder “Theirs” in All files",
        items: [{ type: "folder", name: "Theirs" }],
      },
    ]).then(({ actionIds }) => {
      cy.apiInvite(workspaceId, member.email, "member").then((invitationId) => {
        cy.clearCookies()
        cy.apiSignUp(member)
        cy.apiAcceptInvitation(invitationId)
      })

      cy.then(() =>
        cy.request({
          method: "POST",
          url: `/api/workspaces/${workspaceId}/agent-actions/${actionIds[0]}`,
          body: { decision: "approve" },
          headers: { Origin: Cypress.config("baseUrl") ?? "" },
          failOnStatusCode: false,
        })
      )
        .its("status")
        .should("eq", 404)
    })
  })
})
