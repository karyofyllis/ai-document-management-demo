import { ITestUser } from "../support/commands"
import { makeUser } from "../support/users"

// The tile, found by its select button
const tile = (name: string) =>
  cy.get(`[data-slot="tile"]:has(> button[aria-label="${name}"])`)

const openActions = (name: string) =>
  cy.get(`button[aria-label="Actions for ${name}"]`).click()

describe("folders", () => {
  let owner: ITestUser
  let workspaceId: string

  beforeEach(() => {
    owner = makeUser("Owner")

    cy.signUpWithWorkspace(owner).then((id) => {
      workspaceId = id
    })
  })

  it("creates a folder from the New menu", () => {
    cy.visit(`/w/${workspaceId}`)
    cy.contains("button", "New").click()
    cy.menuItem("New folder").click()

    cy.dialog().within(() => {
      cy.contains("New folder").should("be.visible")
      cy.get("#folder-name").type("HR")
      cy.contains("button", "Create").click()
    })

    cy.toast("Folder created").should("be.visible")
    tile("HR").should("be.visible")
  })

  it("rejects a duplicate name among siblings", () => {
    cy.apiCreateFolder(workspaceId, "HR")
    cy.visit(`/w/${workspaceId}`)
    cy.contains("button", "New").click()
    cy.menuItem("New folder").click()

    cy.dialog().within(() => {
      cy.get("#folder-name").type("hr")
      cy.contains("button", "Create").click()
      cy.get("#folder-name").should("have.attr", "aria-invalid", "true")
    })
  })

  it("renames a folder", () => {
    cy.apiCreateFolder(workspaceId, "HR")
    cy.visit(`/w/${workspaceId}`)
    openActions("HR")
    cy.menuItem("Rename").click()

    cy.dialog().within(() => {
      cy.get("#folder-name").clear().type("People")
      cy.contains("button", "Rename").click()
    })

    cy.toast("Folder renamed").should("be.visible")
    tile("People").should("be.visible")
    tile("HR").should("not.exist")
  })

  it("opens a nested folder and walks back with the breadcrumbs", () => {
    cy.apiCreateFolder(workspaceId, "HR").then((hrId) => {
      cy.apiCreateFolder(workspaceId, "Contracts", hrId)
      cy.visit(`/w/${workspaceId}`)

      tile("HR").dblclick()
      cy.location("pathname").should("eq", `/w/${workspaceId}/folders/${hrId}`)
      cy.contains("h1", "HR").should("be.visible")
      tile("Contracts").should("be.visible")

      cy.contains("h1 a", "All files").click()
      cy.location("pathname").should("eq", `/w/${workspaceId}`)
    })
  })

  it("moves a folder into another one", () => {
    cy.apiCreateFolder(workspaceId, "HR").then((hrId) => {
      cy.apiCreateFolder(workspaceId, "Contracts")
      cy.visit(`/w/${workspaceId}`)
      openActions("Contracts")
      cy.menuItem("Move").click()

      cy.dialog().within(() => {
        cy.contains('[aria-label="Folders"] button', "HR").click()
        cy.contains("button", "Move here").click()
      })

      cy.toast("Moved").should("be.visible")
      tile("Contracts").should("not.exist")

      cy.visit(`/w/${workspaceId}/folders/${hrId}`)
      tile("Contracts").should("be.visible")
    })
  })

  it("deletes an empty folder but not one with a document inside", () => {
    cy.apiCreateFolder(workspaceId, "Archive")
    cy.apiCreateFolder(workspaceId, "HR")
    cy.seedDocument({ workspaceId, email: owner.email, title: "Offer.pdf" })
    cy.visit(`/w/${workspaceId}`)

    openActions("Offer.pdf")
    cy.menuItem("Move").click()
    cy.dialog().within(() => {
      cy.contains('[aria-label="Folders"] button', "HR").click()
      cy.contains("button", "Move here").click()
    })
    cy.toast("Moved").should("be.visible")
    tile("Offer.pdf").should("not.exist")

    openActions("HR")
    cy.menuItem("Delete").click()
    cy.dialog().contains("button", "Delete").click()
    cy.get("[data-sonner-toast]").should("not.contain", "Folder deleted")
    tile("HR").should("exist")

    cy.dialog().contains("button", "Cancel").click()
    openActions("Archive")
    cy.menuItem("Delete").click()
    cy.dialog().contains("button", "Delete").click()

    cy.toast("Folder deleted").should("be.visible")
    tile("Archive").should("not.exist")
  })
})
