// Target-note resolution — Obsidian-dependent, kept apart from the pure logic.
//
// The daily note is resolved through the same core plugin the "Open today's
// daily note" button uses, so folder, format and template stay consistent.

import { App, MarkdownView, TFile, moment } from "obsidian";

interface DailyNotesInstance {
	getDailyNoteSettings?: () => { folder?: string; format?: string; template?: string };
	getAllDailyNotes?: () => Record<string, TFile>;
	getDailyNote?: (date: unknown, allNotes: unknown) => TFile | null;
	createDailyNote?: (date: unknown) => Promise<TFile>;
}

/** Returns the enabled core "Daily Notes" plugin instance, or null. */
function getDailyNotesInstance(app: App): DailyNotesInstance | null {
	const internal = (app as unknown as { internalPlugins?: any }).internalPlugins;
	if (!internal) return null;
	const wrapper = internal.getPluginById?.("daily-notes") ?? internal.plugins?.["daily-notes"];
	if (!wrapper || wrapper.enabled === false) return null;
	return (wrapper.instance as DailyNotesInstance) ?? null;
}

/** Returns the "Periodic Notes" community plugin instance, or null. */
function getPeriodicNotesPlugin(app: App): any {
	return (app as unknown as { plugins?: any }).plugins?.getPlugin?.("periodic-notes") ?? null;
}

/** The markdown file currently open, if any. */
export function getActiveMarkdownFile(app: App): TFile | null {
	const file = app.workspace.getActiveFile();
	return file && file.extension === "md" ? file : null;
}

/** A markdown view showing `file`, if it is open somewhere. */
export function findMarkdownView(app: App, file: TFile): MarkdownView | null {
	for (const leaf of app.workspace.getLeavesOfType("markdown")) {
		const view = leaf.view as MarkdownView;
		if (view?.file?.path === file.path) return view;
	}
	return null;
}

/** The vault's indentation unit, taken from the editor config. */
export function getIndentUnit(app: App): string {
	const config = app.vault as unknown as { getConfig?: (key: string) => unknown };
	const useTab = config.getConfig?.("useTab");
	if (useTab) return "\t";
	const size = Number(config.getConfig?.("tabSize")) || 4;
	return " ".repeat(Math.max(1, Math.min(size, 8)));
}

/** Computes the expected daily-note path without creating anything. */
export function previewDailyNotePath(app: App, dateStr: string): string | null {
	const instance = getDailyNotesInstance(app);
	if (instance?.getDailyNoteSettings) {
		try {
			const cfg = instance.getDailyNoteSettings();
			const folder = (cfg.folder ?? "").replace(/^\/+|\/+$/g, "");
			const format = cfg.format || "YYYY-MM-DD";
			const name = moment(dateStr, "YYYY-MM-DD").format(format);
			return (folder ? folder + "/" : "") + name + ".md";
		} catch (_error) {
			/* fall through */
		}
	}
	return null;
}

/**
 * Returns the daily note for `dateStr` (YYYY-MM-DD), creating it if needed.
 * Creation goes through the core Daily Notes plugin first, then Periodic
 * Notes, then an existing file at the computed path.
 */
export async function getOrCreateDailyNote(app: App, dateStr: string): Promise<TFile | null> {
	const target = moment(dateStr, "YYYY-MM-DD");

	const instance = getDailyNotesInstance(app);
	if (instance) {
		try {
			const existing = instance.getDailyNote?.(target, instance.getAllDailyNotes?.());
			if (existing instanceof TFile) return existing;
		} catch (_error) {
			/* fall through */
		}
		try {
			const created = await instance.createDailyNote?.(target);
			if (created instanceof TFile) return created;
		} catch (_error) {
			/* fall through */
		}
	}

	const periodic = getPeriodicNotesPlugin(app);
	if (periodic) {
		try {
			const existing = periodic.getPeriodicNote?.("daily", target);
			if (existing instanceof TFile) return existing;
		} catch (_error) {
			/* fall through */
		}
		try {
			const created = await periodic.createPeriodicNote?.("daily", target);
			if (created instanceof TFile) return created;
		} catch (_error) {
			/* fall through */
		}
	}

	const path = previewDailyNotePath(app, dateStr);
	if (path) {
		const file = app.vault.getAbstractFileByPath(path);
		if (file instanceof TFile) return file;
	}
	return null;
}
