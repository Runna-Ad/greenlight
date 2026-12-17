import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // El <Link> de Next pre-carga cada enlace visible en cada refresh en vivo; con todo el
  // equipo eso tumbó la base (2026-12-17). Todos los enlaces pasan por el que espera la
  // intención (mouse, teclado o toque).
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/components/ui/link-intencion.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "next/link",
              message: 'Usa `import Link from "@/components/ui/link-intencion"`: sólo pre-carga con intención (ver ese archivo).',
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Worktrees de sesiones paralelas de Claude (traen su propio .next/):
    ".claude/**",
  ]),
]);

export default eslintConfig;
