import { Editor, MarkdownFileInfo, MarkdownView, Notice, Plugin, TFile, moment } from "obsidian";
import { DEFAULT_SETTINGS, DidaTaskCompletedEvent, DidaTaskUncompletedEvent, DoneMoverSettings, MoveOptions, MoveResult, TextEdit } from "./src/types";
import { DoneMoverSettingTab } from "./src/settings";
import { moveCompletedTasks, moveSelectedTasks } from "./src/mover";
import { hasNewlyCheckedTask } from "./src/taskParser";
import { isPathAllowed } from "./src/exclusions";
import { Lang, Strings, getStrings } from "./src/i18n";
import { containsMarker, insertCompletedEntry, markerFor, removeCompletedEntry, validateCompletedEvent, validateUncompletedEvent } from "./src/integration";
import { DIDASYNC_TASK_COMPLETED_EVENT, DIDASYNC_TASK_UNCOMPLETED_EVENT } from "./src/integration";
import { normalizeDayStartHour, toLogicalDate } from "./src/dates";
import { findMarkdownView, getActiveMarkdownFile, getOrCreateDailyNote, previewDailyNotePath } from "./src/target";
import { confirmInsert } from "./src/confirmModal";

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

/**
 * Maps a character offset of the original text to its offset after the given
 * edits, so the cursor can be kept on the same piece of content.
 */
