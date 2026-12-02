import { makeUser } from "../support/users"

describe("auth and onboarding", () => {
  it("signs up, creates a workspace and lands in it", () => {
    const user = makeUser("Owner")

    cy.visit("/sign-up")
    cy.get("#sign-up-name").type(user.name)
    cy.get("#sign-up-email").type(user.email)
    cy.get("#sign-up-password").type(user.password)
    cy.contains("button", "Create account").click()

    cy.location("pathname").should("eq", "/onboarding")
    cy.get("#workspace-name").type("Acme Legal")
    cy.contains("button", "Create workspace").click()

    cy.location("pathname").should("match", /^\/w\/[^/]+$/)
    cy.contains("h1", "All files").should("be.visible")
    cy.contains("Acme Legal").should("be.visible")
  })

  it("shows validation errors on an empty sign up", () => {
    cy.visit("/sign-up")
    cy.contains("button", "Create account").click()

    cy.contains("At least 2 characters").should("be.visible")
    cy.contains("Enter a valid email").should("be.visible")
    cy.contains("At least 8 characters").should("be.visible")
  })

  it("signs out and back in", () => {
    const user = makeUser("Owner")

    cy.signUpWithWorkspace(user).then((workspaceId) => {
      cy.visit(`/w/${workspaceId}`)
      cy.get('button[aria-label="Account"]').click()
      cy.menuItem("Sign out").click()
      cy.location("pathname").should("eq", "/sign-in")

      cy.get("#sign-in-email").type(user.email)
      cy.get("#sign-in-password").type(user.password)
      cy.contains("button", "Sign in").click()

      cy.location("pathname").should("eq", `/w/${workspaceId}`)
    })
  })

  it("rejects a wrong password", () => {
    const user = makeUser("Owner")

    cy.apiSignUp(user)
    cy.clearCookies()

    cy.visit("/sign-in")
    cy.get("#sign-in-email").type(user.email)
    cy.get("#sign-in-password").type("not-the-password")
    cy.contains("button", "Sign in").click()

    cy.get("[data-sonner-toast]").should("be.visible")
    cy.location("pathname").should("eq", "/sign-in")
  })

  it("sends a signed out visitor to sign in and back after", () => {
    const user = makeUser("Owner")

    cy.signUpWithWorkspace(user).then((workspaceId) => {
      cy.clearCookies()
      cy.visit(`/w/${workspaceId}/settings/members`)

      cy.location("pathname").should("eq", "/sign-in")
      cy.get("#sign-in-email").type(user.email)
      cy.get("#sign-in-password").type(user.password)
      cy.contains("button", "Sign in").click()

      cy.location("pathname").should("eq", `/w/${workspaceId}/settings/members`)
    })
  })

  it("hides a workspace from someone who is not a member", () => {
    const owner = makeUser("Owner")
    const stranger = makeUser("Stranger")

    cy.signUpWithWorkspace(owner).then((workspaceId) => {
      cy.clearCookies()
      cy.signUpWithWorkspace(stranger)

      cy.request({ url: `/w/${workspaceId}`, failOnStatusCode: false })
        .its("status")
        .should("eq", 404)
    })
  })
})
