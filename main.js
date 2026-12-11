var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// main.ts
var main_exports = {};
__export(main_exports, {
  default: () => DoneMoverPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian4 = require("obsidian");

// src/types.ts
var DEFAULT_SETTINGS = {
  autoMode: false,
  doneHeading: "DoneList",
  appendCompletionDate: false,
  listStyle: "auto",
  pathMode: "blacklist",
  paths: [],
  didaIntegration: true,
  dayStartHour: 3,
  keepViewport: true,
  didaIndex: {}
};

// src/settings.ts
var import_obsidian = require("obsidian");

// src/dates.ts
function normalizeDayStartHour(value) {
  const n = typeof value === "number" ? value : Number.parseInt(String(value != null ? value : ""), 10);
  if (!Number.isFinite(n)) return 3;
  return Math.max(0, Math.min(23, Math.trunc(n)));
}
function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function toLogicalDate(date, dayStartHour) {
  const hour = normalizeDayStartHour(dayStartHour);
  const shifted = new Date(date.getTime());
  if (shifted.getHours() < hour) shifted.setDate(shifted.getDate() - 1);
  return formatDate(shifted);
}

// src/settings.ts
var DoneMoverSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    const s = this.plugin.strings;
    containerEl.empty();
    new import_obsidian.Setting(containerEl).setName(s.settingAutoModeName).setDesc(s.settingAutoModeDesc).addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.autoMode).onChange(async (value) => {
        this.plugin.settings.autoMode = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName(s.settingHeadingName).setDesc(s.settingHeadingDesc).addText(
      (text) => text.setPlaceholder("Done").setValue(this.plugin.settings.doneHeading).onChange(async (value) => {
        this.plugin.settings.doneHeading = value.trim() || "Done";
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName(s.settingDateName).setDesc(s.settingDateDesc).addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.appendCompletionDate).onChange(async (value) => {
        this.plugin.settings.appendCompletionDate = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName(s.settingStyleName).setDesc(s.settingStyleDesc).addDropdown(
      (dropdown) => dropdown.addOption("auto", s.styleAuto).addOption("numbered", s.styleNumbered).addOption("dash", s.styleDash).addOption("star", s.styleStar).addOption("plus", s.stylePlus).addOption("checkbox", s.styleCheckbox).setValue(this.plugin.settings.listStyle).onChange(async (value) => {
        this.plugin.settings.listStyle = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName(s.settingPathModeName).setDesc(s.settingPathModeDesc).addDropdown(
      (dropdown) => dropdown.addOption("blacklist", s.pathModeBlacklist).addOption("whitelist", s.pathModeWhitelist).setValue(this.plugin.settings.pathMode).onChange(async (value) => {
        this.plugin.settings.pathMode = value;
        await this.plugin.saveSettings();
        this.display();
      })
    );
    new import_obsidian.Setting(containerEl).setName(s.settingPathsName).setDesc(s.settingPathsDesc).addTextArea((text) => {
      text.setPlaceholder(
        this.plugin.settings.pathMode === "whitelist" ? "01日记\nInbox" : "Templates\nArchiv/2025\nDaily/Scratch.md"
      ).setValue(this.plugin.settings.paths.join("\n")).onChange(async (value) => {
        this.plugin.settings.paths = value.split("\n").map((line) => line.trim()).filter((line) => line.length > 0);
        await this.plugin.saveSettings();
      });
      text.inputEl.rows = 6;
    });
    new import_obsidian.Setting(containerEl).setName(s.settingIntegrationName).setDesc(s.settingIntegrationDesc).addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.didaIntegration).onChange(async (value) => {
        this.plugin.settings.didaIntegration = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName(s.settingDayStartName).setDesc(s.settingDayStartDesc).addText(
      (text) => text.setPlaceholder("3").setValue(String(this.plugin.settings.dayStartHour)).onChange(async (value) => {
        this.plugin.settings.dayStartHour = normalizeDayStartHour(value);
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName(s.settingKeepViewportName).setDesc(s.settingKeepViewportDesc).addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.keepViewport).onChange(async (value) => {
        this.plugin.settings.keepViewport = value;
        await this.plugin.saveSettings();
      })
    );
  }
};

// src/taskParser.ts
var TASK_RE = /^(\s*)- \[([ xX])\] ?(.*)$/;
var HEADING_RE = /^#{1,6}\s+/;
var THEMATIC_BREAK_RE = /^\s*([-*_])(\s*\1){2,}\s*$/;
function splitLines(text) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  return { lines: text.split(/\r?\n/), eol };
}
function leadingWhitespace(line) {
  const m = line.match(/^\s*/);
  return m ? m[0].length : 0;
}
function isHeading(line) {
  return HEADING_RE.test(line);
}
function isThematicBreak(line) {
  return THEMATIC_BREAK_RE.test(line);
}
function parseLines(lines) {
  return lines.map((raw) => {
    const m = raw.match(TASK_RE);
    if (m) {
      return {
        raw,
        isTask: true,
        indent: m[1].length,
        checked: m[2] === "x" || m[2] === "X"
      };
    }
    return { raw, isTask: false, indent: leadingWhitespace(raw), checked: false };
  });
}
function blockEnd(lines, startIndex) {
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
function topLevelBlocks(lines, parsed) {
  const blocks = [];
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
function isBlockFullyDone(parsed, block) {
  if (!parsed[block.start].isTask || !parsed[block.start].checked) return false;
  for (let i = block.start; i <= block.end; i++) {
    if (parsed[i].isTask && !parsed[i].checked) return false;
  }
  return true;
}
function findDoneSection(lines, headingName) {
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
function doneInsertIndex(lines, section) {
  let idx = section.headingIndex;
  let lastListItem = -1;
  for (let i = section.contentStart; i < section.contentEnd; i++) {
    const line = lines[i];
    if (line.trim() === "") continue;
    idx = i;
    if (/^\s*(?:[-*+]|\d+[.)])(?:\s+|$)/.test(line)) lastListItem = i;
  }
  return lastListItem !== -1 ? lastListItem : idx;
}
var UNCHECKED_TASK_RE = /^(\s*)- \[ \] ?(.*)$/;
var CHECKED_TASK_RE = /^(\s*)- \[[xX]\] ?(.*)$/;
function taskKey(line, re) {
  const m = line.match(re);
  if (!m) return null;
  return m[1].length + ":" + m[2].trim();
}
function hasNewlyCheckedTask(previous, current) {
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
      if (afterText !== beforeText && !afterText.startsWith(beforeText)) return false;
      found = true;
    }
    return found;
  }
  const unchecked = /* @__PURE__ */ new Set();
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
function parseEmptyListItem(line) {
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

// src/mover.ts
var DATE_RE = /✅\s*\d{4}-\d{2}-\d{2}/;
function appendDateToBlock(blockLines, today) {
  return blockLines.map((line) => {
    const m = line.match(TASK_RE);
    if (!m) return line;
    const checked = m[2] === "x" || m[2] === "X";
    if (!checked || DATE_RE.test(line)) return line;
    return line.replace(/\s*$/, "") + " ✅ " + today;
  });
}
function dedent(blockLines) {
  var _a, _b, _c;
  const first = (_a = blockLines[0]) != null ? _a : "";
  const rootIndent = ((_c = (_b = first.match(/^\s*/)) == null ? void 0 : _b[0]) != null ? _c : "").length;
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
function inDoneSection(block, section) {
  return section !== null && block.start >= section.headingIndex && block.start < section.contentEnd;
}
function resolveListStyle(mode, lastLine) {
  var _a;
  const numbered = lastLine.match(/^\s*(\d+)([.)])(?:\s+|$)/);
  const checkbox = lastLine.match(/^\s*[-*+]\s+\[[ xX]\](?:\s+|$)/);
  const bullet = lastLine.match(/^\s*([-*+])(?:\s+|$)/);
  switch (mode) {
    case "numbered":
      return {
        kind: "numbered",
        delimiter: (_a = numbered == null ? void 0 : numbered[2]) != null ? _a : ".",
        start: numbered ? parseInt(numbered[1], 10) + 1 : 1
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
          start: parseInt(numbered[1], 10) + 1
        };
      }
      if (checkbox) return { kind: "checkbox" };
      if (bullet) return { kind: "bullet", marker: bullet[1] };
      return { kind: "bullet", marker: "-" };
  }
}
function resolveDoneAnchor(lines, section, listStyle) {
  var _a, _b;
  const insertAfter = doneInsertIndex(lines, section);
  const anchorLine = lines[insertAfter];
  const targetIndent = (_b = (_a = anchorLine.match(/^\s*/)) == null ? void 0 : _a[0]) != null ? _b : "";
  const emptyItem = parseEmptyListItem(anchorLine);
  const style = resolveListStyle(listStyle, anchorLine);
  if ((emptyItem == null ? void 0 : emptyItem.kind) === "numbered" && style.kind === "numbered" && emptyItem.number !== void 0) {
    style.start = emptyItem.number;
  }
  return { insertAfter, targetIndent, emptyItem, style };
}
function applyEdits(text, edits) {
  const sorted = [...edits].sort((a, b) => b.start - a.start);
  let out = text;
  for (const edit of sorted) {
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  }
  return out;
}
function formatRootLine(line, indent, style, number) {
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
function applyIndent(blockLines, indent, style, firstNumber) {
  return blockLines.map((line, index) => {
    var _a, _b;
    if (line.trim() === "") return line;
    if (index === 0) {
      return formatRootLine(line, indent + ((_b = (_a = line.match(/^\s*/)) == null ? void 0 : _a[0]) != null ? _b : ""), style, firstNumber);
    }
    return indent + line;
  });
}
function performMove(text, blocksToMove, opts) {
  if (blocksToMove.length === 0) return { text, movedCount: 0 };
  const { lines, eol } = splitLines(text);
  const blocks = [...blocksToMove].sort((a, b) => a.start - b.start);
  const movedSet = /* @__PURE__ */ new Set();
  for (const b of blocks) {
    for (let i = b.start; i <= b.end; i++) movedSet.add(i);
  }
  const prepared = blocks.map((b) => {
    let blockLines = dedent(lines.slice(b.start, b.end + 1));
    if (opts.appendDate) blockLines = appendDateToBlock(blockLines, opts.today);
    return blockLines;
  });
  const section = findDoneSection(lines, opts.doneHeading);
  const result = [];
  const edits = [];
  const buildMoved = (targetIndent, style) => {
    let next = style.kind === "numbered" ? style.start : 0;
    const out = [];
    for (const blockLines of prepared) {
      out.push(...applyIndent(blockLines, targetIndent, style, next));
      if (style.kind === "numbered") next += 1;
    }
    return out;
  };
  if (section) {
    const anchor = resolveDoneAnchor(lines, section, opts.listStyle);
    const movedLines = buildMoved(anchor.targetIndent, anchor.style);
    for (let i = 0; i < lines.length; i++) {
      if (!movedSet.has(i)) result.push(lines[i]);
      if (i === anchor.insertAfter && !anchor.emptyItem) result.push(...movedLines);
    }
    const lineStarts = [0];
    for (let i = 0; i < lines.length; i++) {
      lineStarts.push(lineStarts[i] + lines[i].length + eol.length);
    }
    const clamp = (n) => Math.min(n, text.length);
    for (const b of blocks) {
      edits.push({ start: lineStarts[b.start], end: clamp(lineStarts[b.end + 1]), text: "" });
    }
    const anchorLine = lines[anchor.insertAfter];
    const lineEnd = clamp(lineStarts[anchor.insertAfter] + anchorLine.length);
    if (anchor.emptyItem) {
      edits.push({ start: lineStarts[anchor.insertAfter], end: lineEnd, text: movedLines.join(eol) });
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
    edits: section ? edits : void 0
  };
}
function moveCompletedTasks(text, opts) {
  const { lines } = splitLines(text);
  const parsed = parseLines(lines);
  const section = findDoneSection(lines, opts.doneHeading);
  const blocks = topLevelBlocks(lines, parsed).filter(
    (b) => !inDoneSection(b, section) && isBlockFullyDone(parsed, b)
  );
  return performMove(text, blocks, opts);
}
function moveSelectedTasks(text, opts) {
  const { lines } = splitLines(text);
  const parsed = parseLines(lines);
  const section = findDoneSection(lines, opts.doneHeading);
  const { startLine, endLine } = opts.selection;
  const blocks = topLevelBlocks(lines, parsed).filter(
    (b) => !inDoneSection(b, section) && b.start <= endLine && b.end >= startLine
  );
  return performMove(text, blocks, opts);
}

// src/exclusions.ts
function normalizePath(path) {
  return path.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "").toLowerCase();
}
function matchesPath(filePath, paths) {
  const file = normalizePath(filePath);
  if (file.length === 0) return false;
  return paths.some((entry) => {
    const path = normalizePath(entry);
    if (path.length === 0) return false;
    return file === path || file.startsWith(path + "/");
  });
}
function isPathAllowed(filePath, paths, mode) {
  const matched = matchesPath(filePath, paths);
  return mode === "whitelist" ? matched : !matched;
}

// src/i18n.ts
var en = {
  cmdMoveCompleted: "Move completed tasks to Done",
  cmdMoveSelection: "Move selection to Done",
  noticeMoved: (count, heading) => `Moved ${count} task(s) to "${heading}".`,
  noticeAutoMoved: (count) => `Automatically moved ${count} completed task(s).`,
  noticeNoCompleted: "No fully completed tasks found.",
  noticeNoSelection: "No tasks found in the selection.",
  settingAutoModeName: "Auto mode",
  settingAutoModeDesc: "Move fully completed tasks the moment their checkbox is checked (only when all of their sub-tasks are checked too).",
  settingHeadingName: "Done heading",
  settingHeadingDesc: "Name of the target heading that completed tasks are moved under.",
  settingDateName: "Append completion date",
  settingDateDesc: 'Appends "✅ YYYY-MM-DD" to every moved, checked line.',
  settingStyleName: "Task format",
  settingStyleDesc: "How moved tasks are written. Auto copies the last list item's marker and continues numbered lists.",
  styleAuto: "Auto (match last item)",
  styleNumbered: "Numbered (1.)",
  styleDash: "Dash (-)",
  styleStar: "Star (*)",
  stylePlus: "Plus (+)",
  styleCheckbox: "Keep checkbox (- [x])",
  settingPathModeName: "Path filter mode",
  settingPathModeDesc: "Blacklist: auto mode skips the listed paths. Whitelist: auto mode only runs in the listed paths.",
  pathModeBlacklist: "Blacklist (skip these)",
  pathModeWhitelist: "Whitelist (only these)",
  settingPathsName: "Folders/files",
  settingPathsDesc: "One vault path per line. Blacklist mode skips these paths (including subfolders); whitelist mode only moves tasks inside them (an empty whitelist moves nothing). Manual commands still work.",
  settingIntegrationName: "DidaSync integration",
  settingIntegrationDesc: "Copy tasks completed in DidaSync into the Done section, and remove them again when the task is un-completed.",
  settingDayStartName: "Day start hour",
  settingDayStartDesc: "Times before this hour count as the previous day (0–23). 3 means anything before 03:00 belongs to yesterday's daily note.",
  settingKeepViewportName: "Keep the viewport in place",
  settingKeepViewportDesc: "Keep the current view (scroll position) unchanged when a task is moved into or out of the Done section.",
  confirmTitle: "Copy completed task?",
  confirmBody: (task, file) => `DidaSync reports "${task}" as completed, but the completion time is unknown. Add it to the Done section of "${file}"?`,
  confirmYes: "Add to DoneList",
  confirmNo: "Skip",
  noticeInserted: (heading) => `Added a completed task to "${heading}".`,
  noticeRemoved: (heading) => `Removed a task from "${heading}".`,
  noticeTargetMissing: "Could not find or create the target daily note."
};
var zh = {
  cmdMoveCompleted: "把已完成任务移动到 Done",
  cmdMoveSelection: "把选中内容移动到 Done",
  noticeMoved: (count, heading) => `已移动 ${count} 个任务到「${heading}」。`,
  noticeAutoMoved: (count) => `已自动移动 ${count} 个已完成任务。`,
  noticeNoCompleted: "没有找到全部完成的任务。",
  noticeNoSelection: "选中内容里没有任务。",
  settingAutoModeName: "自动模式",
  settingAutoModeDesc: "勾选完成后立即移动任务（子任务全部勾选才算完成）。",
  settingHeadingName: "Done 区标题",
  settingHeadingDesc: "已完成任务要移动到的目标标题名称（不含 #）。",
  settingDateName: "附加完成日期",
  settingDateDesc: "在被移动的任务行末尾追加「✅ YYYY-MM-DD」。",
  settingStyleName: "任务格式",
  settingStyleDesc: "移动后任务的写法。自动 = 跟随最后一条列表项的标记，编号列表会接着往下数。",
  styleAuto: "自动（跟随最后一条）",
  styleNumbered: "编号（1.）",
  styleDash: "短横线（-）",
  styleStar: "星号（*）",
  stylePlus: "加号（+）",
  styleCheckbox: "保留勾选框（- [x]）",
  settingPathModeName: "路径过滤模式",
  settingPathModeDesc: "黑名单：自动模式跳过列表中的路径。白名单：自动模式只在列表中的路径生效。",
  pathModeBlacklist: "黑名单（跳过这些）",
  pathModeWhitelist: "白名单（只处理这些）",
  settingPathsName: "目录 / 文件",
  settingPathsDesc: "每行一个 vault 路径。黑名单模式下这些路径（含子目录）不自动移动；白名单模式下只在这些路径里自动移动（白名单为空时不会自动移动）。手动命令仍然可用。",
  settingIntegrationName: "DidaSync 联动",
  settingIntegrationDesc: "把在 DidaSync 里完成的任务复制到 Done 区；在 DidaSync 里取消完成时，再把对应条目删掉。",
  settingDayStartName: "几点算第二天",
  settingDayStartDesc: "早于该小时的时间算作前一天（0–23）。默认 3，表示超过 03:00 才会被当成第二天。",
  settingKeepViewportName: "保持视口不动",
  settingKeepViewportDesc: "任务移入 / 移出 Done 区时，保持当前画面（滚动位置）不变，不跳到改动的行。",
  confirmTitle: "复制这个已完成任务？",
  confirmBody: (task, file) => `DidaSync 报告「${task}」已完成，但不知道完成时间。要写入「${file}」的 DoneList 吗？`,
  confirmYes: "写入 DoneList",
  confirmNo: "跳过",
  noticeInserted: (heading) => `已向「${heading}」写入一条已完成任务。`,
  noticeRemoved: (heading) => `已从「${heading}」删除任务。`,
  noticeTargetMissing: "找不到、也无法创建目标日记。"
};
var de = {
  cmdMoveCompleted: "Erledigte Aufgaben nach Done verschieben",
  cmdMoveSelection: "Auswahl nach Done verschieben",
  noticeMoved: (count, heading) => `${count} Aufgabe(n) nach „${heading}" verschoben.`,
  noticeAutoMoved: (count) => `${count} erledigte Aufgabe(n) automatisch verschoben.`,
  noticeNoCompleted: "Keine vollständig erledigten Aufgaben gefunden.",
  noticeNoSelection: "Keine Aufgaben in der Auswahl gefunden.",
  settingAutoModeName: "Auto-Modus",
  settingAutoModeDesc: "Vollständig erledigte Aufgaben sofort beim Abhaken verschieben (nur wenn auch alle Unteraufgaben abgehakt sind).",
  settingHeadingName: "Done-Überschrift",
  settingHeadingDesc: "Name der Ziel-Überschrift, unter die erledigte Aufgaben verschoben werden.",
  settingDateName: "Erledigt-Datum anhängen",
  settingDateDesc: 'Hängt "✅ JJJJ-MM-TT" an jede verschobene, abgehakte Zeile an.',
  settingStyleName: "Aufgabenformat",
  settingStyleDesc: "Wie verschobene Aufgaben geschrieben werden. Automatisch übernimmt das letzte Listensymbol und zählt nummerierte Listen weiter.",
  styleAuto: "Automatisch (letzter Eintrag)",
  styleNumbered: "Nummeriert (1.)",
  styleDash: "Strich (-)",
  styleStar: "Stern (*)",
  stylePlus: "Plus (+)",
  styleCheckbox: "Checkbox behalten (- [x])",
  settingPathModeName: "Pfadfilter-Modus",
  settingPathModeDesc: "Blacklist: Der Auto-Modus überspringt die gelisteten Pfade. Whitelist: Der Auto-Modus läuft nur in den gelisteten Pfaden.",
  pathModeBlacklist: "Blacklist (diese überspringen)",
  pathModeWhitelist: "Whitelist (nur diese)",
  settingPathsName: "Ordner/Dateien",
  settingPathsDesc: "Ein Vault-Pfad pro Zeile. Blacklist überspringt diese Pfade (inklusive Unterordner); Whitelist verschiebt nur innerhalb dieser Pfade (eine leere Whitelist verschiebt nichts). Manuelle Befehle funktionieren weiterhin.",
  settingIntegrationName: "DidaSync-Integration",
  settingIntegrationDesc: "Kopiert in DidaSync erledigte Aufgaben in den Done-Bereich und entfernt sie wieder, wenn die Aufgabe zurückgesetzt wird.",
  settingDayStartName: "Tagesbeginn (Stunde)",
  settingDayStartDesc: "Zeiten vor dieser Stunde zählen zum Vortag (0–23). 3 bedeutet: vor 03:00 gehört alles zum gestrigen Tagesnotiz.",
  settingKeepViewportName: "Ansicht nicht verschieben",
  settingKeepViewportDesc: "Die aktuelle Ansicht (Scrollposition) unverändert lassen, wenn eine Aufgabe in den Done-Bereich verschoben oder daraus entfernt wird.",
  confirmTitle: "Erledigte Aufgabe kopieren?",
  confirmBody: (task, file) => `DidaSync meldet "${task}" als erledigt, aber der Erledigungszeitpunkt ist unbekannt. In den Done-Bereich von "${file}" einfügen?`,
  confirmYes: "In DoneList einfügen",
  confirmNo: "Überspringen",
  noticeInserted: (heading) => `Eine erledigte Aufgabe zu „${heading}" hinzugefügt.`,
  noticeRemoved: (heading) => `Eine Aufgabe aus „${heading}" entfernt.`,
  noticeTargetMissing: "Ziel-Tagesnotiz konnte nicht gefunden oder erstellt werden."
};
var LANGUAGES = { en, zh, de };
function getStrings(lang) {
  return LANGUAGES[lang];
}

// src/render.ts
var DESC_PREFIX = "介绍：";
function bulletFor(style) {
  return style.kind === "bullet" ? style.marker : "-";
}
function renderCompletedEntry(node, opts) {
  const lines = [];
  const indentUnit = opts.indentUnit || "    ";
  const taskLine = (n, level, number) => {
    const indent = indentUnit.repeat(level);
    const title = level === 0 && opts.titlePrefix ? opts.titlePrefix + n.title : n.title;
    let line;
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
    if (opts.appendDate && opts.style.kind === "checkbox" && n.completed) {
      line += ` ✅ ${opts.today}`;
    }
    return line;
  };
  const descLine = (n, level, number) => {
    const indent = indentUnit.repeat(level);
    const text = `${DESC_PREFIX}${n.desc}`;
    switch (opts.style.kind) {
      case "numbered":
        return `${indent}${number}${opts.style.delimiter} ${text}`;
      case "bullet":
        return `${indent}${opts.style.marker} ${text}`;
      default:
        return `${indent}${bulletFor(opts.style)} ${text}`;
    }
  };
  const renderChildren = (n, level) => {
    var _a;
    let counter = 1;
    if (n.desc && n.desc.trim()) {
      lines.push(descLine(n, level, counter));
      counter++;
    }
    for (const child of (_a = n.children) != null ? _a : []) {
      lines.push(taskLine(child, level, counter));
      renderChildren(child, level + 1);
      counter++;
    }
  };
  lines.push(taskLine(node, 0, opts.style.kind === "numbered" ? opts.style.start : 0));
  renderChildren(node, 1);
  return lines;
}

// src/integration.ts
var MAX_TITLE_LENGTH = 500;
var MAX_DESC_LENGTH = 1e3;
var MAX_DEPTH = 8;
var MAX_NODES = 1e3;
var DIDASYNC_TASK_COMPLETED_EVENT = "dida-sync:task-completed";
var DIDASYNC_TASK_UNCOMPLETED_EVENT = "dida-sync:task-uncompleted";
var DIDASYNC_ENTRY_PREFIX = "【Dida】";
function markerFor(didaId) {
  return `<!-- dida:${didaId} -->`;
}
function containsMarker(text, marker) {
  return text.includes(marker);
}
function applyEdits2(text, edits) {
  const sorted = [...edits].sort((a, b) => b.start - a.start);
  let out = text;
  for (const edit of sorted) {
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  }
  return out;
}
function lineStartsOf(lines, eolLength) {
  const starts = [0];
  for (let i = 0; i < lines.length; i++) {
    starts.push(starts[i] + lines[i].length + eolLength);
  }
  return starts;
}
function sanitizeText(value, maxLength) {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLength).replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function sanitizeNode(raw, depth, budget) {
  if (!raw || typeof raw !== "object" || depth > MAX_DEPTH || budget.count <= 0) return null;
  const source = raw;
  const title = sanitizeText(source.title, MAX_TITLE_LENGTH);
  if (!title) return null;
  budget.count--;
  const node = { title, completed: source.completed === true };
  const desc = sanitizeText(source.desc, MAX_DESC_LENGTH);
  if (desc) node.desc = desc;
  if (Array.isArray(source.children)) {
    const children = [];
    for (const child of source.children) {
      const normalized = sanitizeNode(child, depth + 1, budget);
      if (normalized) children.push(normalized);
    }
    if (children.length > 0) node.children = children;
  }
  return node;
}
function validateCompletedEvent(payload) {
  if (!payload || typeof payload !== "object") return null;
  const source = payload;
  if (source.version !== 1) return null;
  const didaId = typeof source.didaId === "string" ? source.didaId.trim() : "";
  if (!didaId || !/^[A-Za-z0-9._-]+$/.test(didaId)) return null;
  const task = sanitizeNode(source.task, 0, { count: MAX_NODES });
  if (!task) return null;
  const completedTime = typeof source.completedTime === "string" && !Number.isNaN(new Date(source.completedTime).getTime()) ? source.completedTime : void 0;
  return {
    version: 1,
    origin: source.origin === "remote" ? "remote" : "local",
    didaId,
    completedTime,
    completionTimeKnown: source.completionTimeKnown !== false,
    task
  };
}
function validateUncompletedEvent(payload) {
  if (!payload || typeof payload !== "object") return null;
  const source = payload;
  if (source.version !== 1) return null;
  const didaId = typeof source.didaId === "string" ? source.didaId.trim() : "";
  if (!didaId || !/^[A-Za-z0-9._-]+$/.test(didaId)) return null;
  return { version: 1, didaId };
}
function detectIndentUnit(lines) {
  for (const line of lines) {
    if (/^\t+\S/.test(line)) return "	";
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
function insertCompletedEntry(text, node, opts) {
  const { lines, eol } = splitLines(text);
  const indentUnit = opts.indentUnit || detectIndentUnit(lines);
  const section = findDoneSection(lines, opts.doneHeading);
  if (!section) {
    const style = resolveListStyle(opts.listStyle, "");
    const entryLines2 = renderCompletedEntry(node, {
      style,
      indentUnit,
      appendDate: opts.appendDate,
      today: opts.today,
      titlePrefix: DIDASYNC_ENTRY_PREFIX
    });
    if (opts.marker) entryLines2[0] = `${entryLines2[0]} ${opts.marker}`;
    const blocks = ["### " + opts.doneHeading.trim(), "", ...entryLines2];
    const suffix = (text.endsWith(eol) ? "" : eol) + eol + blocks.join(eol);
    return {
      text: text + suffix,
      inserted: true,
      edits: [{ start: text.length, end: text.length, text: suffix }]
    };
  }
  const anchor = resolveDoneAnchor(lines, section, opts.listStyle);
  const entryLines = renderCompletedEntry(node, {
    style: anchor.style,
    indentUnit,
    appendDate: opts.appendDate,
    today: opts.today,
    titlePrefix: DIDASYNC_ENTRY_PREFIX
  }).map((line) => line.trim() === "" ? line : anchor.targetIndent + line);
  if (opts.marker) entryLines[0] = `${entryLines[0]} ${opts.marker}`;
  const starts = lineStartsOf(lines, eol.length);
  const clamp = (n) => Math.min(n, text.length);
  const anchorLine = lines[anchor.insertAfter];
  const lineEnd = clamp(starts[anchor.insertAfter] + anchorLine.length);
  const edits = anchor.emptyItem ? [{ start: starts[anchor.insertAfter], end: lineEnd, text: entryLines.join(eol) }] : [{ start: lineEnd, end: lineEnd, text: eol + entryLines.join(eol) }];
  return { text: applyEdits2(text, edits), inserted: true, edits };
}
function removeCompletedEntry(text, marker) {
  const { lines, eol } = splitLines(text);
  const removeIndices = /* @__PURE__ */ new Set();
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].includes(marker)) continue;
    const end = blockEnd(lines, i);
    for (let j = i; j <= end; j++) removeIndices.add(j);
  }
  if (removeIndices.size === 0) return { text, removed: false };
  const sorted = [...removeIndices].sort((a, b) => a - b);
  const runs = [];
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
  const clamp = (n) => Math.min(n, text.length);
  const edits = runs.map(([from, to]) => ({
    start: starts[from],
    end: clamp(starts[to + 1]),
    text: ""
  }));
  return { text: applyEdits2(text, edits), removed: true, edits };
}

// src/target.ts
var import_obsidian2 = require("obsidian");
function getDailyNotesInstance(app) {
  var _a, _b, _c, _d;
  const internal = app.internalPlugins;
  if (!internal) return null;
  const wrapper = (_c = (_a = internal.getPluginById) == null ? void 0 : _a.call(internal, "daily-notes")) != null ? _c : (_b = internal.plugins) == null ? void 0 : _b["daily-notes"];
  if (!wrapper || wrapper.enabled === false) return null;
  return (_d = wrapper.instance) != null ? _d : null;
}
function getPeriodicNotesPlugin(app) {
  var _a, _b, _c;
  return (_c = (_b = (_a = app.plugins) == null ? void 0 : _a.getPlugin) == null ? void 0 : _b.call(_a, "periodic-notes")) != null ? _c : null;
}
function getActiveMarkdownFile(app) {
  const file = app.workspace.getActiveFile();
  return file && file.extension === "md" ? file : null;
}
function findMarkdownView(app, file) {
  var _a;
  for (const leaf of app.workspace.getLeavesOfType("markdown")) {
    const view = leaf.view;
    if (((_a = view == null ? void 0 : view.file) == null ? void 0 : _a.path) === file.path) return view;
  }
  return null;
}
function previewDailyNotePath(app, dateStr) {
  var _a;
  const instance = getDailyNotesInstance(app);
  if (instance == null ? void 0 : instance.getDailyNoteSettings) {
    try {
      const cfg = instance.getDailyNoteSettings();
      const folder = ((_a = cfg.folder) != null ? _a : "").replace(/^\/+|\/+$/g, "");
      const format = cfg.format || "YYYY-MM-DD";
      const name = (0, import_obsidian2.moment)(dateStr, "YYYY-MM-DD").format(format);
      return (folder ? folder + "/" : "") + name + ".md";
    } catch (_error) {
    }
  }
  return null;
}
async function getOrCreateDailyNote(app, dateStr) {
  var _a, _b, _c, _d, _e;
  const target = (0, import_obsidian2.moment)(dateStr, "YYYY-MM-DD");
  const instance = getDailyNotesInstance(app);
  if (instance) {
    try {
      const existing = (_b = instance.getDailyNote) == null ? void 0 : _b.call(instance, target, (_a = instance.getAllDailyNotes) == null ? void 0 : _a.call(instance));
      if (existing instanceof import_obsidian2.TFile) return existing;
    } catch (_error) {
    }
    try {
      const created = await ((_c = instance.createDailyNote) == null ? void 0 : _c.call(instance, target));
      if (created instanceof import_obsidian2.TFile) return created;
    } catch (_error) {
    }
  }
  const periodic = getPeriodicNotesPlugin(app);
  if (periodic) {
    try {
      const existing = (_d = periodic.getPeriodicNote) == null ? void 0 : _d.call(periodic, "daily", target);
      if (existing instanceof import_obsidian2.TFile) return existing;
    } catch (_error) {
    }
    try {
      const created = await ((_e = periodic.createPeriodicNote) == null ? void 0 : _e.call(periodic, "daily", target));
      if (created instanceof import_obsidian2.TFile) return created;
    } catch (_error) {
    }
  }
  const path = previewDailyNotePath(app, dateStr);
  if (path) {
    const file = app.vault.getAbstractFileByPath(path);
    if (file instanceof import_obsidian2.TFile) return file;
  }
  return null;
}

// src/confirmModal.ts
var import_obsidian3 = require("obsidian");
function confirmInsert(app, strings, taskTitle, filePath) {
  return new Promise((resolve) => {
    new ConfirmInsertModal(app, strings, taskTitle, filePath, resolve).open();
  });
}
var ConfirmInsertModal = class extends import_obsidian3.Modal {
  constructor(app, strings, taskTitle, filePath, resolve) {
    super(app);
    this.strings = strings;
    this.taskTitle = taskTitle;
    this.filePath = filePath;
    this.resolve = resolve;
    this.settled = false;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.createEl("h3", { text: this.strings.confirmTitle });
    contentEl.createEl("p", { text: this.strings.confirmBody(this.taskTitle, this.filePath) });
    const footer = contentEl.createDiv({ cls: "modal-button-container" });
    const yes = footer.createEl("button", { cls: "mod-cta", text: this.strings.confirmYes });
    yes.onclick = () => this.finish(true);
    const no = footer.createEl("button", { text: this.strings.confirmNo });
    no.onclick = () => this.finish(false);
  }
  onClose() {
    this.contentEl.empty();
    if (!this.settled) {
      this.settled = true;
      this.resolve(false);
    }
  }
  finish(value) {
    if (!this.settled) {
      this.settled = true;
      this.resolve(value);
    }
    this.close();
  }
};

// main.ts
var SNAPSHOT_LIMIT = 20;
function detectLang() {
  const locale = (import_obsidian4.moment.locale() || "en").toLowerCase();
  if (locale.startsWith("zh")) return "zh";
  return locale.startsWith("de") ? "de" : "en";
}
function formatToday() {
  const d = /* @__PURE__ */ new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function mapOffset(offset, edits) {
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
var DoneMoverPlugin = class extends import_obsidian4.Plugin {
  constructor() {
    super(...arguments);
    /** Localized UI strings, resolved once at load time. */
    this.strings = getStrings(detectLang());
    /** Last seen content per file, used to detect checkbox checks. */
    this.snapshots = /* @__PURE__ */ new Map();
    /** Pending immediate move (deferred by one tick). */
    this.autoTimer = null;
    /** Guards against reacting to our own edits. */
    this.moving = false;
  }
  async onload() {
    await this.loadSettings();
    this.addSettingTab(new DoneMoverSettingTab(this.app, this));
    this.addCommand({
      id: "move-completed-tasks",
      name: this.strings.cmdMoveCompleted,
      editorCallback: (editor) => this.runMoveCompleted(editor)
    });
    this.addCommand({
      id: "move-selected-tasks",
      name: this.strings.cmdMoveSelection,
      editorCallback: (editor) => this.runMoveSelection(editor)
    });
    this.registerEvent(
      this.app.workspace.on("editor-menu", (menu, editor) => {
        menu.addItem(
          (item) => item.setTitle(this.strings.cmdMoveCompleted).setIcon("check-check").onClick(() => this.runMoveCompleted(editor))
        );
        if (editor.getSelection().length > 0) {
          menu.addItem(
            (item) => item.setTitle(this.strings.cmdMoveSelection).setIcon("arrow-down-to-line").onClick(() => this.runMoveSelection(editor))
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
    this.registerEvent(
      this.app.workspace.on(DIDASYNC_TASK_COMPLETED_EVENT, (payload) => {
        void this.handleCompletedBroadcast(payload);
      })
    );
    this.registerEvent(
      this.app.workspace.on(DIDASYNC_TASK_UNCOMPLETED_EVENT, (payload) => {
        void this.handleUncompletedBroadcast(payload);
      })
    );
  }
  onunload() {
    if (this.autoTimer !== null) window.clearTimeout(this.autoTimer);
  }
  async loadSettings() {
    var _a;
    const loaded = (_a = await this.loadData()) != null ? _a : {};
    this.settings = Object.assign({}, DEFAULT_SETTINGS, loaded);
    if (!Array.isArray(this.settings.paths)) this.settings.paths = [];
    if (Array.isArray(loaded.excludedPaths) && !Array.isArray(loaded.paths)) {
      this.settings.paths = loaded.excludedPaths;
      this.settings.pathMode = "blacklist";
    }
    delete this.settings.excludedPaths;
    this.settings.dayStartHour = normalizeDayStartHour(this.settings.dayStartHour);
    if (!this.settings.didaIndex || typeof this.settings.didaIndex !== "object" || Array.isArray(this.settings.didaIndex)) {
      this.settings.didaIndex = {};
    }
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  moveOptions() {
    return {
      doneHeading: this.settings.doneHeading,
      appendDate: this.settings.appendCompletionDate,
      listStyle: this.settings.listStyle,
      today: formatToday()
    };
  }
  runMoveCompleted(editor) {
    const result = moveCompletedTasks(editor.getValue(), this.moveOptions());
    this.applyResult(editor, result);
    new import_obsidian4.Notice(
      result.movedCount > 0 ? this.strings.noticeMoved(result.movedCount, this.settings.doneHeading) : this.strings.noticeNoCompleted
    );
  }
  runMoveSelection(editor) {
    const startLine = editor.getCursor("from").line;
    const endLine = editor.getCursor("to").line;
    const result = moveSelectedTasks(editor.getValue(), {
      ...this.moveOptions(),
      selection: { startLine, endLine }
    });
    this.applyResult(editor, result);
    new import_obsidian4.Notice(
      result.movedCount > 0 ? this.strings.noticeMoved(result.movedCount, this.settings.doneHeading) : this.strings.noticeNoSelection
    );
  }
  /** Remembers the latest content of a file, keeping the map small. */
  remember(path, content) {
    if (!path) return;
    if (this.snapshots.has(path)) this.snapshots.delete(path);
    this.snapshots.set(path, content);
    while (this.snapshots.size > SNAPSHOT_LIMIT) {
      const oldest = this.snapshots.keys().next().value;
      if (oldest === void 0) break;
      this.snapshots.delete(oldest);
    }
  }
  /** Records the current content of the active editor as a baseline. */
  seedSnapshot() {
    var _a;
    const view = this.app.workspace.getActiveViewOfType(import_obsidian4.MarkdownView);
    const path = (_a = view == null ? void 0 : view.file) == null ? void 0 : _a.path;
    if (view && path) this.remember(path, view.editor.getValue());
  }
  /**
   * Auto mode reacts only when an edit turns `- [ ]` into `- [x]`.
   * Everything else (typing, pasting, moving lines) is ignored.
   */
  handleEditorChange(editor, info) {
    var _a, _b;
    const path = (_b = (_a = info.file) == null ? void 0 : _a.path) != null ? _b : "";
    const current = editor.getValue();
    if (this.moving) {
      this.remember(path, current);
      return;
    }
    const previous = this.snapshots.get(path);
    this.remember(path, current);
    if (previous === void 0 || previous === current) return;
    if (!this.settings.autoMode) return;
    if (!isPathAllowed(path, this.settings.paths, this.settings.pathMode)) return;
    if (!hasNewlyCheckedTask(previous, current)) return;
    this.runAutoMoveSoon(editor, path);
  }
  /** Runs the move on the next tick, after the editor update has settled. */
  runAutoMoveSoon(editor, path) {
    if (this.autoTimer !== null) window.clearTimeout(this.autoTimer);
    this.autoTimer = window.setTimeout(() => {
      this.autoTimer = null;
      this.runAutoMove(editor, path);
    }, 0);
  }
  runAutoMove(editor, path) {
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
    new import_obsidian4.Notice(this.strings.noticeAutoMoved(result.movedCount));
  }
  /**
   * Writes the new text back. When the mover reports minimal edits they are
   * applied as a transaction, so the editor keeps its cursor and scroll
   * position instead of being reset by a full-document replace.
   */
  applyResult(editor, result) {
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
  applyEditorChanges(editor, edits) {
    if (!this.settings.keepViewport) {
      editor.transaction({
        changes: edits.map((edit) => ({
          from: editor.offsetToPos(edit.start),
          to: editor.offsetToPos(edit.end),
          text: edit.text
        }))
      });
      return;
    }
    const scroll = editor.getScrollInfo();
    const selections = editor.listSelections().map((selection) => ({
      from: editor.posToOffset(selection.anchor),
      to: editor.posToOffset(selection.head)
    }));
    editor.transaction({
      changes: edits.map((edit) => ({
        from: editor.offsetToPos(edit.start),
        to: editor.offsetToPos(edit.end),
        text: edit.text
      }))
    });
    const ranges = selections.map((selection) => ({
      anchor: editor.offsetToPos(mapOffset(selection.from, edits)),
      head: editor.offsetToPos(mapOffset(selection.to, edits))
    }));
    if (ranges.length > 0) editor.setSelections(ranges);
    const restore = () => editor.scrollTo(scroll.left, scroll.top);
    restore();
    window.requestAnimationFrame(restore);
  }
  // ── DidaSync integration ──────────────────────────────────────────────────
  /** Handles a "task completed" broadcast from DidaSync. */
  async handleCompletedBroadcast(payload) {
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
  async handleUncompletedBroadcast(payload) {
    if (!this.settings.didaIntegration) return;
    const event = validateUncompletedEvent(payload);
    if (!event) return;
    const path = this.settings.didaIndex[event.didaId];
    if (!path) return;
    try {
      const file = this.app.vault.getAbstractFileByPath(path);
      if (file instanceof import_obsidian4.TFile) {
        const marker = markerFor(event.didaId);
        const removed = await this.applyFileChange(file, (text) => {
          const result = removeCompletedEntry(text, marker);
          return result.removed ? { text: result.text, edits: result.edits, changed: true } : { text, changed: false };
        });
        if (removed) new import_obsidian4.Notice(this.strings.noticeRemoved(this.settings.doneHeading));
      }
    } catch (error) {
      console.warn("[todo-done-mover] failed to remove a task", error);
    } finally {
      delete this.settings.didaIndex[event.didaId];
      await this.saveSettings();
    }
  }
  /** Resolves the target note and inserts a completed task entry. */
  async writeCompletedEntry(event) {
    var _a;
    const dayStart = normalizeDayStartHour(this.settings.dayStartHour);
    const logicalToday = toLogicalDate(/* @__PURE__ */ new Date(), dayStart);
    const completedDate = event.completedTime ? toLogicalDate(new Date(event.completedTime), dayStart) : logicalToday;
    let target = event.origin === "local" ? getActiveMarkdownFile(this.app) : null;
    if (!target) {
      if (!event.completionTimeKnown) {
        const preview = (_a = previewDailyNotePath(this.app, logicalToday)) != null ? _a : logicalToday;
        const confirmed = await confirmInsert(this.app, this.strings, event.task.title, preview);
        if (!confirmed) return;
        target = await getOrCreateDailyNote(this.app, logicalToday);
      } else {
        target = await getOrCreateDailyNote(this.app, completedDate);
      }
    }
    if (!target) {
      new import_obsidian4.Notice(this.strings.noticeTargetMissing);
      return;
    }
    const marker = markerFor(event.didaId);
    const options = {
      doneHeading: this.settings.doneHeading,
      listStyle: this.settings.listStyle,
      appendDate: this.settings.appendCompletionDate,
      today: completedDate,
      marker
    };
    const inserted = await this.applyFileChange(target, (text) => {
      if (containsMarker(text, marker)) return { text, changed: false };
      const result = insertCompletedEntry(text, event.task, options);
      return result.inserted ? { text: result.text, edits: result.edits, changed: true } : { text, changed: false };
    });
    if (!inserted) return;
    this.settings.didaIndex[event.didaId] = target.path;
    await this.saveSettings();
    new import_obsidian4.Notice(this.strings.noticeInserted(this.settings.doneHeading));
  }
  /**
   * Applies a text transform to a note. An open editor is patched with minimal
   * edits (so the view stays put); otherwise the file is changed through the
   * vault, which does not touch any editor.
   */
  async applyFileChange(file, transform) {
    const view = findMarkdownView(this.app, file);
    const canUseEditor = view && view.editor && (typeof view.getMode !== "function" || view.getMode() !== "preview");
    if (canUseEditor && view) {
      const outcome2 = transform(view.editor.getValue());
      if (!outcome2.changed) return false;
      this.moving = true;
      try {
        if (outcome2.edits && outcome2.edits.length > 0) {
          this.applyEditorChanges(view.editor, outcome2.edits);
        } else {
          view.editor.setValue(outcome2.text);
        }
      } finally {
        this.moving = false;
      }
      this.remember(file.path, view.editor.getValue());
      return true;
    }
    let changed = false;
    if (typeof this.app.vault.process === "function") {
      await this.app.vault.process(file, (text2) => {
        const outcome2 = transform(text2);
        if (!outcome2.changed) return text2;
        changed = true;
        return outcome2.text;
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
};
