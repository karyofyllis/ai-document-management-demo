import type {
  ISeedAgentActionsInput,
  ISeedDocumentInput,
  ISeedUsageInput,
} from "../../cypress.config"

export interface ITestUser {
  name: string
  email: string
  password: string
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      apiSignUp(user: ITestUser): Chainable<void>
      apiSignIn(user: ITestUser): Chainable<void>
      apiCreateWorkspace(name: string): Chainable<string>
      apiCreateFolder(
        workspaceId: string,
        name: string,
        parentId?: string | null
      ): Chainable<string>
      apiInvite(
        workspaceId: string,
        email: string,
        role: "admin" | "member" | "viewer"
      ): Chainable<string>
      apiAcceptInvitation(invitationId: string): Chainable<void>
      seedDocument(input: ISeedDocumentInput): Chainable<string>
      seedUsage(input: ISeedUsageInput): Chainable<null>
      seedAgentActions(
        input: ISeedAgentActionsInput
      ): Chainable<{ conversationId: string; actionIds: string[] }>
      signUpWithWorkspace(
        user: ITestUser,
        workspaceName?: string
      ): Chainable<string>
      menuItem(name: string): Chainable<JQuery<HTMLElement>>
      dialog(): Chainable<JQuery<HTMLElement>>
      toast(text: string): Chainable<JQuery<HTMLElement>>
      selectOption(trigger: string, option: string): Chainable<void>
    }
  }
}

// Better Auth rejects state-changing requests without a trusted Origin
const origin = () => ({ Origin: Cypress.config("baseUrl") ?? "" })

const post = (url: string, body?: object) =>
  cy.request({ method: "POST", url, body, headers: origin() })

Cypress.Commands.add("apiSignUp", (user: ITestUser) => {
  post("/api/auth/sign-up/email", user)
})

Cypress.Commands.add("apiSignIn", (user: ITestUser) => {
  cy.clearCookies()
  post("/api/auth/sign-in/email", {
    email: user.email,
    password: user.password,
  })
})

Cypress.Commands.add("apiCreateWorkspace", (name: string) =>
  post("/api/workspaces", { name }).then((res) => res.body.workspace.id)
)

Cypress.Commands.add(
  "apiCreateFolder",
  (workspaceId: string, name: string, parentId: string | null = null) =>
    post(`/api/workspaces/${workspaceId}/folders`, { name, parentId }).then(
      (res) => res.body.id
    )
)

Cypress.Commands.add(
  "apiInvite",
  (workspaceId: string, email: string, role: string) =>
    post(`/api/workspaces/${workspaceId}/invitations`, { email, role }).then(
      (res) => res.body.invitation.id
    )
)

Cypress.Commands.add("apiAcceptInvitation", (invitationId: string) => {
  post(`/api/invitations/${invitationId}/accept`)
})

Cypress.Commands.add("seedDocument", (input: ISeedDocumentInput) =>
  cy.task<string>("seedDocument", input)
)

Cypress.Commands.add("seedUsage", (input: ISeedUsageInput) =>
  cy.task<null>("seedUsage", input)
)

Cypress.Commands.add("seedAgentActions", (input: ISeedAgentActionsInput) =>
  cy.task<{ conversationId: string; actionIds: string[] }>(
    "seedAgentActions",
    input
  )
)

Cypress.Commands.add(
  "signUpWithWorkspace",
  (user: ITestUser, workspaceName = "E2E Workspace") => {
    cy.apiSignUp(user)

    return cy.apiCreateWorkspace(workspaceName)
  }
)

Cypress.Commands.add("menuItem", (name: string) =>
  cy.contains('[role="menuitem"]', name)
)

Cypress.Commands.add("dialog", () => cy.get('[role="dialog"]'))

Cypress.Commands.add("toast", (text: string) =>
  cy.contains("[data-sonner-toast]", text)
)

Cypress.Commands.add("selectOption", (trigger: string, option: string) => {
  cy.get(trigger).click()
  cy.contains('[role="option"]', option).click()
})
