import renamedReplacementsModules from "./renamedModules.js";
import MagicString from "magic-string";
import { sep } from "node:path";

export const supportedLibraries = new Set([
	"@lucide/astro",
	"@lucide/solid",
	"@lucide/svelte",
	"lucide-react",
	"lucide-solid",
	"lucide-svelte"
]);
const ignoredSegments = [/node_modules/, /^[._]\S*/];
const TYPE_PREFIX = "type ";

/** @typedef {{ name: string; importName: string }} Module */

/**
 * Converts a raw string of imported icons to a list of module names,
 * and a list of TypeScript types
 * @param rawModules {string} The raw string of imported icons
 * @return {[Module[], Module[]]} A list containing a list of imported icons,
 * and a list of TypeScript types
 */
export function rawModulesToLists(rawModules) {
	const raw = rawModules
		.split(",")
		.map(m => m.trim())
		.filter(m => !!m);
	return [
		raw
			.filter(m => !m.startsWith(TYPE_PREFIX))
			.map(m => {
				const [original, newName] = m.split(" as ");
				return { name: (newName ?? original).trim(), importName: original.trim() };
			}),
		raw
			.filter(m => m.startsWith(TYPE_PREFIX))
			.map(m => {
				const [original, newName] = m.slice(TYPE_PREFIX.length).split(" as ");
				return { name: (newName ?? original).trim(), importName: original.trim() };
			})
	];
}

const CAPS_OR_DIGIT_REGEX = /[A-Z\d]/g;
const DIGIT_X_DIGIT_REGEX = /(\d+)x-(\d+)/;
const CLOCK_NN_REGEX = /(clock)-(\d)-(\d)/;
const LUCIDE_PREFIX_REGEX = /^lucide-/;
const ICON_SUFFIX_REGEX = /-icon$/;

/**
 * Converts a PascalCase icon component name to a dashed string
 * (e.g. `IconComp` to `icon-comp`)
 * @param component {string} The PascalCase icon component name
 * @return {string} The dashed icon component name, or the renamed one if it exists
 */
export function iconCompToDashed(component) {
	const computedDashed = component
		.split(" ")[0] // take only the first part if there's an alias
		// transform "IconComp" to "icon-comp"
		.replace(CAPS_OR_DIGIT_REGEX, (match, offset) => (offset > 0 ? "-" : "") + match.toLowerCase())
		// fix for NxN icons
		.replace(DIGIT_X_DIGIT_REGEX, (_, a, b) => `${a}x${b}`)
		// exception for ClockNN
		.replace(CLOCK_NN_REGEX, (_, name, a, b) => `${name}-${a}${b}`)
		// remove the Lucide prefix
		.replace(LUCIDE_PREFIX_REGEX, "")
		// remove the "Icon" suffix
		.replace(ICON_SUFFIX_REGEX, "");
	return renamedReplacementsModules[computedDashed] ?? computedDashed;
}

export const importsMatcher =
	/^(\s*)import\s+\{([^}]*)}\s+from\s+(["'])(lucide-|@lucide\/)([a-z\d-]+)["'](.*)$/gm;

/**
 * The Vite plugin that preprocesses imports to optimize Lucide icons
 * @param options {Options} The plugin options
 * @return {import("vite").Plugin}
 */
export function plugin() {
	return {
		name: "vite-plugin-lucide-preprocess",
		enforce: "pre",
		transform: (code, path) => {
			if (path.split(sep).some(s => ignoredSegments.some(i => i.test(s)))) return;
			const s = new MagicString(code);
			s.replace(
				importsMatcher,
				/**
				 * @param match The whole matched string
				 * @param initialSpacing {string} The spacing before the matched import statement
				 * @param modulesStr {string} The imported icons as a raw string
				 * @param quote {string} The quote used in the import statement (either ' or ")
				 * @param importStyle {string} The method the icons are imported with (either "@lucide/" or "lucide-")
				 * @param framework {string} The framework the icons are imported for
				 * @param lineEnding {string} The end of the line of the matched import statement (often a semicolon)
				 * @return The optimized import statement(s)
				 */
				(match, initialSpacing, modulesStr, quote, importStyle, framework, lineEnding) => {
					if (!supportedLibraries.has(`${importStyle}${framework}`)) return match;
					const [modules, types] = rawModulesToLists(modulesStr);
					const [preserved, icons] = modules
						.filter(({ importName }) => importName[0])
						.reduce(
							(acc, module) => {
								if (module.importName[0] === module.importName[0].toLowerCase())
									acc[0].push(module); // starts with lowercase = not an icon
								else acc[1].push(module); // doesn't start with lowercase = icon
								return acc;
							},
							[/** @type {typeof modules} */ ([]), /** @type {typeof modules} */ ([])]
						);
					const preservedStr = preserved
						.map(({ name, importName }) =>
							name === importName ? name : `${importName} as ${name}`
						)
						.join(", ");
					const preservedImports = `${initialSpacing}import { ${preservedStr} } from ${quote}${importStyle}${framework}${quote}${lineEnding.trimEnd()}`;
					const moduleImports = icons
						.map(
							m =>
								`${initialSpacing}import ${m.name} from ${quote}${importStyle}${framework}/icons/${iconCompToDashed(m.importName)}${quote}${lineEnding.trimEnd()}`
						)
						.join(initialSpacing.includes("\n") ? "" : "\n");
					const typesStr = types
						.map(({ name, importName }) =>
							name === importName ? name : `${importName} as ${name}`
						)
						.join(", ");
					const typesImport = `${initialSpacing}import type { ${typesStr} } from ${quote}${importStyle}${framework}${quote}${lineEnding.trimEnd()}`;
					return [
						preserved.length ? preservedImports : undefined,
						types.length ? typesImport : undefined,
						icons.length ? moduleImports : undefined
					]
						.filter(Boolean)
						.join(initialSpacing.includes("\n") ? "" : "\n");
				}
			);
			return {
				code: s.toString(),
				map: s.generateMap({ hires: "boundary", source: path })
			};
		}
	};
}
