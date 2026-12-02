import { ITestUser } from "../support/commands"
import { makeUser } from "../support/users"

describe("workspace usage", () => {
  let owner: ITestUser
  let workspaceId: string

  beforeEach(() => {
    owner = makeUser("Owner")

    cy.signUpWithWorkspace(owner, "Acme Legal").then((id) => {
      workspaceId = id
    })
  })

  it("shows cost, models and members to the owner", () => {
    cy.then(() => cy.seedUsage({ workspaceId, email: owner.email }))

    cy.visit(`/w/${workspaceId}`)
    cy.contains("a", "Usage").click()

    cy.location("pathname").should("eq", `/w/${workspaceId}/settings/usage`)
    cy.contains("h1", "Usage").should("be.visible")
    cy.contains("Last 30 days, UTC").should("be.visible")
    cy.contains("$0.25").should("be.visible")
    cy.contains("6.2K").should("be.visible")
    cy.contains("Daily cost").should("be.visible")
    cy.contains("claude-sonnet-5-5").should("be.visible")
    cy.contains("text-embedding-3-small").should("be.visible")
    cy.contains(owner.name).should("be.visible")
    cy.contains("Document processing").should("be.visible")

    cy.contains("button", "7 days").click()
    cy.location("search").should("eq", "?range=7")
    cy.contains("Last 7 days, UTC").should("be.visible")
  })

  it("shows an empty chart when nothing was called", () => {
    cy.visit(`/w/${workspaceId}/settings/usage`)

    cy.contains("No usage in this period").should("be.visible")
    cy.contains("$0").should("be.visible")
  })

  it("hides usage from members", () => {
    const member = makeUser("Member")

    cy.then(() => cy.apiInvite(workspaceId, member.email, "member")).then(
      (invitationId) => {
        cy.clearCookies()
        cy.apiSignUp(member)
        cy.apiAcceptInvitation(invitationId)
      }
    )

    cy.then(() => {
      cy.visit(`/w/${workspaceId}`)
      cy.contains("a", "Members").should("be.visible")
      cy.contains("a", "Usage").should("not.exist")

      cy.request({
        url: `/api/workspaces/${workspaceId}/usage`,
        failOnStatusCode: false,
      })
        .its("status")
        .should("eq", 403)

      cy.visit(`/w/${workspaceId}/settings/usage`, { failOnStatusCode: false })
      cy.contains("could not be found").should("be.visible")
    })
  })

  it("validates the range in the API", () => {
    cy.then(() =>
      cy.request({
        url: `/api/workspaces/${workspaceId}/usage?range=abc`,
        failOnStatusCode: false,
      })
    )
      .its("status")
      .should("eq", 400)

    cy.then(() =>
      cy.request(`/api/workspaces/${workspaceId}/usage?range=7`)
    ).then((res) => {
      expect(res.body.range).to.eq(7)
      expect(res.body.days).to.have.length(7)
    })
  })
})
