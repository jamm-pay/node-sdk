// @ts-check

import { defineConfig } from 'eslint/config';
import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import unusedImports from "eslint-plugin-unused-imports";

export default defineConfig(
    eslint.configs.recommended,
    tseslint.configs.recommended,
    {
        rules: {
            "no-console": ["error", { allow: ["error"] }]
        }
    },
    {
        // Allow console.* for test files and examples.
        rules: {
            "no-console": "off"
        },
        files: [
            "**/*.test.ts",
            "**/*.spec.ts",
            "examples/*",
        ],
    },
    {
        // Do not lint protogen files, causes CI test to fail.
        ignores: ["src/lib/proto/**"],
    },
    {
        plugins: {
            "unused-imports": unusedImports,
        },
        rules: {
            "unused-imports/no-unused-imports": "error",
            // Use the TS-aware variant: the core rule false-positives on
            // parameter names in type signatures (e.g. method types on an
            // object type), which are declarations, not bindings.
            "no-unused-vars": "off",
            "@typescript-eslint/no-unused-vars": ["error", {
                vars: "all",
                args: "after-used",
                caughtErrors: "all",
                ignoreRestSiblings: false,
                reportUsedIgnorePattern: false
            }],
            'indent': ['error', 4, { SwitchCase: 1 }],
        }
    }
);
