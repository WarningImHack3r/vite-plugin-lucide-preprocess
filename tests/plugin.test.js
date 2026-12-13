import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vite-plus/test";
import {
	iconCompToDashed,
	importsMatcher,
	plugin,
	rawModulesToLists,
	supportedLibraries
} from "../src/plugin.js";
import renamedReplacements from "../src/renamedModules.js";
import { devDependencies } from "../package.json" with { type: "json" };

describe("Regex matching", () => {
	test("single import statement", () => {
		const code = `import { Icon1 } from "lucide-react";`;
		const matches = [...code.matchAll(importsMatcher)];
		expect(matches).not.toBe(null);
		expect(matches).toHaveLength(1);
		expect(matches[0]).toHaveLength(7);
		expect(matches[0][2]).toBe(" Icon1 ");
	});

	test("type import is skipped", () => {
		const code = `import type { Icon } from "lucide-solid";`;
		const matches = [...code.matchAll(importsMatcher)];
		expect(matches).not.toBe(null);
		expect(matches).toHaveLength(0);
	});

	describe("Imports-level matching", () => {
		test("multiple import statements with single component", () => {
			const code = `
			import { Icon1 } from "lucide-react";
			import { Icon2 } from "lucide-react";
		`;
			const matches = [...code.matchAll(importsMatcher)];
			expect(matches).not.toBe(null);
			expect(matches).toHaveLength(2);
			expect(matches[0]).toHaveLength(7);
			expect(matches[0][2]).toBe(" Icon1 ");
			expect(matches[1]).toHaveLength(7);
			expect(matches[1][2]).toBe(" Icon2 ");
		});

		test("multiple import statements with multiple components", () => {
			const code = `
			import { Icon1 } from "lucide-react";
			import { Icon2, Icon3 } from "lucide-react";
		`;
			const matches = [...code.matchAll(importsMatcher)];
			expect(matches).not.toBe(null);
			expect(matches).toHaveLength(2);
			expect(matches[0]).toHaveLength(7);
			expect(matches[0][2]).toBe(" Icon1 ");
			expect(matches[1]).toHaveLength(7);
			expect(matches[1][2]).toBe(" Icon2, Icon3 ");
		});

		test("multiple import statements with only one matching", () => {
			const code = `
			import { Thing } from "another-package";
			import { Icon2 } from "lucide-svelte";
		`;
			const matches = [...code.matchAll(importsMatcher)];
			expect(matches).not.toBe(null);
			expect(matches).toHaveLength(1);
			expect(matches[0]).toHaveLength(7);
			expect(matches[0][2]).toBe(" Icon2 ");
		});

		test("multiple import statements with no matching", () => {
			const code = `
			import { Thing } from "another-package";
			import { Thing2 } from "another-package";
		`;
			const matches = [...code.matchAll(importsMatcher)];
			expect(matches).not.toBe(null);
			expect(matches).toHaveLength(0);
		});
	});

	describe("Component-level matching", () => {
		test("single multiline import statement", () => {
			const code = `
				import {
					Icon1
				} from "lucide-react";
			`;
			const matches = [...code.matchAll(importsMatcher)];
			expect(matches).not.toBe(null);
			expect(matches).toHaveLength(1);
			expect(matches[0]).toHaveLength(7);
			expect(matches[0][2].trim()).toBe("Icon1");
		});

		test("multiple multiline import statements with single component", () => {
			const code = `
				import {
					Icon1
				} from "lucide-react";
				import {
					Icon2
				} from "lucide-react";
			`;
			const matches = [...code.matchAll(importsMatcher)];
			expect(matches).not.toBe(null);
			expect(matches).toHaveLength(2);
			expect(matches[0]).toHaveLength(7);
			expect(matches[0][2].trim()).toBe("Icon1");
			expect(matches[1]).toHaveLength(7);
			expect(matches[1][2].trim()).toBe("Icon2");
		});

		test("single multiline import statement with multiple components", () => {
			const code = `
				import {
					Icon1,
					Icon2
				} from "lucide-react";
			`;
			const matches = [...code.matchAll(importsMatcher)];
			expect(matches).not.toBe(null);
			expect(matches).toHaveLength(1);
			expect(matches[0]).toHaveLength(7);
			expect(matches[0][2].trim()).toBe("Icon1,\n\t\t\t\t\tIcon2");
		});

		test("single multiline import statement with multiple components and trailing comma", () => {
			const code = `
				import {
					Icon1,
					Icon2,
				} from "lucide-react";
			`;
			const matches = [...code.matchAll(importsMatcher)];
			expect(matches).not.toBe(null);
			expect(matches).toHaveLength(1);
			expect(matches[0]).toHaveLength(7);
			expect(matches[0][2].trim()).toBe("Icon1,\n\t\t\t\t\tIcon2,");
		});

		test("single multiline import statement with multiple components, trailing comma and weighted spacing", () => {
			const code = `
				import {
				,
					Icon1 ,
					Icon2
					,Icon3 ,
					Icon4,
				} from "lucide-react";
			`;
			const matches = [...code.matchAll(importsMatcher)];
			expect(matches).not.toBe(null);
			expect(matches).toHaveLength(1);
			expect(matches[0]).toHaveLength(7);
			expect(matches[0][2].trim()).toBe(
				",\n\t\t\t\t\tIcon1 ,\n\t\t\t\t\tIcon2\n\t\t\t\t\t,Icon3 ,\n\t\t\t\t\tIcon4,"
			);
		});
	});
});

