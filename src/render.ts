// Renders a completed task tree into DoneList lines — pure, no Obsidian imports.

import { CompletedTaskNode, ResolvedStyle } from "./types";

/** Prefix used for the introduction line of a task. */
export const DESC_PREFIX = "介绍：";

export interface RenderEntryOptions {
	style: ResolvedStyle;
	/** Indentation unit for one nesting level (e.g. "\t" or "    "). */
	indentUnit: string;
	/** When on, "✅ <today>" is appended to completed checkbox lines. */
	appendDate: boolean;
	/** Logical day (YYYY-MM-DD) used for the "✅" suffix. */
	today: string;
	/** Prefix added to the root task title only (e.g. "【Dida】"). */
	titlePrefix?: string;
}

function bulletFor(style: ResolvedStyle): string {
	return style.kind === "bullet" ? style.marker : "-";
}

/**
 * Renders the root node and its descendants as a flat list of DoneList lines.
 *
 * Order inside every node: the introduction line first (if any), then menu
 * items, then child tasks. Each level restarts its own numbering; the root
 * continues the numbering of the DoneList (style.start).
 */
export function renderCompletedEntry(
	node: CompletedTaskNode,
	opts: RenderEntryOptions
): string[] {
	const lines: string[] = [];
	const indentUnit = opts.indentUnit || "    ";

	const taskLine = (n: CompletedTaskNode, level: number, number: number): string => {
		const indent = indentUnit.repeat(level);
		const title = level === 0 && opts.titlePrefix ? opts.titlePrefix + n.title : n.title;
		let line: string;
		switch (opts.style.kind) {
			case "numbered":
				line = `${indent}${number}${opts.style.delimiter} ${title}`;
				break;
			case "bullet":
				line = `${indent}${opts.style.marker} ${title}`;
				break;
			default:
				line = `${indent}- [${n.completed ? "x" : " "}] ${title}`;
		}
		// Match the existing mover: dates only ever touch checkbox lines.
		if (opts.appendDate && opts.style.kind === "checkbox" && n.completed) {
			line += ` ✅ ${opts.today}`;
		}
		return line;
	};

	const descLine = (n: CompletedTaskNode, level: number, number: number): string => {
		const indent = indentUnit.repeat(level);
		const text = `${DESC_PREFIX}${n.desc}`;
		switch (opts.style.kind) {
			case "numbered":
				return `${indent}${number}${opts.style.delimiter} ${text}`;
			case "bullet":
				return `${indent}${opts.style.marker} ${text}`;
			default:
				// A plain list item: an introduction is not a task.
				return `${indent}${bulletFor(opts.style)} ${text}`;
		}
	};

	const renderChildren = (n: CompletedTaskNode, level: number) => {
		let counter = 1;
		if (n.desc && n.desc.trim()) {
			lines.push(descLine(n, level, counter));
			counter++;
		}
		for (const child of n.children ?? []) {
			lines.push(taskLine(child, level, counter));
			renderChildren(child, level + 1);
			counter++;
		}
	};

	lines.push(taskLine(node, 0, opts.style.kind === "numbered" ? opts.style.start : 0));
	renderChildren(node, 1);
	return lines;
}
