// External-integration helpers — pure, no Obsidian imports, unit-testable.
//
// These build on the same parsing helpers the auto-mover uses, so entries
// inserted from an event look exactly like moved tasks.

import { renderCompletedEntry } from "./render";
import { resolveDoneAnchor, resolveListStyle } from "./mover";
import { blockEnd, findDoneSection, splitLines } from "./taskParser";
import {
	CompletedTaskNode,
	DidaTaskCompletedEvent,
	DidaTaskUncompletedEvent,
	ListStyle,
	TextEdit,
} from "./types";

const MAX_TITLE_LENGTH = 500;
const MAX_DESC_LENGTH = 1000;
const MAX_DEPTH = 8;
const MAX_NODES = 1000;

/** Event names published by DidaSync. */
export const DIDASYNC_TASK_COMPLETED_EVENT = "dida-sync:task-completed";
export const DIDASYNC_TASK_UNCOMPLETED_EVENT = "dida-sync:task-uncompleted";

/** Marks an entry mirrored from DidaSync, so it is recognisable in the Done list. */
export const DIDASYNC_ENTRY_PREFIX = "【Dida】";

/** The hidden marker that identifies a written entry by its DidaSync id. */
export function markerFor(didaId: string): string {
	return `<!-- dida:${didaId} -->`;
}

export function containsMarker(text: string, marker: string): boolean {
	return text.includes(marker);
}

/** Applies offset-based edits to the original text. */
function applyEdits(text: string, edits: TextEdit[]): string {
	const sorted = [...edits].sort((a, b) => b.start - a.start);
	let out = text;
	for (const edit of sorted) {
		out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
	}
	return out;
}

function lineStartsOf(lines: string[], eolLength: number): number[] {
	const starts: number[] = [0];
	for (let i = 0; i < lines.length; i++) {
		starts.push(starts[i] + lines[i].length + eolLength);
	}
	return starts;
}

// ── Sanitising ────────────────────────────────────────────────────────────────

/**
 * Normalises a text field into a single, safe line: control characters and
 * newlines are removed, the result is trimmed and capped, and angle brackets
 * are escaped so the line can never be rendered as raw HTML.
 */
export function sanitizeText(value: unknown, maxLength: number): string {
	if (typeof value !== "string") return "";
	return value
		.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
		.replace(/[\r\n]+/g, " ")
		.replace(/\s+/g, " ")
		.trim()
		.slice(0, maxLength)
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;");
}

function sanitizeNode(raw: unknown, depth: number, budget: { count: number }): CompletedTaskNode | null {
	if (!raw || typeof raw !== "object" || depth > MAX_DEPTH || budget.count <= 0) return null;
	const source = raw as Record<string, unknown>;
	const title = sanitizeText(source.title, MAX_TITLE_LENGTH);
	if (!title) return null;
	budget.count--;

	const node: CompletedTaskNode = { title, completed: source.completed === true };
	const desc = sanitizeText(source.desc, MAX_DESC_LENGTH);
	if (desc) node.desc = desc;

	if (Array.isArray(source.children)) {
		const children: CompletedTaskNode[] = [];
		for (const child of source.children) {
			const normalized = sanitizeNode(child, depth + 1, budget);
			if (normalized) children.push(normalized);
		}
		if (children.length > 0) node.children = children;
	}
	return node;
}

/** Validates and sanitises a "task completed" payload. Returns null when unusable. */
export function validateCompletedEvent(payload: unknown): DidaTaskCompletedEvent | null {
	if (!payload || typeof payload !== "object") return null;
	const source = payload as Record<string, unknown>;
	if (source.version !== 1) return null;

	const didaId = typeof source.didaId === "string" ? source.didaId.trim() : "";
	if (!didaId || !/^[A-Za-z0-9._-]+$/.test(didaId)) return null;

	const task = sanitizeNode(source.task, 0, { count: MAX_NODES });
	if (!task) return null;

	const completedTime =
		typeof source.completedTime === "string" && !Number.isNaN(new Date(source.completedTime).getTime())
			? source.completedTime
			: undefined;

	return {
		version: 1,
		origin: source.origin === "remote" ? "remote" : "local",
		didaId,
		completedTime,
		completionTimeKnown: source.completionTimeKnown !== false,
		task,
	};
}

/** Validates and sanitises a "task un-completed" payload. Returns null when unusable. */
export function validateUncompletedEvent(payload: unknown): DidaTaskUncompletedEvent | null {
	if (!payload || typeof payload !== "object") return null;
	const source = payload as Record<string, unknown>;
	if (source.version !== 1) return null;
	const didaId = typeof source.didaId === "string" ? source.didaId.trim() : "";
	if (!didaId || !/^[A-Za-z0-9._-]+$/.test(didaId)) return null;
	return { version: 1, didaId };
}

// ── Insertion ─────────────────────────────────────────────────────────────────

