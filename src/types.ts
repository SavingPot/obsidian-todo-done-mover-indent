// Shared types and defaults. No Obsidian imports here so this stays unit-testable.

/**
 * How a moved task is written into the Done section.
 * "auto" copies the marker of the last list item (and continues its numbering).
 */
export type ListStyle = "auto" | "numbered" | "dash" | "star" | "plus" | "checkbox";

/** How the path list is interpreted. */
export type PathMode = "blacklist" | "whitelist";

/** Resolved marker used to write moved/inserted task lines. */
export type ResolvedStyle =
	| { kind: "numbered"; delimiter: string; start: number }
	| { kind: "bullet"; marker: string }
	| { kind: "checkbox" };

/** A completed task tree coming from an external source (e.g. DidaSync). */
export interface CompletedTaskNode {
	title: string;
	/** Introduction; rendered as its own child line ("介绍：…"). */
	desc?: string;
	completed: boolean;
	children?: CompletedTaskNode[];
}

/** Event published by DidaSync when a task is completed. */
export interface DidaTaskCompletedEvent {
	version: 1;
	origin: "local" | "remote";
	/** Stable id used for de-duplication and later removal. */
	didaId: string;
	/** ISO completion time (present for local, and for remote when the API returned it). */
	completedTime?: string;
	/** For remote events: whether the completion time is authoritative. */
	completionTimeKnown: boolean;
	task: CompletedTaskNode;
}

/** Event published by DidaSync when a task is un-completed. */
export interface DidaTaskUncompletedEvent {
	version: 1;
	didaId: string;
}

export interface DoneMoverSettings {
	/** When on, fully completed tasks are moved automatically shortly after being checked. */
	autoMode: boolean;
	/** Name of the target heading the tasks are moved under (e.g. "Done"). */
	doneHeading: string;
	/** When on, a "✅ YYYY-MM-DD" completion date is appended to moved checked lines. */
	appendCompletionDate: boolean;
	/** Marker style used for moved tasks. "auto" matches the last list item. */
	listStyle: ListStyle;
	/** Whether the path list below is a blacklist or a whitelist. */
	pathMode: PathMode;
	/** Vault paths (folders or files) used by the blacklist/whitelist. */
	paths: string[];
	/** When on, completed tasks broadcast by DidaSync are copied into the Done section. */
	didaIntegration: boolean;
	/** Hour (0–23) at which a new day starts. 3 means times before 03:00 count as yesterday. */
	dayStartHour: number;
	/** When on, moving tasks to/from the Done section keeps the cursor and scroll position. */
	keepViewport: boolean;
	/** didaId → vault path of the note the entry was written to (for later removal). */
	didaIndex: Record<string, string>;
}

export const DEFAULT_SETTINGS: DoneMoverSettings = {
	autoMode: false,
	doneHeading: "DoneList",
	appendCompletionDate: false,
	listStyle: "auto",
	pathMode: "blacklist",
	paths: [],
	didaIntegration: true,
	dayStartHour: 3,
	keepViewport: true,
	didaIndex: {},
};

/** Options consumed by the pure mover functions. */
export interface MoveOptions {
	doneHeading: string;
	appendDate: boolean;
	/** Marker style for the moved task line. */
	listStyle: ListStyle;
	/** Today's date as YYYY-MM-DD. Passed in so the logic stays deterministic/testable. */
	today: string;
}

/** A single text replacement expressed in character offsets of the old text. */
export interface TextEdit {
	/** Character offset (inclusive) where the replacement starts. */
	start: number;
	/** Character offset (exclusive) where the replacement ends. */
	end: number;
	/** Replacement text. */
	text: string;
}

export interface MoveResult {
	/** The full document text after the move (unchanged if nothing moved). */
	text: string;
	/** Number of top-level task blocks that were moved. */
	movedCount: number;
	/**
	 * Minimal edits that produce `text`. Hosting editors can apply these
	 * instead of replacing the whole document, which keeps cursor and scroll
	 * position stable. Absent when the Done heading had to be created.
	 */
	edits?: TextEdit[];
}

/** A contiguous run of lines: a task line plus all of its indented sub-lines. */
export interface TaskBlock {
	/** Line index of the task line itself. */
	start: number;
	/** Line index of the last line belonging to the block (inclusive). */
	end: number;
}
