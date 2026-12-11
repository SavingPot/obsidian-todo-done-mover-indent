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
var import_obsidian2 = require("obsidian");

// src/types.ts
var DEFAULT_SETTINGS = {
  autoMode: false,
  doneHeading: "DoneList",
  appendCompletionDate: false,
  listStyle: "auto",
  pathMode: "blacklist",
  paths: []
};

// src/settings.ts
var import_obsidian = require("obsidian");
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
var POMODORO_RE = /^\s*(?:[-*+]|\d+[.)])\s+(?:\*\*)?第\s*\d+\s*个番茄/;
function findPomodoroAnchor(lines, section) {
  var _a, _b, _c, _d;
  let pomodoro = -1;
  for (let i = section.contentStart; i < section.contentEnd; i++) {
    if (POMODORO_RE.test(lines[i])) pomodoro = i;
  }
  if (pomodoro === -1) return null;
  const baseIndent = (_b = (_a = lines[pomodoro].match(/^\s*/)) == null ? void 0 : _a[0]) != null ? _b : "";
  let childIndent = baseIndent + "	";
  let lastDescendant = -1;
  for (let i = pomodoro + 1; i < section.contentEnd; i++) {
    const line = lines[i];
    if (line.trim() === "") continue;
    if (!/^\s*(?:[-*+]|\d+[.)])(?:\s+|$)/.test(line)) continue;
    const indent = (_d = (_c = line.match(/^\s*/)) == null ? void 0 : _c[0]) != null ? _d : "";
    if (indent.length <= baseIndent.length) return null;
    if (lastDescendant === -1) childIndent = indent;
    lastDescendant = i;
  }
  return {
    afterIndex: lastDescendant !== -1 ? lastDescendant : pomodoro,
    indent: childIndent
  };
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
  var _a, _b;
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
    const insertAfter = doneInsertIndex(lines, section);
    const anchorLine = lines[insertAfter];
    const targetIndent = (_b = (_a = anchorLine.match(/^\s*/)) == null ? void 0 : _a[0]) != null ? _b : "";
    const emptyItem = parseEmptyListItem(anchorLine);
    const pomodoro = findPomodoroAnchor(lines, section);
    const style = pomodoro ? { kind: "checkbox" } : resolveListStyle(opts.listStyle, anchorLine);
    if (!pomodoro && (emptyItem == null ? void 0 : emptyItem.kind) === "numbered" && style.kind === "numbered" && emptyItem.number !== void 0) {
      style.start = emptyItem.number;
    }
    const movedLines = buildMoved(pomodoro ? pomodoro.indent : targetIndent, style);
    for (let i = 0; i < lines.length; i++) {
      if (!movedSet.has(i)) result.push(lines[i]);
      if (i === insertAfter && !emptyItem && !pomodoro) result.push(...movedLines);
    }
    const lineStarts = [0];
    for (let i = 0; i < lines.length; i++) {
      lineStarts.push(lineStarts[i] + lines[i].length + eol.length);
    }
    const clamp = (n) => Math.min(n, text.length);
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
  settingPathsDesc: "One vault path per line. Blacklist mode skips these paths (including subfolders); whitelist mode only moves tasks inside them (an empty whitelist moves nothing). Manual commands still work."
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
  settingPathsDesc: "每行一个 vault 路径。黑名单模式下这些路径（含子目录）不自动移动；白名单模式下只在这些路径里自动移动（白名单为空时不会自动移动）。手动命令仍然可用。"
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
  settingPathsDesc: "Ein Vault-Pfad pro Zeile. Blacklist überspringt diese Pfade (inklusive Unterordner); Whitelist verschiebt nur innerhalb dieser Pfade (eine leere Whitelist verschiebt nichts). Manuelle Befehle funktionieren weiterhin."
};
var LANGUAGES = { en, zh, de };
function getStrings(lang) {
  return LANGUAGES[lang];
}

// main.ts
var SNAPSHOT_LIMIT = 20;
function detectLang() {
  const locale = (import_obsidian2.moment.locale() || "en").toLowerCase();
  if (locale.startsWith("zh")) return "zh";
  return locale.startsWith("de") ? "de" : "en";
}
function formatToday() {
  const d = /* @__PURE__ */ new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
var DoneMoverPlugin = class extends import_obsidian2.Plugin {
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
    new import_obsidian2.Notice(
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
    new import_obsidian2.Notice(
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
    const view = this.app.workspace.getActiveViewOfType(import_obsidian2.MarkdownView);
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
    new import_obsidian2.Notice(this.strings.noticeAutoMoved(result.movedCount));
  }
  /**
   * Writes the new text back. When the mover reports minimal edits they are
   * applied as a transaction, so the editor keeps its cursor and scroll
   * position instead of being reset by a full-document replace.
   */
  applyResult(editor, result) {
    if (result.movedCount === 0) return;
    if (result.edits && result.edits.length > 0) {
      editor.transaction({
        changes: result.edits.map((edit) => ({
          from: editor.offsetToPos(edit.start),
          to: editor.offsetToPos(edit.end),
          text: edit.text
        }))
      });
      return;
    }
    const cursor = editor.getCursor();
    editor.setValue(result.text);
    const line = Math.min(cursor.line, editor.lastLine());
    const ch = Math.min(cursor.ch, editor.getLine(line).length);
    editor.setCursor({ line, ch });
  }
};
