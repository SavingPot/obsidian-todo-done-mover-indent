// UI string localization. English is the default; Chinese and German are
// used when Obsidian's interface language is Chinese or German.

export type Lang = "en" | "zh" | "de";

export interface Strings {
	cmdMoveCompleted: string;
	cmdMoveSelection: string;
	noticeMoved: (count: number, heading: string) => string;
	noticeAutoMoved: (count: number) => string;
	noticeNoCompleted: string;
	noticeNoSelection: string;
	settingAutoModeName: string;
	settingAutoModeDesc: string;
	settingHeadingName: string;
	settingHeadingDesc: string;
	settingDateName: string;
	settingDateDesc: string;
	settingStyleName: string;
	settingStyleDesc: string;
	styleAuto: string;
	styleNumbered: string;
	styleDash: string;
	styleStar: string;
	stylePlus: string;
	styleCheckbox: string;
	settingPathModeName: string;
	settingPathModeDesc: string;
	pathModeBlacklist: string;
	pathModeWhitelist: string;
	settingPathsName: string;
	settingPathsDesc: string;
	settingIntegrationName: string;
	settingIntegrationDesc: string;
	settingDayStartName: string;
	settingDayStartDesc: string;
	settingKeepViewportName: string;
	settingKeepViewportDesc: string;
	confirmTitle: string;
	confirmBody: (task: string, file: string) => string;
	confirmYes: string;
	confirmNo: string;
	noticeInserted: (heading: string) => string;
	noticeRemoved: (heading: string) => string;
	noticeTargetMissing: string;
}

const en: Strings = {
	cmdMoveCompleted: "Move completed tasks to Done",
	cmdMoveSelection: "Move selection to Done",
	noticeMoved: (count, heading) => `Moved ${count} task(s) to "${heading}".`,
	noticeAutoMoved: (count) => `Automatically moved ${count} completed task(s).`,
	noticeNoCompleted: "No fully completed tasks found.",
	noticeNoSelection: "No tasks found in the selection.",
	settingAutoModeName: "Auto mode",
	settingAutoModeDesc:
		"Move fully completed tasks the moment their checkbox is checked " +
		"(only when all of their sub-tasks are checked too).",
	settingHeadingName: "Done heading",
	settingHeadingDesc:
		"Name of the target heading that completed tasks are moved under.",
	settingDateName: "Append completion date",
	settingDateDesc: 'Appends "✅ YYYY-MM-DD" to every moved, checked line.',
	settingStyleName: "Task format",
	settingStyleDesc:
		"How moved tasks are written. Auto copies the last list item's marker " +
		"and continues numbered lists.",
	styleAuto: "Auto (match last item)",
	styleNumbered: "Numbered (1.)",
	styleDash: "Dash (-)",
	styleStar: "Star (*)",
	stylePlus: "Plus (+)",
	styleCheckbox: "Keep checkbox (- [x])",
	settingPathModeName: "Path filter mode",
	settingPathModeDesc:
		"Blacklist: auto mode skips the listed paths. " +
		"Whitelist: auto mode only runs in the listed paths.",
	pathModeBlacklist: "Blacklist (skip these)",
	pathModeWhitelist: "Whitelist (only these)",
	settingPathsName: "Folders/files",
	settingPathsDesc:
		"One vault path per line. Blacklist mode skips these paths (including " +
		"subfolders); whitelist mode only moves tasks inside them (an empty " +
		"whitelist moves nothing). Manual commands still work.",
	settingIntegrationName: "DidaSync integration",
	settingIntegrationDesc:
		"Copy tasks completed in DidaSync into the Done section, and remove " +
		"them again when the task is un-completed.",
	settingDayStartName: "Day start hour",
	settingDayStartDesc:
		"Times before this hour count as the previous day (0–23). 3 means " +
		"anything before 03:00 belongs to yesterday's daily note.",
	settingKeepViewportName: "Keep the viewport in place",
	settingKeepViewportDesc:
		"Keep the current view (scroll position) unchanged when a task is " +
		"moved into or out of the Done section.",
	confirmTitle: "Copy completed task?",
	confirmBody: (task, file) =>
		`DidaSync reports "${task}" as completed, but the completion time is ` +
		`unknown. Add it to the Done section of "${file}"?`,
	confirmYes: "Add to DoneList",
	confirmNo: "Skip",
	noticeInserted: (heading) => `Added a completed task to "${heading}".`,
	noticeRemoved: (heading) => `Removed a task from "${heading}".`,
	noticeTargetMissing: "Could not find or create the target daily note.",
};