export interface InsertCompletedOptions {
	doneHeading: string;
	listStyle: ListStyle;
	appendDate: boolean;
	/** Logical day (YYYY-MM-DD) used for the "✅" suffix. */
	today: string;
	/** Indentation unit; detected from the note when omitted. */
	indentUnit?: string;
	/** Hidden marker appended to the root line (de-duplication / removal). */
	marker?: string;
}

export interface InsertCompletedResult {
	text: string;
	inserted: boolean;
	/** Minimal edits producing `text`; absent when the Done heading had to be created. */
	edits?: TextEdit[];
}

/** Picks an indentation unit from the note (tab when present, else 4/2 spaces). */
export function detectIndentUnit(lines: string[]): string {
	for (const line of lines) {
		if (/^\t+\S/.test(line)) return "\t";
	}
	for (const line of lines) {
		const m = line.match(/^( +)\S/);
		if (m) {
			const width = m[1].length;
			if (width % 4 === 0) return "    ";
			if (width % 2 === 0) return "  ";
			return " ".repeat(Math.min(width, 4));
		}
	}
	return "    ";
}

/**
 * Inserts a completed task (with its introduction and children) into the Done
 * section. Returns the new text plus the minimal edits that produce it.
 *
 * Placement reuses the auto-mover's anchor (the last list item, including its
 * indentation and empty placeholder), so an entry lands exactly where a moved
 * task would.
 */
export function insertCompletedEntry(
	text: string,
	node: CompletedTaskNode,
	opts: InsertCompletedOptions
): InsertCompletedResult {
	const { lines, eol } = splitLines(text);
	const indentUnit = opts.indentUnit || detectIndentUnit(lines);
	const section = findDoneSection(lines, opts.doneHeading);

	if (!section) {
		const style = resolveListStyle(opts.listStyle, "");
		const entryLines = renderCompletedEntry(node, {
			style,
			indentUnit,
			appendDate: opts.appendDate,
			today: opts.today,
			titlePrefix: DIDASYNC_ENTRY_PREFIX,
		});
		if (opts.marker) entryLines[0] = `${entryLines[0]} ${opts.marker}`;
		const blocks = ["### " + opts.doneHeading.trim(), "", ...entryLines];
		const suffix = (text.endsWith(eol) ? "" : eol) + eol + blocks.join(eol);
		return {
			text: text + suffix,
			inserted: true,
			edits: [{ start: text.length, end: text.length, text: suffix }],
		};
	}

	const anchor = resolveDoneAnchor(lines, section, opts.listStyle);
	// Render relative to the root (level 0), then shift everything by the
	// anchor's indentation so the whole entry sits at the anchor's level.
	const entryLines = renderCompletedEntry(node, {
		style: anchor.style,
		indentUnit,
		appendDate: opts.appendDate,
		today: opts.today,
		titlePrefix: DIDASYNC_ENTRY_PREFIX,
	}).map((line) => (line.trim() === "" ? line : anchor.targetIndent + line));
	if (opts.marker) entryLines[0] = `${entryLines[0]} ${opts.marker}`;

	const starts = lineStartsOf(lines, eol.length);
	const clamp = (n: number) => Math.min(n, text.length);
	const anchorLine = lines[anchor.insertAfter];
	const lineEnd = clamp(starts[anchor.insertAfter] + anchorLine.length);
	const edits: TextEdit[] = anchor.emptyItem
		? [{ start: starts[anchor.insertAfter], end: lineEnd, text: entryLines.join(eol) }]
		: [{ start: lineEnd, end: lineEnd, text: eol + entryLines.join(eol) }];

	return { text: applyEdits(text, edits), inserted: true, edits };
}

// ── Removal ───────────────────────────────────────────────────────────────────

export interface RemoveCompletedResult {
	text: string;
	removed: boolean;
	edits?: TextEdit[];
}

/** Removes every block whose root line carries the given marker. */
export function removeCompletedEntry(text: string, marker: string): RemoveCompletedResult {
	const { lines, eol } = splitLines(text);
	const removeIndices = new Set<number>();
	for (let i = 0; i < lines.length; i++) {
		if (!lines[i].includes(marker)) continue;
		const end = blockEnd(lines, i);
		for (let j = i; j <= end; j++) removeIndices.add(j);
	}
	if (removeIndices.size === 0) return { text, removed: false };

	const sorted = [...removeIndices].sort((a, b) => a - b);
	const runs: [number, number][] = [];
	let start = sorted[0];
	let previous = sorted[0];
	for (let k = 1; k < sorted.length; k++) {
		const index = sorted[k];
		if (index === previous + 1) {
			previous = index;
			continue;
		}
		runs.push([start, previous]);
		start = index;
		previous = index;
	}
	runs.push([start, previous]);

	const starts = lineStartsOf(lines, eol.length);
	const clamp = (n: number) => Math.min(n, text.length);
	const edits: TextEdit[] = runs.map(([from, to]) => ({
		start: starts[from],
		end: clamp(starts[to + 1]),
		text: "",
	}));

	return { text: applyEdits(text, edits), removed: true, edits };
}
