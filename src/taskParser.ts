// Pure markdown parsing helpers — no Obsidian imports, fully unit-testable.

import { TaskBlock } from "./types";

/** Matches a checkbox task line: indent, state char, rest of the text. */
export const TASK_RE = /^(\s*)- \[([ xX])\] ?(.*)$/;

const HEADING_RE = /^#{1,6}\s+/;
/** A thematic break: a line of only -, * or _ (3 or more), optionally spaced. */
const THEMATIC_BREAK_RE = /^\s*([-*_])(\s*\1){2,}\s*$/;

export interface ParsedLine {
	raw: string;
	isTask: boolean;
	/** Number of leading whitespace characters. */
	indent: number;
	/** Whether a task line's checkbox is checked. False for non-task lines. */
	checked: boolean;
}

/** Splits text into lines and remembers the line ending so it can be restored. */
export function splitLines(text: string): { lines: string[]; eol: string } {
	const eol = text.includes("\r\n") ? "\r\n" : "\n";
	return { lines: text.split(/\r?\n/), eol };
}

function leadingWhitespace(line: string): number {
	const m = line.match(/^\s*/);
	return m ? m[0].length : 0;
}

export function isHeading(line: string): boolean {
	return HEADING_RE.test(line);
}

export function isThematicBreak(line: string): boolean {
	return THEMATIC_BREAK_RE.test(line);
}

/** Classifies every line as a task line or not. */
export function parseLines(lines: string[]): ParsedLine[] {
	return lines.map((raw) => {
		const m = raw.match(TASK_RE);
		if (m) {
			return {
				raw,
				isTask: true,
				indent: m[1].length,
				checked: m[2] === "x" || m[2] === "X",
			};
		}
		return { raw, isTask: false, indent: leadingWhitespace(raw), checked: false };
	});
}

/**
 * Returns the index of the last line belonging to the task block that starts
 * at `startIndex`: the task line plus every following deeper-indented line.
 * Internal blank lines are kept; trailing blank lines, headings and thematic
 * breaks end the block.
 */
export function blockEnd(lines: string[], startIndex: number): number {
	const baseIndent = leadingWhitespace(lines[startIndex]);
	let end = startIndex;
	for (let i = startIndex + 1; i < lines.length; i++) {
		const line = lines[i];
		if (line.trim() === "") continue;
		if (isHeading(line) || isThematicBreak(line)) break;
		if (leadingWhitespace(line) > baseIndent) {
			end = i;
		} else {
			break;
		}
	}
	return end;
}

/**
 * Finds the outermost task blocks across the whole document, in document
 * order. Nested sub-tasks are contained within their parent's block and are
 * not returned separately.
 */
export function topLevelBlocks(lines: string[], parsed: ParsedLine[]): TaskBlock[] {
	const blocks: TaskBlock[] = [];
	let i = 0;
	while (i < lines.length) {
		if (parsed[i].isTask) {
			const end = blockEnd(lines, i);
			blocks.push({ start: i, end });
			i = end + 1;
		} else {
			i++;
		}
	}
	return blocks;
}

/**
 * A block is "fully done" when its root checkbox is checked AND every task
 * line inside the block is checked too.
 */
export function isBlockFullyDone(parsed: ParsedLine[], block: TaskBlock): boolean {
	if (!parsed[block.start].isTask || !parsed[block.start].checked) return false;
	for (let i = block.start; i <= block.end; i++) {
		if (parsed[i].isTask && !parsed[i].checked) return false;
	}
	return true;
}

export interface DoneSection {
	/** Line index of the "### Done" heading. */
	headingIndex: number;
	/** First line index after the heading. */
	contentStart: number;
	/** Exclusive end: first line index no longer part of the section. */
	contentEnd: number;
}

/**
 * Locates the section whose heading text matches `headingName`
 * (case-insensitive). The section runs until the next heading, thematic
 * break, or end of file.
 */
export function findDoneSection(lines: string[], headingName: string): DoneSection | null {
	const target = headingName.trim().toLowerCase();
	for (let i = 0; i < lines.length; i++) {
		const m = lines[i].match(/^#{1,6}\s+(.*?)\s*$/);
		if (m && m[1].trim().toLowerCase() === target) {
			let end = lines.length;
			for (let j = i + 1; j < lines.length; j++) {
				if (isHeading(lines[j]) || isThematicBreak(lines[j])) {
					end = j;
					break;
				}
			}
			return { headingIndex: i, contentStart: i + 1, contentEnd: end };
		}
	}
	return null;
}

/**
 * Returns the line index after which new entries should be inserted into the
 * Done section: the last non-blank line of the section, or the heading itself
 * when the section is empty.
 */
export function doneInsertIndex(lines: string[], section: DoneSection): number {
	let idx = section.headingIndex;
	let lastListItem = -1;
	for (let i = section.contentStart; i < section.contentEnd; i++) {
		const line = lines[i];
		if (line.trim() === "") continue;
		idx = i;
		// Prefer the last actual list item (numbered, bullet or checkbox),
		// so trailing notes/callouts do not decide the insertion point.
		if (/^\s*(?:[-*+]|\d+[.)])(?:\s+|$)/.test(line)) lastListItem = i;
	}
	return lastListItem !== -1 ? lastListItem : idx;
}