const zh: Strings = {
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
	settingStyleDesc:
		"移动后任务的写法。自动 = 跟随最后一条列表项的标记，编号列表会接着往下数。",
	styleAuto: "自动（跟随最后一条）",
	styleNumbered: "编号（1.）",
	styleDash: "短横线（-）",
	styleStar: "星号（*）",
	stylePlus: "加号（+）",
	styleCheckbox: "保留勾选框（- [x]）",
	settingPathModeName: "路径过滤模式",
	settingPathModeDesc:
		"黑名单：自动模式跳过列表中的路径。白名单：自动模式只在列表中的路径生效。",
	pathModeBlacklist: "黑名单（跳过这些）",
	pathModeWhitelist: "白名单（只处理这些）",
	settingPathsName: "目录 / 文件",
	settingPathsDesc:
		"每行一个 vault 路径。黑名单模式下这些路径（含子目录）不自动移动；" +
		"白名单模式下只在这些路径里自动移动（白名单为空时不会自动移动）。" +
		"手动命令仍然可用。",
	settingIntegrationName: "DidaSync 联动",
	settingIntegrationDesc:
		"把在 DidaSync 里完成的任务复制到 Done 区；在 DidaSync 里取消完成时，" +
		"再把对应条目删掉。",
	settingDayStartName: "几点算第二天",
	settingDayStartDesc:
		"早于该小时的时间算作前一天（0–23）。默认 3，表示超过 03:00 才会被当成第二天。",
	settingKeepViewportName: "保持视口不动",
	settingKeepViewportDesc:
		"任务移入 / 移出 Done 区时，保持当前画面（滚动位置）不变，" +
		"不跳到改动的行。",
	confirmTitle: "复制这个已完成任务？",
	confirmBody: (task, file) =>
		`DidaSync 报告「${task}」已完成，但不知道完成时间。要写入「${file}」的 DoneList 吗？`,
	confirmYes: "写入 DoneList",
	confirmNo: "跳过",
	noticeInserted: (heading) => `已向「${heading}」写入一条已完成任务。`,
	noticeRemoved: (heading) => `已从「${heading}」删除任务。`,
	noticeTargetMissing: "找不到、也无法创建目标日记。",
};

const de: Strings = {
	cmdMoveCompleted: "Erledigte Aufgaben nach Done verschieben",
	cmdMoveSelection: "Auswahl nach Done verschieben",
	noticeMoved: (count, heading) => `${count} Aufgabe(n) nach „${heading}" verschoben.`,
	noticeAutoMoved: (count) => `${count} erledigte Aufgabe(n) automatisch verschoben.`,
	noticeNoCompleted: "Keine vollständig erledigten Aufgaben gefunden.",
	noticeNoSelection: "Keine Aufgaben in der Auswahl gefunden.",
	settingAutoModeName: "Auto-Modus",
	settingAutoModeDesc:
		"Vollständig erledigte Aufgaben sofort beim Abhaken verschieben " +
		"(nur wenn auch alle Unteraufgaben abgehakt sind).",
	settingHeadingName: "Done-Überschrift",
	settingHeadingDesc:
		"Name der Ziel-Überschrift, unter die erledigte Aufgaben verschoben werden.",
	settingDateName: "Erledigt-Datum anhängen",
	settingDateDesc: 'Hängt "✅ JJJJ-MM-TT" an jede verschobene, abgehakte Zeile an.',
	settingStyleName: "Aufgabenformat",
	settingStyleDesc:
		"Wie verschobene Aufgaben geschrieben werden. Automatisch übernimmt das " +
		"letzte Listensymbol und zählt nummerierte Listen weiter.",
	styleAuto: "Automatisch (letzter Eintrag)",
	styleNumbered: "Nummeriert (1.)",
	styleDash: "Strich (-)",
	styleStar: "Stern (*)",
	stylePlus: "Plus (+)",
	styleCheckbox: "Checkbox behalten (- [x])",
	settingPathModeName: "Pfadfilter-Modus",
	settingPathModeDesc:
		"Blacklist: Der Auto-Modus überspringt die gelisteten Pfade. " +
		"Whitelist: Der Auto-Modus läuft nur in den gelisteten Pfaden.",
	pathModeBlacklist: "Blacklist (diese überspringen)",
	pathModeWhitelist: "Whitelist (nur diese)",
	settingPathsName: "Ordner/Dateien",
	settingPathsDesc:
		"Ein Vault-Pfad pro Zeile. Blacklist überspringt diese Pfade (inklusive " +
		"Unterordner); Whitelist verschiebt nur innerhalb dieser Pfade (eine leere " +
		"Whitelist verschiebt nichts). Manuelle Befehle funktionieren weiterhin.",
	settingIntegrationName: "DidaSync-Integration",
	settingIntegrationDesc:
		"Kopiert in DidaSync erledigte Aufgaben in den Done-Bereich und entfernt " +
		"sie wieder, wenn die Aufgabe zurückgesetzt wird.",
	settingDayStartName: "Tagesbeginn (Stunde)",
	settingDayStartDesc:
		"Zeiten vor dieser Stunde zählen zum Vortag (0–23). 3 bedeutet: vor " +
		"03:00 gehört alles zum gestrigen Tagesnotiz.",
	settingKeepViewportName: "Ansicht nicht verschieben",
	settingKeepViewportDesc:
		"Die aktuelle Ansicht (Scrollposition) unverändert lassen, wenn eine " +
		"Aufgabe in den Done-Bereich verschoben oder daraus entfernt wird.",
	confirmTitle: "Erledigte Aufgabe kopieren?",
	confirmBody: (task, file) =>
		`DidaSync meldet "${task}" als erledigt, aber der Erledigungszeitpunkt ist ` +
		`unbekannt. In den Done-Bereich von "${file}" einfügen?`,
	confirmYes: "In DoneList einfügen",
	confirmNo: "Überspringen",
	noticeInserted: (heading) => `Eine erledigte Aufgabe zu „${heading}" hinzugefügt.`,
	noticeRemoved: (heading) => `Eine Aufgabe aus „${heading}" entfernt.`,
	noticeTargetMissing: "Ziel-Tagesnotiz konnte nicht gefunden oder erstellt werden.",
};

const LANGUAGES: Record<Lang, Strings> = { en, zh, de };

/** Returns the UI strings for the given language. */
export function getStrings(lang: Lang): Strings {
	return LANGUAGES[lang];
}
