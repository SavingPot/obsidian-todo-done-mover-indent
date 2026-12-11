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
  excludedPaths: []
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
    new import_obsidian.Setting(containerEl).setName(s.settingExcludedName).setDesc(s.settingExcludedDesc).addTextArea((text) => {
      text.setPlaceholder("Templates\nArchiv/2025\nDaily/Scratch.md").setValue(this.plugin.settings.excludedPaths.join("\n")).onChange(async (value) => {
        this.plugin.settings.excludedPaths = value.split("\n").map((line) => line.trim()).filter((line) => line.length > 0);
        await this.plugin.saveSettings();
      });
      text.inputEl.rows = 4;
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
    if (/^\s*(?:[-*+]|\d+[.)])\s+/.test(line)) lastListItem = i;
  }
  return lastListItem !== -1 ? lastListItem : idx;
}

// src/mover.ts
var DATE_RE = /✅\s*\d{4}-\d{2}-\d{2}/;
function appendDateToBlock(blockLines, today) {
  return blockLines.map((line) => {
    const m = line.match(TASK_RE);
    if (!m) return line;
    const checked = m[2] === "x" || m[2] === "X";
    if (!checked || DATE_RE.test(line)) return line;
    return line.replace(/\s*$/, "") + " \u2705 " + today;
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
  const numbered = lastLine.match(/^\s*(\d+)([.)])\s+/);
  const checkbox = lastLine.match(/^\s*[-*+]\s+\[[ xX]\]\s+/);
  const bullet = lastLine.match(/^\s*([-*+])\s+/);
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
  const buildMoved = (targetIndent, anchorLine) => {
    const style = resolveListStyle(opts.listStyle, anchorLine);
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
    const targetIndent = (_b = (_a = lines[insertAfter].match(/^\s*/)) == null ? void 0 : _a[0]) != null ? _b : "";
    const movedLines = buildMoved(targetIndent, lines[insertAfter]);
    for (let i = 0; i < lines.length; i++) {
      if (!movedSet.has(i)) result.push(lines[i]);
      if (i === insertAfter) result.push(...movedLines);
    }
  } else {
    for (let i = 0; i < lines.length; i++) {
      if (!movedSet.has(i)) result.push(lines[i]);
    }
    if (result.length > 0 && result[result.length - 1].trim() !== "") {
      result.push("");
    }
    result.push("### " + opts.doneHeading.trim());
    result.push("");
    result.push(...buildMoved("", ""));
  }
  return { text: result.join(eol), movedCount: blocks.length };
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
function isPathExcluded(filePath, excludedPaths) {
  const file = normalizePath(filePath);
  if (file.length === 0) return false;
  return excludedPaths.some((entry) => {
    const excluded = normalizePath(entry);
    if (excluded.length === 0) return false;
    return file === excluded || file.startsWith(excluded + "/");
  });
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
  settingAutoModeDesc: "Move fully completed tasks automatically as soon as they are checked (only when all of their sub-tasks are checked too).",
  settingHeadingName: "Done heading",
  settingHeadingDesc: "Name of the target heading that completed tasks are moved under.",
  settingDateName: "Append completion date",
  settingDateDesc: 'Appends "\u2705 YYYY-MM-DD" to every moved, checked line.',
  settingStyleName: "Task format",
  settingStyleDesc: "How moved tasks are written. Auto copies the last list item's marker and continues numbered lists.",
  styleAuto: "Auto (match last item)",
  styleNumbered: "Numbered (1.)",
  styleDash: "Dash (-)",
  styleStar: "Star (*)",
  stylePlus: "Plus (+)",
  styleCheckbox: "Keep checkbox (- [x])",
  settingExcludedName: "Excluded folders/files",
  settingExcludedDesc: "One vault path per line. Auto mode stays inactive in these folders (including subfolders) and files. Manual commands still work."
};
var de = {
  cmdMoveCompleted: "Erledigte Aufgaben nach Done verschieben",
  cmdMoveSelection: "Auswahl nach Done verschieben",
  noticeMoved: (count, heading) => `${count} Aufgabe(n) nach \u201E${heading}" verschoben.`,
  noticeAutoMoved: (count) => `${count} erledigte Aufgabe(n) automatisch verschoben.`,
  noticeNoCompleted: "Keine vollst\xE4ndig erledigten Aufgaben gefunden.",
  noticeNoSelection: "Keine Aufgaben in der Auswahl gefunden.",
  settingAutoModeName: "Auto-Modus",
  settingAutoModeDesc: "Vollst\xE4ndig erledigte Aufgaben automatisch verschieben, sobald sie abgehakt werden (nur wenn auch alle Unteraufgaben abgehakt sind).",
  settingHeadingName: "Done-\xDCberschrift",
  settingHeadingDesc: "Name der Ziel-\xDCberschrift, unter die erledigte Aufgaben verschoben werden.",
  settingDateName: "Erledigt-Datum anh\xE4ngen",
  settingDateDesc: 'H\xE4ngt "\u2705 JJJJ-MM-TT" an jede verschobene, abgehakte Zeile an.',
  settingStyleName: "Aufgabenformat",
  settingStyleDesc: "Wie verschobene Aufgaben geschrieben werden. Automatisch \xFCbernimmt das letzte Listensymbol und z\xE4hlt nummerierte Listen weiter.",
  styleAuto: "Automatisch (letzter Eintrag)",
  styleNumbered: "Nummeriert (1.)",
  styleDash: "Strich (-)",
  styleStar: "Stern (*)",
  stylePlus: "Plus (+)",
  styleCheckbox: "Checkbox behalten (- [x])",
  settingExcludedName: "Ausgeschlossene Ordner/Dateien",
  settingExcludedDesc: "Ein Vault-Pfad pro Zeile. Der Auto-Modus bleibt in diesen Ordnern (inklusive Unterordnern) und Dateien inaktiv. Manuelle Befehle funktionieren weiterhin."
};
var LANGUAGES = { en, de };
function getStrings(lang) {
  return LANGUAGES[lang];
}

// main.ts
var AUTO_MOVE_DEBOUNCE_MS = 400;
function detectLang() {
  const locale = (import_obsidian2.moment.locale() || "en").toLowerCase();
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
    this.autoTimer = null;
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
      this.app.workspace.on("editor-change", () => {
        if (this.settings.autoMode) this.scheduleAutoMove();
      })
    );
  }
  onunload() {
    if (this.autoTimer !== null) window.clearTimeout(this.autoTimer);
  }
  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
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
  scheduleAutoMove() {
    if (this.autoTimer !== null) window.clearTimeout(this.autoTimer);
    this.autoTimer = window.setTimeout(() => {
      var _a, _b;
      this.autoTimer = null;
      const view = this.app.workspace.getActiveViewOfType(import_obsidian2.MarkdownView);
      if (!view) return;
      if (isPathExcluded((_b = (_a = view.file) == null ? void 0 : _a.path) != null ? _b : "", this.settings.excludedPaths)) return;
      const editor = view.editor;
      const result = moveCompletedTasks(editor.getValue(), this.moveOptions());
      if (result.movedCount > 0) {
        this.applyResult(editor, result);
        new import_obsidian2.Notice(this.strings.noticeAutoMoved(result.movedCount));
      }
    }, AUTO_MOVE_DEBOUNCE_MS);
  }
  /** Writes the new text back and keeps the cursor at a sensible position. */
  applyResult(editor, result) {
    if (result.movedCount === 0) return;
    const cursor = editor.getCursor();
    editor.setValue(result.text);
    const line = Math.min(cursor.line, editor.lastLine());
    const ch = Math.min(cursor.ch, editor.getLine(line).length);
    editor.setCursor({ line, ch });
  }
};