/** Matches an unchecked task line and captures indent + text. */
const UNCHECKED_TASK_RE = /^(\s*)- \[ \] ?(.*)$/;
/** Matches a checked task line and captures indent + text. */
const CHECKED_TASK_RE = /^(\s*)- \[[xX]\] ?(.*)$/;

function taskKey(line: string, re: RegExp): string | null {
	const m = line.match(re);
	if (!m) return null;
	return m[1].length + ":" + m[2].trim();
}

/**
 * Returns true when the edit turned at least one `- [ ]` line into `- [x]`
 * without changing its indentation or text.
 */
export function hasNewlyCheckedTask(previous: string, current: string): boolean {
	if (previous === current) return false;
	const prevLines = previous.split(/\r?\n/);
	const currLines = current.split(/\r?\n/);

	if (prevLines.length === currLines.length) {
		let found = false;
		for (let i = 0; i < currLines.length; i++) {
			if (prevLines[i] === currLines[i]) continue;
			const before = prevLines[i].match(UNCHECKED_TASK_RE);
			const after = currLines[i].match(CHECKED_TASK_RE);
			if (!before || !after) return false;
			if (before[1].length !== after[1].length) return false;
			const beforeText = before[2].trim();
			const afterText = after[2].trim();
			// Allow other plugins to append a suffix (e.g. "✅ 2026-12-11").
			if (afterText !== beforeText && !afterText.startsWith(beforeText)) return false;
			found = true;
		}
		return found;
	}

	// Line count changed (paste/delete): fall back to a set comparison.
	const unchecked = new Set<string>();
	for (const line of prevLines) {
		const key = taskKey(line, UNCHECKED_TASK_RE);
		if (key !== null) unchecked.add(key);
	}
	for (const line of currLines) {
		const key = taskKey(line, CHECKED_TASK_RE);
		if (key !== null && unchecked.has(key)) return true;
	}
	return false;
}

export interface EmptyListItem {
	kind: "numbered" | "bullet" | "checkbox";
	/** Number of a numbered item (1-based). */
	number?: number;
	/** Delimiter of a numbered item: "." or ")". */
	delimiter?: string;
	/** Bullet character of a bullet/checkbox item. */
	marker?: string;
}

/**
 * Returns details when a line is a list item with no content, e.g. "2. ",
 * "- " or "- [ ] ". Such an item is a placeholder and can be filled directly
 * instead of appending a new line.
 */
export function parseEmptyListItem(line: string): EmptyListItem | null {
	const checkbox = line.match(/^(\s*)([-*+])\s+\[[ xX]\]\s*$/);
	if (checkbox) return { kind: "checkbox", marker: checkbox[2] };
	const numbered = line.match(/^(\s*)(\d+)([.)])\s*$/);
	if (numbered) {
		return { kind: "numbered", number: parseInt(numbered[2], 10), delimiter: numbered[3] };
	}
	const bullet = line.match(/^(\s*)([-*+])\s*$/);
	if (bullet) return { kind: "bullet", marker: bullet[2] };
	return null;
}

export interface PomodoroAnchor {
	/** Line index after which a checked task should be inserted. */
	afterIndex: number;
	/** Indent to use for the inserted task (one level under the pomodoro). */
	indent: string;
}

/** Matches a pomodoro log line such as "第 1 个番茄：复习行列式". */
const POMODORO_RE = /^\s*(?:[-*+]|\d+[.)])\s+(?:\*\*)?第\s*\d+\s*个番茄/;

/**
 * Returns the insertion anchor for the current pomodoro: the last
 * "第 N 个番茄" list item, as long as it is still the latest entry in its
 * sibling group. Tasks checked afterwards are nested one level under it,
 * which is how a pomodoro collects its own Done items.
 */
export function findPomodoroAnchor(lines: string[], section: DoneSection): PomodoroAnchor | null {
	let pomodoro = -1;
	for (let i = section.contentStart; i < section.contentEnd; i++) {
		if (POMODORO_RE.test(lines[i])) pomodoro = i;
	}
	if (pomodoro === -1) return null;

	const baseIndent = lines[pomodoro].match(/^\s*/)?.[0] ?? "";
	let childIndent = baseIndent + "\t";
	let lastDescendant = -1;

	for (let i = pomodoro + 1; i < section.contentEnd; i++) {
		const line = lines[i];
		if (line.trim() === "") continue;
		if (!/^\s*(?:[-*+]|\d+[.)])(?:\s+|$)/.test(line)) continue;
		const indent = line.match(/^\s*/)?.[0] ?? "";
		if (indent.length <= baseIndent.length) return null;
		if (lastDescendant === -1) childIndent = indent;
		lastDescendant = i;
	}

	return {
		afterIndex: lastDescendant !== -1 ? lastDescendant : pomodoro,
		indent: childIndent,
	};
}
