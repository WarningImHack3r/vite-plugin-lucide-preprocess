import { defineConfig } from "vite-plus";

export default defineConfig({
	staged: {
		"*": "vp check --fix"
	},
	lint: {
		jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
		rules: {
			"vite-plus/prefer-vite-plus-imports": "error",
			"no-unused-vars": [
				"error",
				/*
				 * lax no-unused-vars to follow what TS does
				 * copied from: https://typescript-eslint.io/rules/no-unused-vars/#what-benefits-does-this-rule-have-over-typescript
				 */
				{
					args: "all",
					argsIgnorePattern: "^_",
					caughtErrors: "all",
					caughtErrorsIgnorePattern: "^_",
					destructuredArrayIgnorePattern: "^_",
					varsIgnorePattern: "^_",
					ignoreRestSiblings: true
				}
			]
		},
		options: { typeAware: true, typeCheck: true }
	},
	fmt: {
		useTabs: true,
		trailingComma: "none",
		printWidth: 100,
		arrowParens: "avoid",
		sortPackageJson: false,
		ignorePatterns: ["package-lock.json", "pnpm-lock.yaml", "yarn.lock"]
	}
});
