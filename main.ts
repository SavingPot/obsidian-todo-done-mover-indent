import { Editor, MarkdownFileInfo, MarkdownView, Notice, Plugin, moment } from "obsidian";
import { DEFAULT_SETTINGS, DoneMoverSettings, MoveOptions, MoveResult } from "./src/types";
import { DoneMoverSettingTab } from "./src/settings";
import { moveCompletedTasks, moveSelectedTasks } from "./src/mover";
import { hasNewlyCheckedTask } from "./src/taskParser";
import { isPathAllowed } from "./src/exclusions";
import { Lang, Strings, getStrings } from "./src/i18n";

/** How many note snapshots are kept for change detection. */
const SNAPSHOT_LIMIT = 20;

/**
 * Detects the UI language from Obsidian's locale (via the bundled moment
 * instance, which Obsidian sets from the app language). Falls back to English.
 */
function detectLang(): Lang {
	const locale = (moment.locale() || "en").toLowerCase();
	if (locale.startsWith("zh")) return "zh";
	return locale.startsWith("de") ? "de" : "en";
}

/** Returns today's local date as YYYY-MM-DD. */
function formatToday(): string {
	const d = new Date();
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default class DoneMoverPlugin extends Plugin {
	settings!: DoneMoverSettings;
	/** Localized UI strings, resolved once at load time. */
	strings: Strings = getStrings(detectLang());
	/** Last seen content per file, used to detect checkbox checks. */
	private snapshots = new Map<string, string>();
	/** Pending immediate move (deferred by one tick). */
	private autoTimer: number | null = null;
	/** Guards against reacting to our own edits. */
	private moving = false;

	async onload() {
		await this.loadSettings();
		this.addSettingTab(new DoneMoverSettingTab(this.app, this));

		this.addCommand({
			id: "move-completed-tasks",
			name: this.strings.cmdMoveCompleted,
			editorCallback: (editor) => this.runMoveCompleted(editor),
		});

		this.addCommand({
			id: "move-selected-tasks",
			name: this.strings.cmdMoveSelection,
			editorCallback: (editor) => this.runMoveSelection(editor),
		});

		this.registerEvent(
			this.app.workspace.on("editor-menu", (menu, editor) => {
				menu.addItem((item) =>
					item
						.setTitle(this.strings.cmdMoveCompleted)
						.setIcon("check-check")
						.onClick(() => this.runMoveCompleted(editor))
				);
				if (editor.getSelection().length > 0) {
					menu.addItem((item) =>
						item
							.setTitle(this.strings.cmdMoveSelection)
							.setIcon("arrow-down-to-line")
							.onClick(() => this.runMoveSelection(editor))
					);
				}
			})
		);

		this.registerEvent(
			this.app.workspace.on("editor-change", (editor, info) => {
				this.handleEditorChange(editor, info);
			})
		);

		this.app.workspace.onLayoutReady(() => this.seedSnapshot());
		this.registerEvent(this.app.workspace.on("active-leaf-change", () => this.seedSnapshot()));
		this.registerEvent(this.app.workspace.on("file-open", () => this.seedSnapshot()));
	}

	onunload() {
		if (this.autoTimer !== null) window.clearTimeout(this.autoTimer);
	}

	async loadSettings() {
		const loaded = ((await this.loadData()) ?? {}) as Record<string, unknown>;
		this.settings = Object.assign({}, DEFAULT_SETTINGS, loaded);
		if (!Array.isArray(this.settings.paths)) this.settings.paths = [];
		// Migration from the pre-1.0.7 "excludedPaths" field.
		if (Array.isArray(loaded.excludedPaths) && !Array.isArray(loaded.paths)) {
			this.settings.paths = loaded.excludedPaths as string[];
			this.settings.pathMode = "blacklist";
		}
		delete (this.settings as unknown as Record<string, unknown>).excludedPaths;
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	private moveOptions(): MoveOptions {
		return {
			doneHeading: this.settings.doneHeading,
			appendDate: this.settings.appendCompletionDate,
			listStyle: this.settings.listStyle,
			today: formatToday(),
		};
	}

	private runMoveCompleted(editor: Editor) {
		const result = moveCompletedTasks(editor.getValue(), this.moveOptions());
		this.applyResult(editor, result);
		new Notice(
			result.movedCount > 0
				? this.strings.noticeMoved(result.movedCount, this.settings.doneHeading)
				: this.strings.noticeNoCompleted
		);
	}

	private runMoveSelection(editor: Editor) {
		const startLine = editor.getCursor("from").line;
		const endLine = editor.getCursor("to").line;
		const result = moveSelectedTasks(editor.getValue(), {
			...this.moveOptions(),
			selection: { startLine, endLine },
		});
		this.applyResult(editor, result);
		new Notice(
			result.movedCount > 0
				? this.strings.noticeMoved(result.movedCount, this.settings.doneHeading)
				: this.strings.noticeNoSelection
		);
	}

	/** Remembers the latest content of a file, keeping the map small. */
	private remember(path: string, content: string) {
		if (!path) return;
		if (this.snapshots.has(path)) this.snapshots.delete(path);
		this.snapshots.set(path, content);
		while (this.snapshots.size > SNAPSHOT_LIMIT) {
			const oldest = this.snapshots.keys().next().value;
			if (oldest === undefined) break;
			this.snapshots.delete(oldest);
		}
	}

	/** Records the current content of the active editor as a baseline. */
	private seedSnapshot() {
		const view = this.app.workspace.getActiveViewOfType(MarkdownView);
		const path = view?.file?.path;
		if (view && path) this.remember(path, view.editor.getValue());
	}

	/**
	 * Auto mode reacts only when an edit turns `- [ ]` into `- [x]`.
	 * Everything else (typing, pasting, moving lines) is ignored.
	 */
	private handleEditorChange(editor: Editor, info: MarkdownView | MarkdownFileInfo) {
		const path = info.file?.path ?? "";
		const current = editor.getValue();

		// Our own move rewrites the document; do not treat it as a check.
		if (this.moving) {
			this.remember(path, current);
			return;
		}

		const previous = this.snapshots.get(path);
		this.remember(path, current);

		if (previous === undefined || previous === current) return;
		if (!this.settings.autoMode) return;
		if (!isPathAllowed(path, this.settings.paths, this.settings.pathMode)) return;
		if (!hasNewlyCheckedTask(previous, current)) return;

		this.runAutoMoveSoon(editor, path);
	}

	/** Runs the move on the next tick, after the editor update has settled. */
	private runAutoMoveSoon(editor: Editor, path: string) {
		if (this.autoTimer !== null) window.clearTimeout(this.autoTimer);
		this.autoTimer = window.setTimeout(() => {
			this.autoTimer = null;
			this.runAutoMove(editor, path);
		}, 0);
	}

	private runAutoMove(editor: Editor, path: string) {
		const text = editor.getValue();
		const result = moveCompletedTasks(text, this.moveOptions());
		if (result.movedCount === 0) return;
		this.moving = true;
		try {
			this.applyResult(editor, result);
			this.remember(path, editor.getValue());
		} finally {
			this.moving = false;
		}
		new Notice(this.strings.noticeAutoMoved(result.movedCount));
	}

	/**
	 * Writes the new text back. When the mover reports minimal edits they are
	 * applied as a transaction, so the editor keeps its cursor and scroll
	 * position instead of being reset by a full-document replace.
	 */
	private applyResult(editor: Editor, result: MoveResult) {
		if (result.movedCount === 0) return;
		if (result.edits && result.edits.length > 0) {
			editor.transaction({
				changes: result.edits.map((edit) => ({
					from: editor.offsetToPos(edit.start),
					to: editor.offsetToPos(edit.end),
					text: edit.text,
				})),
			});
			return;
		}
		const cursor = editor.getCursor();
		editor.setValue(result.text);
		const line = Math.min(cursor.line, editor.lastLine());
		const ch = Math.min(cursor.ch, editor.getLine(line).length);
		editor.setCursor({ line, ch });
	}
}
