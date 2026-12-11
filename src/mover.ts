// Pure task-moving logic — no Obsidian imports, fully unit-testable.

import { ListStyle, MoveOptions, MoveResult, TaskBlock, TextEdit } from "./types";
import {
	TASK_RE,
	blockEnd,
	doneInsertIndex,
	findDoneSection,
	findPomodoroAnchor,
	isBlockFullyDone,
	parseEmptyListItem,
	parseLines,
	splitLines,
	topLevelBlocks,
} from "./taskParser";

/** Detects an already-present "✅ YYYY-MM-DD" completion date. */
const DATE_RE = /✅\s*\d{4}-\d{2}-\d{2}/;

/** Appends "✅ today" to checked checkbox lines that do not yet have a date. */
function appendDateToBlock(blockLines: string[], today: string): string[] {
	return blockLines.map((line) => {
		const m = line.match(TASK_RE);
		if (!m) return line;
		const checked = m[2] === "x" || m[2] === "X";
		if (!checked || DATE_RE.test(line)) return line;
		return line.replace(/\s*$/, "") + " ✅ " + today;
	});
}

/** Removes the first line's leading whitespace from every line of the block. */
function dedent(blockLines: string[]): string[] {
	const first = blockLines[0] ?? "";
	const rootIndent = (first.match(/^\s*/)?.[0] ?? "").length;
	if (rootIndent === 0) return blockLines.slice();
	return blockLines.map((line) => {
		let removed = 0;
		let k = 0;
		while (k < line.length && removed < rootIndent && /\s/.test(line[k])) {
			k++;
			removed++;
		}
		return line.slice(k);
	});
}

/** True when a block starts inside the Done section (and so must not be moved). */
function inDoneSection(
	block: TaskBlock,
	section: { headingIndex: number; contentEnd: number } | null
): boolean {
	return (
		section !== null &&
		block.start >= section.headingIndex &&
		block.start < section.contentEnd
	);
}

/** Resolved marker used to write the moved task line. */
type ResolvedStyle =
	| { kind: "numbered"; delimiter: string; start: number }
	| { kind: "bullet"; marker: string }
	| { kind: "checkbox" };

/**
 * Works out the marker to use. In "auto" mode it copies the last list item:
 * numbered lists continue their number, bullet lists keep their bullet, and
 * checkbox lists keep a checked checkbox.
 */
export function resolveListStyle(mode: ListStyle, lastLine: string): ResolvedStyle {
	const numbered = lastLine.match(/^\s*(\d+)([.)])(?:\s+|$)/);
	const checkbox = lastLine.match(/^\s*[-*+]\s+\[[ xX]\](?:\s+|$)/);
	const bullet = lastLine.match(/^\s*([-*+])(?:\s+|$)/);

	switch (mode) {
		case "numbered":
			return {
				kind: "numbered",
				delimiter: numbered?.[2] ?? ".",
				start: numbered ? parseInt(numbered[1], 10) + 1 : 1,
			};
		case "checkbox":
			return { kind: "checkbox" };
		case "dash":
			return { kind: "bullet", marker: "-" };
		case "star":
			return { kind: "bullet", marker: "*" };
		case "plus":
			return { kind: "bullet", marker: "+" };
		default:
			if (numbered) {
				return {
					kind: "numbered",
					delimiter: numbered[2],
					start: parseInt(numbered[1], 10) + 1,
				};
			}
			if (checkbox) return { kind: "checkbox" };
			if (bullet) return { kind: "bullet", marker: bullet[1] };
			return { kind: "bullet", marker: "-" };
	}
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

/** Rewrites a task line as a plain DoneList entry using the resolved style. */
function formatRootLine(line: string, indent: string, style: ResolvedStyle, number: number): string {
	const m = line.match(TASK_RE);
	if (!m) return indent + line.trim();
	const text = m[3].trim();
	switch (style.kind) {
		case "numbered":
			return `${indent}${number}${style.delimiter} ${text}`;
		case "checkbox":
			return `${indent}- [x] ${text}`;
		default:
			return `${indent}${style.marker} ${text}`;
	}
}

/** Prefixes every non-blank line of a prepared block with the target indent. */
function applyIndent(blockLines: string[], indent: string, style: ResolvedStyle, firstNumber: number): string[] {
	return blockLines.map((line, index) => {
		if (line.trim() === "") return line;
		if (index === 0) {
			return formatRootLine(line, indent + (line.match(/^\s*/)?.[0] ?? ""), style, firstNumber);
		}
		return indent + line;
	});
}

/**
 * Moves the given blocks into the Done section. Pure: takes document text,
 * returns new text. Blocks already inside the Done section must be filtered
 * out by the caller.
 */
