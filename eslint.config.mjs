import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated / vendored
    "components/ui/**",
    "hooks/use-mobile.ts",
    "db/migrations/**",
  ]),
  // Config is read only through core/env.ts
  {
    files: ["**/*.{js,jsx,mjs,ts,tsx,mts,cts}"],
    ignores: ["core/env.ts"],
    rules: {
      "no-restricted-properties": [
        "error",
        {
          object: "process",
          property: "env",
          message: 'Import { env } from "@/core/env" instead.',
        },
      ],
    },
  },
  // Layer rules (see .claude/skills/clean-architecture)
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "import/no-restricted-paths": [
        "error",
        {
          zones: [
            {
              target: "./domain",
              from: [
                "./infrastructure",
                "./core",
                "./features",
                "./app",
                "./worker",
                "./db",
                "./components",
              ],
              message: "domain must not depend on outer layers.",
            },
            {
              target: ["./features", "./app"],
              from: ["./infrastructure", "./db"],
              message: "Go through a use case via core/container.",
            },
            {
              target: "./worker",
              from: ["./features", "./app", "./components"],
              message: "The worker must not import UI code.",
            },
          ],
        },
      ],
    },
  },
]);

export default eslintConfig;
