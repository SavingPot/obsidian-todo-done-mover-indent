import { App, PluginSettingTab, Setting } from "obsidian";
import type DoneMoverPlugin from "../main";
import type { ListStyle, PathMode } from "./types";
import { normalizeDayStartHour } from "./dates";

export class DoneMoverSettingTab extends PluginSettingTab {
	plugin: DoneMoverPlugin;

	constructor(app: App, plugin: DoneMoverPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		const s = this.plugin.strings;
		containerEl.empty();

		new Setting(containerEl)
			.setName(s.settingAutoModeName)
			.setDesc(s.settingAutoModeDesc)
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.autoMode).onChange(async (value) => {
					this.plugin.settings.autoMode = value;
					await this.plugin.saveSettings();
				})
			);

		new Setting(containerEl)
			.setName(s.settingHeadingName)
			.setDesc(s.settingHeadingDesc)
			.addText((text) =>
				text
					.setPlaceholder("Done")
					.setValue(this.plugin.settings.doneHeading)
					.onChange(async (value) => {
						this.plugin.settings.doneHeading = value.trim() || "Done";
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName(s.settingDateName)
			.setDesc(s.settingDateDesc)
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.appendCompletionDate)
					.onChange(async (value) => {
						this.plugin.settings.appendCompletionDate = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName(s.settingStyleName)
			.setDesc(s.settingStyleDesc)
			.addDropdown((dropdown) =>
				dropdown
					.addOption("auto", s.styleAuto)
					.addOption("numbered", s.styleNumbered)
					.addOption("dash", s.styleDash)
					.addOption("star", s.styleStar)
					.addOption("plus", s.stylePlus)
					.addOption("checkbox", s.styleCheckbox)
					.setValue(this.plugin.settings.listStyle)
					.onChange(async (value) => {
						this.plugin.settings.listStyle = value as ListStyle;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName(s.settingPathModeName)
			.setDesc(s.settingPathModeDesc)
			.addDropdown((dropdown) =>
				dropdown
					.addOption("blacklist", s.pathModeBlacklist)
					.addOption("whitelist", s.pathModeWhitelist)
					.setValue(this.plugin.settings.pathMode)
					.onChange(async (value) => {
						this.plugin.settings.pathMode = value as PathMode;
						await this.plugin.saveSettings();
						this.display();
					})
			);

		new Setting(containerEl)
			.setName(s.settingPathsName)
			.setDesc(s.settingPathsDesc)
			.addTextArea((text) => {
				text
					.setPlaceholder(
						this.plugin.settings.pathMode === "whitelist"
							? "01日记\nInbox"
							: "Templates\nArchiv/2025\nDaily/Scratch.md"
					)
					.setValue(this.plugin.settings.paths.join("\n"))
					.onChange(async (value) => {
						this.plugin.settings.paths = value
							.split("\n")
							.map((line) => line.trim())
							.filter((line) => line.length > 0);
						await this.plugin.saveSettings();
					});
				text.inputEl.rows = 6;
			});

		new Setting(containerEl)
			.setName(s.settingIntegrationName)
			.setDesc(s.settingIntegrationDesc)
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.didaIntegration)
					.onChange(async (value) => {
						this.plugin.settings.didaIntegration = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName(s.settingDayStartName)
			.setDesc(s.settingDayStartDesc)
			.addText((text) =>
				text
					.setPlaceholder("3")
					.setValue(String(this.plugin.settings.dayStartHour))
					.onChange(async (value) => {
						this.plugin.settings.dayStartHour = normalizeDayStartHour(value);
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName(s.settingKeepViewportName)
			.setDesc(s.settingKeepViewportDesc)
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.keepViewport)
					.onChange(async (value) => {
						this.plugin.settings.keepViewport = value;
						await this.plugin.saveSettings();
					})
			);
	}
}
