import assert from "node:assert/strict";
import { renderCompletedEntry } from "../src/render";
import { moveCompletedTasks } from "../src/mover";
import {
	containsMarker,
	insertCompletedEntry,
	removeCompletedEntry,
	validateCompletedEvent,
	validateUncompletedEvent,
} from "../src/integration";
import { normalizeDayStartHour, toLogicalDate } from "../src/dates";
import { CompletedTaskNode } from "../src/types";

const HOME_WORK: CompletedTaskNode = {
	title: "完成昨天的高数作业",
	desc: "作业 1.3",
	completed: true,
	children: [
		{
			title: "完成第 1 题",
			completed: true,
			children: [
				{ title: "第 (1) 小题", completed: true, desc: "这题比较难" },
				{
					title: "第 (2) 小题",
					completed: true,
					children: [
						{ title: "第 i) 题", completed: true },
						{ title: "第 ii) 题", completed: true },
					],
				},
			],
		},
		{ title: "完成第 2 题", completed: true },
		{ title: "完成第 3 题", completed: true },
		{ title: "完成第 4 题", completed: true },
	],
};

// ── renderCompletedEntry ──────────────────────────────────────────────────────

// The exact numbering/indentation layout requested by the user.
assert.deepEqual(
	renderCompletedEntry(HOME_WORK, {
		style: { kind: "numbered", delimiter: ".", start: 1 },
		indentUnit: "\t",
		appendDate: false,
		today: "2026-12-21",
	}),
	[
		"1. 完成昨天的高数作业",
		"\t1. 介绍：作业 1.3",
		"\t2. 完成第 1 题",
		"\t\t1. 第 (1) 小题",
		"\t\t\t1. 介绍：这题比较难",
		"\t\t2. 第 (2) 小题",
		"\t\t\t1. 第 i) 题",
		"\t\t\t2. 第 ii) 题",
		"\t3. 完成第 2 题",
		"\t4. 完成第 3 题",
		"\t5. 完成第 4 题",
	],
	"numbered rendering must match the requested layout"
);

// Checkbox style keeps completion state; the introduction stays a plain item.
assert.deepEqual(
	renderCompletedEntry(
		{
			title: "root",
			desc: "d",
			completed: true,
			children: [
				{ title: "a", completed: true },
				{ title: "b", completed: false },
			],
		},
		{ style: { kind: "checkbox" }, indentUnit: "  ", appendDate: true, today: "2026-12-21" }
	),
	["- [x] root ✅ 2026-12-21", "  - 介绍：d", "  - [x] a ✅ 2026-12-21", "  - [ ] b"],
	"checkbox rendering"
);

// Bullet style ignores completion state and uses the list's bullet.
assert.deepEqual(
	renderCompletedEntry(
		{ title: "root", desc: "d", completed: true, children: [{ title: "a", completed: false }] },
		{ style: { kind: "bullet", marker: "*" }, indentUnit: "\t", appendDate: true, today: "2026-12-21" }
	),
	["* root", "\t* 介绍：d", "\t* a"],
	"bullet rendering never adds checkboxes or dates"
);

// ── insertCompletedEntry ──────────────────────────────────────────────────────

const NOTE = "## DoneList\n\n1. old A\n2. old B\n\n## TODO\n- [ ] x\n";
assert.equal(
	insertCompletedEntry(
		NOTE,
		{ title: "新任务", desc: "注", completed: true, children: [{ title: "子", completed: true }] },
		{
			doneHeading: "DoneList",
			listStyle: "numbered",
			appendDate: false,
			today: "2026-12-21",
			indentUnit: "\t",
			marker: "<!-- dida:abc -->",
		}
	).text,
	"## DoneList\n\n1. old A\n2. old B\n3. 【Dida】新任务 <!-- dida:abc -->\n\t1. 介绍：注\n\t2. 子\n\n## TODO\n- [ ] x\n",
	"insert continues top-level numbering, prefixes the root and appends the marker"
);

// The minimal edits must reproduce the full text.
{
	const result = insertCompletedEntry(
		NOTE,
		{ title: "T", completed: true },
		{ doneHeading: "DoneList", listStyle: "numbered", appendDate: false, today: "2026-12-21", indentUnit: "\t" }
	);
	let patched = NOTE;
	for (const edit of [...(result.edits ?? [])].sort((a, b) => b.start - a.start)) {
		patched = patched.slice(0, edit.start) + edit.text + patched.slice(edit.end);
	}
	assert.equal(patched, result.text, "minimal edits produce the same text");
}