describe("Modules parsing", () => {
	describe("Inline imports", () => {
		test("single", () => {
			const modules = ` Icon1 `;
			const list = rawModulesToLists(modules);
			expect(list[0]).toHaveLength(1);
			expect(list[1]).toHaveLength(0);
			expect(list[0].map(m => m.name)).toStrictEqual(["Icon1"]);
			expect(list[0].map(m => m.importName)).toStrictEqual(["Icon1"]);
		});

		test("multiple", () => {
			const modules = ` Icon1, Icon2, Icon3 `;
			const list = rawModulesToLists(modules);
			expect(list[0]).toHaveLength(3);
			expect(list[1]).toHaveLength(0);
			expect(list[0].map(m => m.name)).toStrictEqual(["Icon1", "Icon2", "Icon3"]);
			expect(list[0].map(m => m.importName)).toStrictEqual(["Icon1", "Icon2", "Icon3"]);
		});

		test("single with trailing comma", () => {
			const modules = ` Icon1, `;
			const list = rawModulesToLists(modules);
			expect(list[0]).toHaveLength(1);
			expect(list[1]).toHaveLength(0);
			expect(list[0].map(m => m.name)).toStrictEqual(["Icon1"]);
			expect(list[0].map(m => m.importName)).toStrictEqual(["Icon1"]);
		});

		test("multiple with trailing comma", () => {
			const modules = ` Icon1, Icon2, Icon3, `;
			const list = rawModulesToLists(modules);
			expect(list[0]).toHaveLength(3);
			expect(list[1]).toHaveLength(0);
			expect(list[0].map(m => m.name)).toStrictEqual(["Icon1", "Icon2", "Icon3"]);
			expect(list[0].map(m => m.importName)).toStrictEqual(["Icon1", "Icon2", "Icon3"]);
		});

		test("single with alias", () => {
			const modules = ` Icon1 as Icon2 `;
			const list = rawModulesToLists(modules);
			expect(list[0]).toHaveLength(1);
			expect(list[1]).toHaveLength(0);
			expect(list[0].map(m => m.name)).toStrictEqual(["Icon2"]);
			expect(list[0].map(m => m.importName)).toStrictEqual(["Icon1"]);
		});

		test("single with alias and spaces", () => {
			const modules = ` Icon1  as  Icon2 `;
			const list = rawModulesToLists(modules);
			expect(list[0]).toHaveLength(1);
			expect(list[1]).toHaveLength(0);
			expect(list[0].map(m => m.name)).toStrictEqual(["Icon2"]);
			expect(list[0].map(m => m.importName)).toStrictEqual(["Icon1"]);
		});

		test("multiple with aliases", () => {
			const modules = `Icon1 as Icon2,Icon3, Icon4 as Icon5 `;
			const list = rawModulesToLists(modules);
			expect(list[0]).toHaveLength(3);
			expect(list[1]).toHaveLength(0);
			expect(list[0].map(m => m.name)).toStrictEqual(["Icon2", "Icon3", "Icon5"]);
			expect(list[0].map(m => m.importName)).toStrictEqual(["Icon1", "Icon3", "Icon4"]);
		});

		test("multiple with aliases and unusual spacing", () => {
			const modules = `Icon1 as  Icon2,Icon3 , Icon4  as Icon5 `;
			const list = rawModulesToLists(modules);
			expect(list[0]).toHaveLength(3);
			expect(list[1]).toHaveLength(0);
			expect(list[0].map(m => m.name)).toStrictEqual(["Icon2", "Icon3", "Icon5"]);
			expect(list[0].map(m => m.importName)).toStrictEqual(["Icon1", "Icon3", "Icon4"]);
		});

		test("single with leading comma", () => {
			const modules = ` ,Icon1 `;
			const list = rawModulesToLists(modules);
			expect(list[0]).toHaveLength(1);
			expect(list[1]).toHaveLength(0);
			expect(list[0].map(m => m.name)).toStrictEqual(["Icon1"]);
			expect(list[0].map(m => m.importName)).toStrictEqual(["Icon1"]);
		});

		test("multiple with commas and weird spacing", () => {
			const modules = ` Icon1 , Icon2,Icon3, Icon4 ,`;
			const list = rawModulesToLists(modules);
			expect(list[0]).toHaveLength(4);
			expect(list[1]).toHaveLength(0);
			expect(list[0].map(m => m.name)).toStrictEqual(["Icon1", "Icon2", "Icon3", "Icon4"]);
			expect(list[0].map(m => m.importName)).toStrictEqual(["Icon1", "Icon2", "Icon3", "Icon4"]);
		});

		test("multiple type imports", () => {
			const modules = ` type A , type B,type C, type D`;
			const list = rawModulesToLists(modules);
			expect(list[0]).toHaveLength(0);
			expect(list[1]).toHaveLength(4);
			expect(list[1].map(m => m.name)).toStrictEqual(["A", "B", "C", "D"]);
			expect(list[1].map(m => m.importName)).toStrictEqual(["A", "B", "C", "D"]);
		});
	});

	describe("Multiline imports", () => {
		test("single", () => {
			const modules = `
				Icon1
			`;
			const list = rawModulesToLists(modules);
			expect(list[0]).toHaveLength(1);
			expect(list[1]).toHaveLength(0);
			expect(list[0].map(m => m.name)).toStrictEqual(["Icon1"]);
			expect(list[0].map(m => m.importName)).toStrictEqual(["Icon1"]);
		});

		test("multiple", () => {
			const modules = `
				Icon1,
				Icon2,
				Icon3
			`;
			const list = rawModulesToLists(modules);
			expect(list[0]).toHaveLength(3);
			expect(list[1]).toHaveLength(0);
			expect(list[0].map(m => m.name)).toStrictEqual(["Icon1", "Icon2", "Icon3"]);
			expect(list[0].map(m => m.importName)).toStrictEqual(["Icon1", "Icon2", "Icon3"]);
		});

		test("single with alias", () => {
			const modules = `
				Icon1 as Icon2
			`;
			const list = rawModulesToLists(modules);
			expect(list[0]).toHaveLength(1);
			expect(list[1]).toHaveLength(0);
			expect(list[0].map(m => m.name)).toStrictEqual(["Icon2"]);
			expect(list[0].map(m => m.importName)).toStrictEqual(["Icon1"]);
		});

		test("multiple with aliases", () => {
			const modules = `
				Icon1  as Icon2,
				Icon3,
				Icon4 as Icon5
			`;
			const list = rawModulesToLists(modules);
			expect(list[0]).toHaveLength(3);
			expect(list[1]).toHaveLength(0);
			expect(list[0].map(m => m.name)).toStrictEqual(["Icon2", "Icon3", "Icon5"]);
			expect(list[0].map(m => m.importName)).toStrictEqual(["Icon1", "Icon3", "Icon4"]);
		});

		test("single with trailing comma", () => {
			const modules = `
				Icon1,
			`;
			const list = rawModulesToLists(modules);
			expect(list[0]).toHaveLength(1);
			expect(list[1]).toHaveLength(0);
			expect(list[0].map(m => m.name)).toStrictEqual(["Icon1"]);
			expect(list[0].map(m => m.importName)).toStrictEqual(["Icon1"]);
		});

		test("multiple with trailing comma", () => {
			const modules = `
				Icon1,
				Icon2,
				Icon3,
			`;
			const list = rawModulesToLists(modules);
			expect(list[0]).toHaveLength(3);
			expect(list[1]).toHaveLength(0);
			expect(list[0].map(m => m.name)).toStrictEqual(["Icon1", "Icon2", "Icon3"]);
			expect(list[0].map(m => m.importName)).toStrictEqual(["Icon1", "Icon2", "Icon3"]);
		});

		test("single with leading comma", () => {
			const modules = `
				,
				Icon1
			`;
			const list = rawModulesToLists(modules);
			expect(list[0]).toHaveLength(1);
			expect(list[1]).toHaveLength(0);
			expect(list[0].map(m => m.name)).toStrictEqual(["Icon1"]);
			expect(list[0].map(m => m.importName)).toStrictEqual(["Icon1"]);
		});

		test("multiple with commas and weird spacing", () => {
			const modules = `
				Icon3,
				,Icon1 ,
				Icon2 ,
				Icon4,
			`;
			const list = rawModulesToLists(modules);
			expect(list[0]).toHaveLength(4);
			expect(list[1]).toHaveLength(0);
			expect(list[0].map(m => m.name)).toStrictEqual(["Icon3", "Icon1", "Icon2", "Icon4"]);
			expect(list[0].map(m => m.importName)).toStrictEqual(["Icon3", "Icon1", "Icon2", "Icon4"]);
		});

		test("multiple intermangled types and imports with weird spacing and commas", () => {
			const modules = `
        Icon3,
        ,type A,
        type B ,
        Icon5 ,
			`;
			const list = rawModulesToLists(modules);
			expect(list[0]).toHaveLength(2);
			expect(list[1]).toHaveLength(2);
			expect(list[0].map(m => m.name)).toStrictEqual(["Icon3", "Icon5"]);
			expect(list[0].map(m => m.importName)).toStrictEqual(["Icon3", "Icon5"]);
			expect(list[1].map(m => m.name)).toStrictEqual(["A", "B"]);
			expect(list[1].map(m => m.importName)).toStrictEqual(["A", "B"]);
		});
	});
});

