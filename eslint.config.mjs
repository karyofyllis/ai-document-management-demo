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
    "src/components/ui/**",
    "src/hooks/use-mobile.ts",
    "drizzle/**",
  ]),
  // Config is read only through core/env.ts
  {
    files: ["**/*.{js,jsx,mjs,ts,tsx,mts,cts}"],
    ignores: ["src/core/env.ts"],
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
              target: "./src/domain",
              from: [
                "./src/infrastructure",
                "./src/core",
                "./src/features",
                "./src/app",
                "./src/worker",
                "./src/db",
                "./src/components",
              ],
              message: "domain must not depend on outer layers.",
            },
            {
              target: ["./src/features", "./src/app"],
              from: ["./src/infrastructure", "./src/db"],
              message: "Go through a use case via core/container.",
            },
            {
              target: "./src/worker",
              from: ["./src/features", "./src/app", "./src/components"],
              message: "The worker must not import UI code.",
            },
          ],
        },
      ],
    },
  },
]);

export default eslintConfig;
