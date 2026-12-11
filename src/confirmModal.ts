// A tiny yes/no modal used when a remote completion has no reliable timestamp.

import { App, Modal } from "obsidian";
import type { Strings } from "./i18n";

export function confirmInsert(
	app: App,
	strings: Strings,
	taskTitle: string,
	filePath: string
): Promise<boolean> {
	return new Promise((resolve) => {
		new ConfirmInsertModal(app, strings, taskTitle, filePath, resolve).open();
	});
}

class ConfirmInsertModal extends Modal {
	private settled = false;

	constructor(
		app: App,
		private strings: Strings,
		private taskTitle: string,
		private filePath: string,
		private resolve: (value: boolean) => void
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.createEl("h3", { text: this.strings.confirmTitle });
		contentEl.createEl("p", { text: this.strings.confirmBody(this.taskTitle, this.filePath) });

		const footer = contentEl.createDiv({ cls: "modal-button-container" });
		const yes = footer.createEl("button", { cls: "mod-cta", text: this.strings.confirmYes });
		yes.onclick = () => this.finish(true);
		const no = footer.createEl("button", { text: this.strings.confirmNo });
		no.onclick = () => this.finish(false);
	}

	onClose(): void {
		this.contentEl.empty();
		if (!this.settled) {
			this.settled = true;
			this.resolve(false);
		}
	}

	private finish(value: boolean): void {
		if (!this.settled) {
			this.settled = true;
			this.resolve(value);
		}
		this.close();
	}
}
