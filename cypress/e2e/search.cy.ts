import { makeUser } from "../support/users"

// Name search only: it runs in Postgres and never calls an embedding model
describe("search", () => {
  let workspaceId: string

  beforeEach(() => {
    const owner = makeUser("Owner")

    cy.signUpWithWorkspace(owner).then((id) => {
      workspaceId = id

      cy.apiCreateFolder(workspaceId, "HR").then((hrId) => {
        cy.apiCreateFolder(workspaceId, "Contract templates", hrId)
      })
      cy.seedDocument({
        workspaceId,
        email: owner.email,
        title: "Employment contract.pdf",
      })
      cy.seedDocument({ workspaceId, email: owner.email, title: "Budget.pdf" })
    })
  })

  it("finds files and folders from the search box", () => {
    cy.visit(`/w/${workspaceId}`)
    cy.get('input[placeholder="Search files and folders"]').type("contract")

    cy.get('[role="option"]')
      .should("contain", "Employment contract.pdf")
      .and("contain", "Contract templates")
      .and("contain", "All files / HR")
      .and("not.contain", "Budget.pdf")

    cy.contains('[role="option"]', "View all results").click()

    cy.location("pathname").should("eq", `/w/${workspaceId}/search`)
    cy.contains("h1", "Results for “contract”").should("be.visible")
    cy.contains("2 matches").should("be.visible")
  })

  it("opens a folder result", () => {
    cy.visit(`/w/${workspaceId}`)
    cy.get('input[placeholder="Search files and folders"]').type("templates")
    cy.contains('[role="option"]', "Contract templates").click()

    cy.location("pathname").should("match", /\/folders\/[^/]+$/)
    cy.contains("h1", "Contract templates").should("be.visible")
  })

  it("focuses the search box with the keyboard shortcut", () => {
    cy.visit(`/w/${workspaceId}`)
    cy.contains("h1", "All files").should("be.visible")
    cy.get("body").type("{meta}k")

    cy.focused().should("have.attr", "placeholder", "Search files and folders")
  })

  it("says when nothing matches", () => {
    cy.visit(`/w/${workspaceId}/search?q=zzzz`)

    cy.contains("h1", "Results for “zzzz”").should("be.visible")
    cy.contains("0 matches").should("be.visible")
  })
})