function performMove(text: string, blocksToMove: TaskBlock[], opts: MoveOptions): MoveResult {
	if (blocksToMove.length === 0) return { text, movedCount: 0 };

	const { lines, eol } = splitLines(text);
	const blocks = [...blocksToMove].sort((a, b) => a.start - b.start);

	const movedSet = new Set<number>();
	for (const b of blocks) {
		for (let i = b.start; i <= b.end; i++) movedSet.add(i);
	}

	const prepared = blocks.map((b) => {
		let blockLines = dedent(lines.slice(b.start, b.end + 1));
		if (opts.appendDate) blockLines = appendDateToBlock(blockLines, opts.today);
		return blockLines;
	});

	const section = findDoneSection(lines, opts.doneHeading);
	const result: string[] = [];
	const edits: TextEdit[] = [];

	const buildMoved = (targetIndent: string, style: ResolvedStyle): string[] => {
		let next = style.kind === "numbered" ? style.start : 0;
		const out: string[] = [];
		for (const blockLines of prepared) {
			out.push(...applyIndent(blockLines, targetIndent, style, next));
			if (style.kind === "numbered") next += 1;
		}
		return out;
	};

	if (section) {
		const insertAfter = doneInsertIndex(lines, section);
		const anchorLine = lines[insertAfter];
		const targetIndent = anchorLine.match(/^\s*/)?.[0] ?? "";
		const emptyItem = parseEmptyListItem(anchorLine);
		const pomodoro = findPomodoroAnchor(lines, section);
		// Tasks checked while a pomodoro entry is current are nested under it,
		// so each pomodoro collects its own Done items.
		const style: ResolvedStyle = pomodoro ? { kind: "checkbox" } : resolveListStyle(opts.listStyle, anchorLine);
		// An empty placeholder item (e.g. "2. ") is filled in place instead of
		// pushing the list one line further.
		if (
			!pomodoro &&
			emptyItem?.kind === "numbered" &&
			style.kind === "numbered" &&
			emptyItem.number !== undefined
		) {
			style.start = emptyItem.number;
		}
		const movedLines = buildMoved(pomodoro ? pomodoro.indent : targetIndent, style);
		for (let i = 0; i < lines.length; i++) {
			if (!movedSet.has(i)) result.push(lines[i]);
			if (i === insertAfter && !emptyItem && !pomodoro) result.push(...movedLines);
		}

		// Minimal edits (original coordinates) so hosting editors do not have
		// to replace the whole document: delete each moved block, then insert
		// the formatted lines right after the anchor line.
		const lineStarts: number[] = [0];
		for (let i = 0; i < lines.length; i++) {
			lineStarts.push(lineStarts[i] + lines[i].length + eol.length);
		}
		const clamp = (n: number) => Math.min(n, text.length);
		for (const b of blocks) {
			edits.push({ start: lineStarts[b.start], end: clamp(lineStarts[b.end + 1]), text: "" });
		}
		const anchorIndex = pomodoro ? pomodoro.afterIndex : insertAfter;
		const lineEnd = clamp(lineStarts[anchorIndex] + lines[anchorIndex].length);
		if (pomodoro) {
			edits.push({ start: lineEnd, end: lineEnd, text: eol + movedLines.join(eol) });
		} else if (emptyItem) {
			edits.push({ start: lineStarts[insertAfter], end: lineEnd, text: movedLines.join(eol) });
		} else {
			edits.push({ start: lineEnd, end: lineEnd, text: eol + movedLines.join(eol) });
		}
		edits.sort((a, b) => a.start - b.start);
	} else {
		for (let i = 0; i < lines.length; i++) {
			if (!movedSet.has(i)) result.push(lines[i]);
		}
		if (result.length > 0 && result[result.length - 1].trim() !== "") {
			result.push("");
		}
		result.push("### " + opts.doneHeading.trim());
		result.push("");
		result.push(...buildMoved("", resolveListStyle(opts.listStyle, "")));
	}

	return {
		text: section ? applyEdits(text, edits) : result.join(eol),
		movedCount: blocks.length,
		edits: section ? edits : undefined,
	};
}

/** Moves every fully completed top-level task into the Done section. */
export function moveCompletedTasks(text: string, opts: MoveOptions): MoveResult {
	const { lines } = splitLines(text);
	const parsed = parseLines(lines);
	const section = findDoneSection(lines, opts.doneHeading);
	const blocks = topLevelBlocks(lines, parsed).filter(
		(b) => !inDoneSection(b, section) && isBlockFullyDone(parsed, b)
	);
	return performMove(text, blocks, opts);
}

export interface SelectionRange {
	startLine: number;
	endLine: number;
}

/**
 * Moves the top-level task blocks touched by the selection into the Done
 * section, regardless of their checkbox state.
 */
export function moveSelectedTasks(
	text: string,
	opts: MoveOptions & { selection: SelectionRange }
): MoveResult {
	const { lines } = splitLines(text);
	const parsed = parseLines(lines);
	const section = findDoneSection(lines, opts.doneHeading);
	const { startLine, endLine } = opts.selection;
	const blocks = topLevelBlocks(lines, parsed).filter(
		(b) => !inDoneSection(b, section) && b.start <= endLine && b.end >= startLine
	);
	return performMove(text, blocks, opts);
}

// Re-exported so callers can build blocks without reaching into taskParser.
export { blockEnd };
