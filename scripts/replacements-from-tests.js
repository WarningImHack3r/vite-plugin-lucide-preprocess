import { EOL } from "node:os";
import tests from "../out.json" with { type: "json" };

/**
 * Matches "AssertionError: expected 'thing-a' to equal 'thing-b'"
 */
const LABEL_REGEX = /'(\S+)'.*?'(\S+)'/;

/** @type {typeof tests.testResults[number]["assertionResults"][number]} */
const nonAliasFails = [];
const knownRegularFails = new Set(["clock-10", "clock-11", "clock-12"]);

const failingMap = tests.testResults
	.flatMap(({ assertionResults }) =>
		assertionResults
			.flatMap(result => {
				const { status, title, failureMessages } = result;
				const isAliasFail = title.startsWith("Alias imports:");
				const isRegularImportFail = title.startsWith("Regular imports:");
				if (status !== "failed" || !failureMessages.length) return;
				if (!isAliasFail) nonAliasFails.push(result);
				if (!isAliasFail && !isRegularImportFail) return;
				for (const failureMessage of failureMessages) {
					const assertionError = failureMessage.split(EOL)[0];
					if (!assertionError) continue;
					const assert = LABEL_REGEX.exec(assertionError);
					if (!assert) continue;
					const [_, wrongModule, correctModule] = assert;
					return { wrongModule, correctModule }; // assuming we can't have 2+ different AssertionError's on the same test
				}
			})
			.filter(entry => entry !== undefined)
	)
	.toSorted((a, b) => a.wrongModule.localeCompare(b.wrongModule))
	.reduce((acc, { wrongModule, correctModule }) => {
		acc[wrongModule] = correctModule;
		return acc;
	}, /** @type {Record<string, string>} */ ({}));

if (nonAliasFails.length) {
	const { regular, others } = Object.groupBy(nonAliasFails, ({ title }) =>
		title.startsWith("Regular imports: ") ? "regular" : "others"
	);
	if (others.length) {
		throw new Error(
			`The ${others.length} following tests, unrelated to aliases, failed:${EOL}${others.map(f => JSON.stringify(f, null, 4)).join(EOL)}`
		);
	}
	const unknownRegulars = regular.filter(
		({ title }) => !knownRegularFails.has(title.split(" ").at(-1) ?? title)
	);
	if (unknownRegulars.length) {
		console.warn(
			`The following ${unknownRegulars.length} regular imports test(s) unexpectedly failed:${EOL}${unknownRegulars.map(({ title }) => `  - ${title}`).join(EOL)}${EOL}` +
				"They have been added to the replacement map, but should probably be addressed in another way."
		);
	}
}

if (!Object.keys(failingMap).length) {
	throw new Error(
		"No replacement found to construct the map despite failing tests: likely a breaking change from Lucide?"
	);
}

console.log(JSON.stringify(failingMap, null, 4));
