import { ITestUser } from "../support/commands"
import { makeUser } from "../support/users"

// The tile, found by its select button
const tile = (name: string) =>
  cy.get(`[data-slot="tile"]:has(> button[aria-label="${name}"])`)

describe("sharing", () => {
  let owner: ITestUser
  let member: ITestUser
  let workspaceId: string

  beforeEach(() => {
    owner = makeUser("Owner")
    member = makeUser("Member")

    cy.signUpWithWorkspace(owner).then((id) => {
      workspaceId = id

      cy.seedDocument({
        workspaceId,
        email: owner.email,
        title: "Salaries.pdf",
      })
      cy.apiInvite(workspaceId, member.email, "member").then((invitationId) => {
        cy.clearCookies()
        cy.apiSignUp(member)
        cy.apiAcceptInvitation(invitationId)
      })
    })

    cy.apiSignIn(owner)
  })

  it("restricts a document, then shares it with one member", () => {
    cy.visit(`/w/${workspaceId}`)
    cy.get('button[aria-label="Actions for Salaries.pdf"]').click()
    cy.menuItem("Share").click()

    cy.dialog().within(() => {
      cy.contains("Share document").should("be.visible")
    })
    cy.selectOption("#share-visibility", "Only people and roles below")
    cy.dialog().contains("Nobody else yet.").should("be.visible")
    cy.dialog().contains("button", "Save").click()

    cy.toast("Sharing updated").should("be.visible")
    tile("Salaries.pdf").find('[aria-label="Restricted"]').should("exist")

    cy.apiSignIn(member)
    cy.visit(`/w/${workspaceId}`)
    cy.contains("h1", "All files").should("be.visible")
    tile("Salaries.pdf").should("not.exist")

    cy.apiSignIn(owner)
    cy.visit(`/w/${workspaceId}`)
    cy.get('button[aria-label="Actions for Salaries.pdf"]').click()
    cy.menuItem("Share").click()
    cy.selectOption('[aria-label="Add a person"]', member.name)
    cy.dialog().contains(member.name).should("be.visible")
    cy.dialog().contains("button", "Save").click()
    cy.toast("Sharing updated").should("be.visible")

    cy.apiSignIn(member)
    cy.visit(`/w/${workspaceId}`)
    tile("Salaries.pdf").should("be.visible")
  })

  it("hides a restricted folder from members without access", () => {
    cy.apiCreateFolder(workspaceId, "Board").then((folderId) => {
      cy.visit(`/w/${workspaceId}/folders/${folderId}`)
      cy.contains("button", "Share").click()

      cy.dialog().contains("Share folder").should("be.visible")
      cy.selectOption("#share-visibility", "Only people and roles below")
      cy.dialog().contains("button", "Save").click()
      cy.toast("Sharing updated").should("be.visible")

      cy.apiSignIn(member)
      cy.visit(`/w/${workspaceId}`)
      cy.contains("h1", "All files").should("be.visible")
      tile("Board").should("not.exist")

      // Streamed under loading.tsx, so the status is 200 with the not-found page
      cy.visit(`/w/${workspaceId}/folders/${folderId}`, {
        failOnStatusCode: false,
      })
      cy.contains("This page could not be found").should("be.visible")
      cy.contains("h1", "Board").should("not.exist")
    })
  })
})
