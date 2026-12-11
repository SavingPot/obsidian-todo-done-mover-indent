// Pure path-matching helpers. No Obsidian imports here so this stays unit-testable.

export type PathMode = "blacklist" | "whitelist";

/**
 * Normalizes a vault path for comparison: backslashes become slashes,
 * surrounding whitespace and leading/trailing slashes are removed, and the
 * result is lower-cased because matching is case-insensitive.
 */
function normalizePath(path: string): string {
	return path
		.trim()
		.replace(/\\/g, "/")
		.replace(/^\/+|\/+$/g, "")
		.toLowerCase();
}

/**
 * Returns true when filePath equals one of the entries or lies underneath one.
 * An entry therefore covers the file itself and, for folders, all subfolders.
 */
export function matchesPath(filePath: string, paths: string[]): boolean {
	const file = normalizePath(filePath);
	if (file.length === 0) return false;
	return paths.some((entry) => {
		const path = normalizePath(entry);
		if (path.length === 0) return false;
		return file === path || file.startsWith(path + "/");
	});
}

/**
 * Returns true when auto mode may run for filePath.
 * - blacklist: allowed unless the path is listed
 * - whitelist: allowed only when the path is listed (an empty list means
 *   nothing is allowed)
 */
export function isPathAllowed(filePath: string, paths: string[], mode: PathMode): boolean {
	const matched = matchesPath(filePath, paths);
	return mode === "whitelist" ? matched : !matched;
}
