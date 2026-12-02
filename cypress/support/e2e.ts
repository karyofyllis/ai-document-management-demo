import "./commands"

before(() => {
  cy.task("cleanup")
})

// These flows must never spend AI credits: asking calls the chat model and a
// finished upload queues embeddings. Fail the test if either is requested
beforeEach(() => {
  cy.intercept("POST", "/api/workspaces/*/ask", () => {
    throw new Error("e2e tests must not call Ask (AI usage)")
  })
  cy.intercept("POST", "/api/workspaces/*/uploads*", () => {
    throw new Error("e2e tests must not upload (embeddings)")
  })
})