// A missing Done section is created at the end of the note.
{
	const result = insertCompletedEntry("hello\n", { title: "T", completed: true }, {
		doneHeading: "DoneList",
		listStyle: "checkbox",
		appendDate: false,
		today: "2026-12-21",
		indentUnit: "\t",
	});
	assert.equal(result.text, "hello\n\n### DoneList\n\n- [x] 【Dida】T");
}

// ── removeCompletedEntry ──────────────────────────────────────────────────────

{
	const text = "## DoneList\n\n1. old\n2. 新任务 <!-- dida:abc -->\n\t1. 介绍：注\n\t2. 子\n3. tail\n";
	const result = removeCompletedEntry(text, "<!-- dida:abc -->");
	assert.equal(result.removed, true);
	assert.equal(result.text, "## DoneList\n\n1. old\n3. tail\n");
	assert.equal(removeCompletedEntry("no marker here\n", "<!-- dida:abc -->").removed, false);
}

assert.equal(containsMarker("x <!-- dida:abc --> y", "<!-- dida:abc -->"), true);

// ── insertion reuses the auto-mover's anchor ──────────────────────────────────

// The auto-mover itself must keep working (regression after the shared-anchor refactor).
{
	const text = "## TODO\n\n- [ ] a\n- [x] b\n\n## DoneList\n\n1. old\n";
	const result = moveCompletedTasks(text, {
		doneHeading: "DoneList",
		appendDate: false,
		listStyle: "auto",
		today: "2026-12-21",
	});
	assert.equal(result.movedCount, 1);
	assert.ok(result.text.includes("1. old\n2. b"), "completed task appended with the next number");
	assert.ok(!result.text.includes("- [x] b"), "source task removed");
}

// A nested anchor: the new entry inherits the anchor's indentation and number.
{
	const text = "## DoneList\n\n1. parent\n\t1. child\n\n## Next\n";
	const result = insertCompletedEntry(text, { title: "new", completed: true }, {
		doneHeading: "DoneList",
		listStyle: "auto",
		appendDate: false,
		today: "2026-12-21",
	});
	assert.ok(result.text.includes("\t2. 【Dida】new"), "inherits the anchor indent/number");
}

// An empty numbered placeholder is filled in place.
{
	const text = "## DoneList\n\n1. old\n2. \n\n## Next\n";
	const result = insertCompletedEntry(text, { title: "new", completed: true }, {
		doneHeading: "DoneList",
		listStyle: "auto",
		appendDate: false,
		today: "2026-12-21",
	});
	assert.ok(result.text.includes("2. 【Dida】new"), "fills the placeholder");
	assert.ok(!result.text.includes("2. \n"), "placeholder is replaced, not duplicated");
}

// ── validation & sanitising ───────────────────────────────────────────────────

{
	const event = validateCompletedEvent({
		version: 1,
		origin: "remote",
		didaId: "abc123",
		completionTimeKnown: false,
		completedTime: "2026-12-21T10:00:00+0800",
		task: {
			title: "<b>hi</b>\nnext",
			desc: "a\nb",
			completed: true,
			children: [{ title: "c", completed: false }],
		},
	});
	assert.ok(event);
	assert.equal(event.origin, "remote");
	assert.equal(event.completionTimeKnown, false);
	assert.equal(event.task.title, "&lt;b&gt;hi&lt;/b&gt; next");
	assert.equal(event.task.desc, "a b");
	assert.equal(event.task.children?.[0].completed, false);
}

assert.equal(validateCompletedEvent({ version: 2, didaId: "a", task: { title: "t" } }), null);
assert.equal(validateCompletedEvent({ version: 1, didaId: "", task: { title: "t" } }), null);
assert.equal(validateCompletedEvent({ version: 1, didaId: "bad id!", task: { title: "t" } }), null);
assert.equal(validateCompletedEvent({ version: 1, didaId: "ok", task: { title: "" } }), null);
assert.deepEqual(validateUncompletedEvent({ version: 1, didaId: "ok" }), { version: 1, didaId: "ok" });
assert.equal(validateUncompletedEvent({ version: 1 }), null);

// ── logical day ───────────────────────────────────────────────────────────────

assert.equal(toLogicalDate(new Date(2026, 11, 22, 1, 0, 0), 3), "2026-12-21");
assert.equal(toLogicalDate(new Date(2026, 11, 22, 3, 0, 0), 3), "2026-12-22");
assert.equal(toLogicalDate(new Date(2026, 11, 22, 23, 30, 0), 0), "2026-12-22");
assert.equal(toLogicalDate(new Date(2027, 0, 1, 2, 0, 0), 3), "2026-12-31");
assert.equal(normalizeDayStartHour("5"), 5);
assert.equal(normalizeDayStartHour("99"), 23);
assert.equal(normalizeDayStartHour("abc"), 3);

console.log("integration tests passed");