function mapOffset(offset: number, edits: TextEdit[]): number {
	let delta = 0;
	for (const edit of edits) {
		const removedLength = edit.end - edit.start;
		const insertedLength = edit.text.length;
		if (edit.start === edit.end) {
			if (offset >= edit.end) delta += insertedLength;
		} else if (offset >= edit.end) {
			delta += insertedLength - removedLength;
		} else if (offset > edit.start) {
			delta += edit.start - offset;
		}
	}
	return Math.max(0, offset + delta);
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

		// DidaSync integration: copy completed tasks into the Done section.
		this.registerEvent(
			(this.app.workspace as any).on(DIDASYNC_TASK_COMPLETED_EVENT, (payload: unknown) => {
				void this.handleCompletedBroadcast(payload);
			})
		);
		this.registerEvent(
			(this.app.workspace as any).on(DIDASYNC_TASK_UNCOMPLETED_EVENT, (payload: unknown) => {
				void this.handleUncompletedBroadcast(payload);
			})
		);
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
		this.settings.dayStartHour = normalizeDayStartHour(this.settings.dayStartHour);
		if (
			!this.settings.didaIndex ||
			typeof this.settings.didaIndex !== "object" ||
			Array.isArray(this.settings.didaIndex)
		) {
			this.settings.didaIndex = {};
		}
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
			this.applyEditorChanges(editor, result.edits);
			return;
		}
		const cursor = editor.getCursor();
		editor.setValue(result.text);
		const line = Math.min(cursor.line, editor.lastLine());
		const ch = Math.min(cursor.ch, editor.getLine(line).length);
		editor.setCursor({ line, ch });
	}

	/**
	 * Applies minimal edits to an editor while keeping the viewport put: the
	 * transaction can otherwise scroll to the edited line (e.g. the DoneList),
	 * which is jarring when the change happens away from the cursor.
	 */
	private applyEditorChanges(editor: Editor, edits: TextEdit[]): void {
		if (!this.settings.keepViewport) {
			editor.transaction({
				changes: edits.map((edit) => ({
					from: editor.offsetToPos(edit.start),
					to: editor.offsetToPos(edit.end),
					text: edit.text,
				})),
			});
			return;
		}
		const scroll = editor.getScrollInfo();
		const selections = editor.listSelections().map((selection) => ({
			from: editor.posToOffset(selection.anchor),
			to: editor.posToOffset(selection.head),
		}));
		editor.transaction({
			changes: edits.map((edit) => ({
				from: editor.offsetToPos(edit.start),
				to: editor.offsetToPos(edit.end),
				text: edit.text,
			})),
		});
		const ranges = selections.map((selection) => ({
			anchor: editor.offsetToPos(mapOffset(selection.from, edits)),
			head: editor.offsetToPos(mapOffset(selection.to, edits)),
		}));
		if (ranges.length > 0) editor.setSelections(ranges);
		// Setting a selection that is far from the viewport (or applying the
		// change itself) can scroll the editor to it. Restore the scroll now,
		// and once more after the editor has settled, so neither the cursor
		// nor the viewport moves.
		const restore = () => editor.scrollTo(scroll.left, scroll.top);
		restore();
		window.requestAnimationFrame(restore);
	}

	// ── DidaSync integration ──────────────────────────────────────────────────

	/** Handles a "task completed" broadcast from DidaSync. */
	private async handleCompletedBroadcast(payload: unknown): Promise<void> {
		if (!this.settings.didaIntegration) return;
		const event = validateCompletedEvent(payload);
		if (!event) return;
		try {
			await this.writeCompletedEntry(event);
		} catch (error) {
			console.warn("[todo-done-mover] failed to write a completed task", error);
		}
	}

	/** Handles a "task un-completed" broadcast from DidaSync (removes the entry). */
	private async handleUncompletedBroadcast(payload: unknown): Promise<void> {
		if (!this.settings.didaIntegration) return;
		const event = validateUncompletedEvent(payload);
		if (!event) return;
		const path = this.settings.didaIndex[event.didaId];
		if (!path) return;
		try {
			const file = this.app.vault.getAbstractFileByPath(path);
			if (file instanceof TFile) {
				const marker = markerFor(event.didaId);
				const removed = await this.applyFileChange(file, (text) => {
					const result = removeCompletedEntry(text, marker);
					return result.removed
						? { text: result.text, edits: result.edits, changed: true as const }
						: { text, changed: false as const };
				});
				if (removed) new Notice(this.strings.noticeRemoved(this.settings.doneHeading));
			}
		} catch (error) {
			console.warn("[todo-done-mover] failed to remove a task", error);
		} finally {
			delete this.settings.didaIndex[event.didaId];
			await this.saveSettings();
		}
	}

	/** Resolves the target note and inserts a completed task entry. */
	private async writeCompletedEntry(event: DidaTaskCompletedEvent): Promise<void> {
		const dayStart = normalizeDayStartHour(this.settings.dayStartHour);
		const logicalToday = toLogicalDate(new Date(), dayStart);
		const completedDate = event.completedTime
			? toLogicalDate(new Date(event.completedTime), dayStart)
			: logicalToday;

		// A locally completed task is written to the note you are looking at.
		let target: TFile | null = event.origin === "local" ? getActiveMarkdownFile(this.app) : null;

		if (!target) {
			if (!event.completionTimeKnown) {
				// Remote completion without a timestamp: ask before writing.
				const preview = previewDailyNotePath(this.app, logicalToday) ?? logicalToday;
				const confirmed = await confirmInsert(this.app, this.strings, event.task.title, preview);
				if (!confirmed) return;
				target = await getOrCreateDailyNote(this.app, logicalToday);
			} else {
				target = await getOrCreateDailyNote(this.app, completedDate);
			}
		}
		if (!target) {
			new Notice(this.strings.noticeTargetMissing);
			return;
		}

		const marker = markerFor(event.didaId);
		const options = {
			doneHeading: this.settings.doneHeading,
			listStyle: this.settings.listStyle,
			appendDate: this.settings.appendCompletionDate,
			today: completedDate,
			marker,
		};

		const inserted = await this.applyFileChange(target, (text) => {
			if (containsMarker(text, marker)) return { text, changed: false as const };
			const result = insertCompletedEntry(text, event.task, options);
			return result.inserted
				? { text: result.text, edits: result.edits, changed: true as const }
				: { text, changed: false as const };
		});
		if (!inserted) return;

		this.settings.didaIndex[event.didaId] = target.path;
		await this.saveSettings();
		new Notice(this.strings.noticeInserted(this.settings.doneHeading));
	}

	/**
	 * Applies a text transform to a note. An open editor is patched with minimal
	 * edits (so the view stays put); otherwise the file is changed through the
	 * vault, which does not touch any editor.
	 */
	private async applyFileChange(
		file: TFile,
		transform: (text: string) => { text: string; edits?: TextEdit[]; changed: boolean }
	): Promise<boolean> {
		const view = findMarkdownView(this.app, file);
		const canUseEditor = view && view.editor && (typeof view.getMode !== "function" || view.getMode() !== "preview");
		if (canUseEditor && view) {
			const outcome = transform(view.editor.getValue());
			if (!outcome.changed) return false;
			this.moving = true;
			try {
				if (outcome.edits && outcome.edits.length > 0) {
					this.applyEditorChanges(view.editor, outcome.edits);
				} else {
					view.editor.setValue(outcome.text);
				}
			} finally {
				this.moving = false;
			}
			this.remember(file.path, view.editor.getValue());
			return true;
		}

		let changed = false;
		if (typeof this.app.vault.process === "function") {
			await this.app.vault.process(file, (text) => {
				const outcome = transform(text);
				if (!outcome.changed) return text;
				changed = true;
				return outcome.text;
			});
			return changed;
		}
		const text = await this.app.vault.read(file);
		const outcome = transform(text);
		if (outcome.changed) {
			await this.app.vault.modify(file, outcome.text);
			changed = true;
		}
		return changed;
	}
}
