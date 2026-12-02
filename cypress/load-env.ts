import { existsSync } from "node:fs"

// Cypress runs its config in its own process, so load the same file the app
// and worker use. Imported before src/core/env.ts; CI sets real variables
if (existsSync(".env.local")) process.loadEnvFile(".env.local")