const modulesConversionRegex = /^export \{ default as (\S+) } from ["'][^/]+\/(\S+)\.[A-Za-z\d]+/gm;
const aliasesConversionRegex =
	/\/\/ (\S+) aliases\n[\S\s\n]+? as \S+ } from ["'].+\/(\S+)\.[A-Za-z\d]+/g;

describe("Icon component name conversion", async () => {
	const imports = await import("/node_modules/@lucide/svelte/dist/icons/index.js?raw");
	const aliasesImports = await import("/node_modules/@lucide/svelte/dist/aliases/aliases.js?raw");

	const modules = [...imports.default.matchAll(modulesConversionRegex)];
	test("Read modules should not be empty", () => {
		expect(modules.length).toBeGreaterThan(0);
	});
	const aliases = [...aliasesImports.default.matchAll(aliasesConversionRegex)];
	test("Read aliases should not be empty", () => {
		expect(aliases.length).toBeGreaterThan(0);
	});

	// Rename the condition in the renaming script if you change the name of that test(s)!
	test.for(modules)("Regular imports: $1 -> $2", ([_, component, dashedName], { expect }) => {
		expect(iconCompToDashed(component)).eq(dashedName);
	});

	// Rename the condition in the renaming script if you change the name of that test(s)!
	test.for(aliases)("Alias imports: $1 from $2", ([_, component, dashedName], { expect }) => {
		expect(renamedReplacements[dashedName] ?? dashedName).eq(iconCompToDashed(component));
	});

	test("'As' import", () => {
		const dashed = iconCompToDashed("Thing as Icon1");
		expect(dashed).not.toContain(" ");
		expect(dashed).toBe("thing");
	});

	test("Lucide* prefix", () => {
		const dashed = iconCompToDashed("LucideIcon1");
		expect(dashed).toBe("icon-1");
	});

	test("*Icon suffix", () => {
		const dashed = iconCompToDashed("Icon1Icon");
		expect(dashed).toBe("icon-1");
	});
});

describe("Framework matching", () => {
	test("non-lucide package", () => {
		const code = `import { Something } from "pack"`;
		const matches = [...code.matchAll(importsMatcher)];
		expect(matches).not.toBe(null);
		expect(matches).toHaveLength(0);
	});

	test("lucide packages", () => {
		const code = `import { Icon1 } from "lucide-preact";`;
		const matches = [...code.matchAll(importsMatcher)];
		expect(matches).not.toBe(null);
		expect(matches).toHaveLength(1);
		expect(matches[0]).toHaveLength(7);
		expect(matches[0][5]).toBe("preact");
	});

	test("scoped lucide packages", () => {
		const code = `import { Icon1 } from "@lucide/svelte"`;
		const matches = [...code.matchAll(importsMatcher)];
		expect(matches).not.toBe(null);
		expect(matches).toHaveLength(1);
		expect(matches[0]).toHaveLength(7);
		expect(matches[0][5]).toBe("svelte");
	});
});

describe("Framework import path (dynamic)", () => {
	const libraries = Object.keys(devDependencies).filter(dep => dep.includes("lucide"));
	const icons = ["TestTube"];
	describe.concurrent.for(icons)("$0 should resolve for all frameworks", icon => {
		test.for(libraries)("Resolving for $0", (library, { expect, skip }) => {
			skip(!supportedLibraries.has(library), `${library} is unsupported`);
			expect(
				existsSync(fileURLToPath(import.meta.resolve(`${library}/icons/${iconCompToDashed(icon)}`)))
			).toBe(true);
		});
	});
});

describe("End-to-end", () => {
	test.for([
		"src/.ignored/file.js",
		".ignored/file.js",
		"src/_ignored/file.js",
		"_ignored/file.js",
		"src/node_modules/file.js",
		"node_modules/file.js"
	])("unsupported path segment: $0", filePath => {
		const transformed = /** @type {import("vite").TransformResult} */ (
			plugin().transform("", filePath)
		);
		expect(transformed).toBeUndefined();
	});
	test("single import with single icon", () => {
		const code = `import { Icon1 } from "lucide-svelte";`;
		const transformed = /** @type {import("vite").TransformResult} */ (
			plugin().transform(code, "file.svelte")
		);
		expect(transformed).toBeDefined();
		expect(transformed.code).toBe(`import Icon1 from "lucide-svelte/icons/icon-1";`);
	});

	test("single new import with single icon", () => {
		const code = `import { Icon1  } from "@lucide/svelte";`;
		const transformed = /** @type {import("vite").TransformResult} */ (
			plugin().transform(code, "file.svelte")
		);
		expect(transformed).toBeDefined();
		expect(transformed.code).toBe(`import Icon1 from "@lucide/svelte/icons/icon-1";`);
	});

	test("single new unsupported import with single icon", () => {
		const code = `import { Icon1  } from "@lucide/lab";`;
		const transformed = /** @type {import("vite").TransformResult} */ (
			plugin().transform(code, "file.svelte")
		);
		expect(transformed).toBeDefined();
		expect(transformed.code).toBe(code);
	});

	test("single import with setLucideProps", () => {
		const code = `import { setLucideProps } from "@lucide/svelte";`;
		const transformed = /** @type {import("vite").TransformResult} */ (
			plugin().transform(code, "file.svelte")
		);
		expect(transformed).toBeDefined();
		expect(transformed.code).toBe(`import { setLucideProps } from "@lucide/svelte";`);
	});

	test("single import with multiple types, aliases and icons", () => {
		const code = `
		import { type One, Icon1, type Icon2 as  Thing, Icon3  as Icon4, Icon5, A as  B } from "lucide-svelte";
		`;
		const transformed = /** @type {import("vite").TransformResult} */ (
			plugin().transform(code, "file.svelte")
		);
		expect(transformed).toBeDefined();
		expect(transformed.code).eq(`
		import type { One, Icon2 as Thing } from "lucide-svelte";
		import Icon1 from "lucide-svelte/icons/icon-1";
		import Icon4 from "lucide-svelte/icons/icon-3";
		import Icon5 from "lucide-svelte/icons/icon-5";
		import B from "lucide-svelte/icons/a";
		`);
	});

	test("multiple imports with no valid ones", () => {
		const code = `
		import { Thing } from "another-package";
		import Named from "another-package";
		import { Thing2 } from "another-package";
		import * as All from "another-package";
		`;
		const transformed = /** @type {import("vite").TransformResult} */ (
			plugin().transform(code, "file.svelte")
		);
		expect(transformed).toBeDefined();
		expect(transformed.code).toBe(code);
	});

	test("multiple imports with one valid and others not", () => {
		const code = `
		import { Thing } from "another-package";
		import { Icon2 } from "lucide-svelte";
		import { Thing2 } from "another-package";
		import * as All from "another-package";
		`;
		const transformed = /** @type {import("vite").TransformResult} */ (
			plugin().transform(code, "file.svelte")
		);
		expect(transformed).toBeDefined();
		expect(transformed.code).toBe(`
		import { Thing } from "another-package";
		import Icon2 from "lucide-svelte/icons/icon-2";
		import { Thing2 } from "another-package";
		import * as All from "another-package";
		`);
	});

	test("multiple imports with some valid and some not, worst case", () => {
		const code = `
		import { Thing } from "another-package";
		import Named from "another-package";
		import { Icon2 } from "lucide-react"
		import { Thing2 } from "another-package";
		import { Icon7, setLucideProps } from "lucide-react"
		import type { Thing3 } from "lucide-react";
		import Icon4 from "lucide-svelte/icons/icon-4"
		import { type One, Icon1, Icon3 as Icon6, Icon5 } from "@lucide/svelte";
		import * as All from "another-package";
		`;
		const transformed = /** @type {import("vite").TransformResult} */ (
			plugin().transform(code, "file.svelte")
		);
		expect(transformed).toBeDefined();
		expect(transformed.code).toBe(`
		import { Thing } from "another-package";
		import Named from "another-package";
		import Icon2 from "lucide-react/icons/icon-2"
		import { Thing2 } from "another-package";
		import { setLucideProps } from "lucide-react"
		import Icon7 from "lucide-react/icons/icon-7"
		import type { Thing3 } from "lucide-react";
		import Icon4 from "lucide-svelte/icons/icon-4"
		import type { One } from "@lucide/svelte";
		import Icon1 from "@lucide/svelte/icons/icon-1";
		import Icon6 from "@lucide/svelte/icons/icon-3";
		import Icon5 from "@lucide/svelte/icons/icon-5";
		import * as All from "another-package";
		`);
	});
});
