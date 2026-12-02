import { ITestUser } from "../support/commands"
import { makeUser } from "../support/users"

describe("members and invitations", () => {
  let owner: ITestUser
  let workspaceId: string

  beforeEach(() => {
    owner = makeUser("Owner")

    cy.signUpWithWorkspace(owner, "Acme Legal").then((id) => {
      workspaceId = id
    })
  })

  it("invites someone by link and lets them join", () => {
    const invitee = makeUser("Invitee")

    cy.visit(`/w/${workspaceId}/settings/members`)
    cy.contains("You are Owner in this workspace.").should("be.visible")
    cy.contains("button", "Invite").click()

    cy.dialog().within(() => {
      cy.get("#invite-email").type(invitee.email)
      cy.contains("button", "Create invite link").click()
      cy.get("#invite-url")
        .invoke("val")
        .should("match", /\/invite\/[^/]+$/)
    })

    cy.get("#invite-url")
      .invoke("val")
      .then((url) => {
        const path = new URL(String(url)).pathname

        cy.clearCookies()
        cy.apiSignUp(invitee)
        cy.visit(path)
      })

    cy.contains("Join Acme Legal").should("be.visible")
    cy.contains("You were invited as Member").should("be.visible")
    cy.contains("button", "Accept invitation").click()

    cy.location("pathname").should("eq", `/w/${workspaceId}`)
    cy.visit(`/w/${workspaceId}/settings/members`)
    cy.contains("You are Member in this workspace.").should("be.visible")
    cy.contains(owner.email).should("be.visible")
    cy.contains(invitee.email).should("be.visible")
  })

  it("does not let another account use the invitation", () => {
    const invitee = makeUser("Invitee")
    const other = makeUser("Other")

    cy.apiInvite(workspaceId, invitee.email, "member").then((invitationId) => {
      cy.clearCookies()
      cy.apiSignUp(other)
      cy.visit(`/invite/${invitationId}`)
    })

    cy.contains("Invitation not found").should("be.visible")
    cy.contains(`You are signed in as ${other.email}`).should("be.visible")
  })

  it("hides inviting from members and adding from viewers", () => {
    const member = makeUser("Member")
    const viewer = makeUser("Viewer")

    cy.apiInvite(workspaceId, member.email, "member").as("memberInvite")
    cy.apiInvite(workspaceId, viewer.email, "viewer").as("viewerInvite")

    cy.get<string>("@memberInvite").then((invitationId) => {
      cy.clearCookies()
      cy.apiSignUp(member)
      cy.apiAcceptInvitation(invitationId)
    })

    cy.visit(`/w/${workspaceId}/settings/members`)
    cy.contains("You are Member in this workspace.").should("be.visible")
    cy.contains("button", "Invite").should("not.exist")
    cy.visit(`/w/${workspaceId}`)
    cy.contains("button", "New").should("be.visible")

    cy.get<string>("@viewerInvite").then((invitationId) => {
      cy.clearCookies()
      cy.apiSignUp(viewer)
      cy.apiAcceptInvitation(invitationId)
    })

    cy.visit(`/w/${workspaceId}`)
    cy.contains("h1", "All files").should("be.visible")
    cy.contains("button", "New").should("not.exist")
  })
})
