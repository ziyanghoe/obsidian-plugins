import { App, Modal, Notice, Plugin, PluginSettingTab, Setting } from "obsidian";
import { exec } from "child_process";
import { existsSync } from "fs";
import { join } from "path";
import { promisify } from "util";

const execAsync = promisify(exec);

interface GitHubSyncSettings {
	repoUrl: string;
	branch: string;
	accessToken: string;
	syncIntervalMinutes: number;
	pullIntervalSeconds: number;
}

const DEFAULT_SETTINGS: GitHubSyncSettings = {
	repoUrl: "",
	branch: "main",
	accessToken: "",
	syncIntervalMinutes: 5,
	pullIntervalSeconds: 30,
};

export default class GitHubSyncPlugin extends Plugin {
	settings: GitHubSyncSettings;
	private syncIntervalId: number | null = null;
	private pullIntervalId: number | null = null;

	async onload() {
		await this.loadSettings();
		this.addSettingTab(new GitHubSyncSettingTab(this.app, this));
		this.startSync();
		this.startPull();
	}

	onunload() {
		this.stopSync();
		this.stopPull();
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	startSync() {
		this.stopSync();
		const intervalMs = this.settings.syncIntervalMinutes * 60_000;
		this.syncIntervalId = window.setInterval(() => this.performSync(), intervalMs);
	}

	stopSync() {
		if (this.syncIntervalId !== null) {
			window.clearInterval(this.syncIntervalId);
			this.syncIntervalId = null;
		}
	}

	startPull() {
		this.stopPull();
		const intervalMs = this.settings.pullIntervalSeconds * 1_000;
		this.pullIntervalId = window.setInterval(() => this.performPull(), intervalMs);
	}

	stopPull() {
		if (this.pullIntervalId !== null) {
			window.clearInterval(this.pullIntervalId);
			this.pullIntervalId = null;
		}
	}

	async performPull() {
		const { repoUrl, branch, accessToken } = this.settings;
		if (!repoUrl || !branch || !accessToken) return;

		const vaultPath = (this.app.vault.adapter as any).getBasePath
			? (this.app.vault.adapter as any).getBasePath()
			: (this.app.vault.adapter as any).basePath;

		if (!existsSync(join(vaultPath, ".git"))) return;

		const authUrl = this.buildAuthUrl();
		const run = (cmd: string) => execAsync(cmd, { cwd: vaultPath });

		try {
			const { stdout: pullOut, stderr: pullErr } = await run(
				`git pull "${authUrl}" "${branch}" --no-rebase`
			);
			if ((pullOut + pullErr).includes("CONFLICT")) {
				new GitErrorModal(
					this.app,
					"GitHub Sync — Merge Conflict",
					"Merge conflicts were detected during pull. Sync has been paused. Resolve the conflicts manually in your git client, then re-enable the plugin."
				).open();
				this.stopSync();
				this.stopPull();
			}
		} catch (err: any) {
			const output: string = (err.stdout ?? "") + (err.stderr ?? "");
			if (output.includes("CONFLICT")) {
				new GitErrorModal(
					this.app,
					"GitHub Sync — Merge Conflict",
					"Merge conflicts were detected during pull. Sync has been paused. Resolve the conflicts manually in your git client, then re-enable the plugin."
				).open();
				this.stopSync();
				this.stopPull();
			}
			// Other pull errors (e.g. offline) — silently skip until next interval
		}
	}

	private buildAuthUrl(): string {
		const { repoUrl, accessToken } = this.settings;
		// Strip any existing credentials and inject PAT
		const url = new URL(repoUrl.trim().replace(/\.git$/, "") + ".git");
		url.username = accessToken;
		url.password = "";
		return url.toString();
	}

	async performSync() {
		const { repoUrl, branch, accessToken } = this.settings;

		if (!repoUrl || !branch || !accessToken) {
			new Notice("GitHub Sync: Please configure repo URL, branch, and access token in settings.");
			return;
		}

		const vaultPath = (this.app.vault.adapter as any).getBasePath
			? (this.app.vault.adapter as any).getBasePath()
			: (this.app.vault.adapter as any).basePath;

		if (!existsSync(join(vaultPath, ".git"))) {
			new GitErrorModal(
				this.app,
				"GitHub Sync — Not a git repository",
				"Your vault folder is not a git repository. Run 'git init' in your vault folder first, then re-enable the plugin."
			).open();
			this.stopSync();
			return;
		}

		const authUrl = this.buildAuthUrl();
		const run = (cmd: string) => execAsync(cmd, { cwd: vaultPath });

		try {
			await run("git add .");

			const { stdout: status } = await run("git status --porcelain");
			if (!status.trim()) {
				return;
			}

			try {
				const { stdout: pullOut, stderr: pullErr } = await run(
					`git pull "${authUrl}" "${branch}" --no-rebase`
				);
				const combined = pullOut + pullErr;
				if (combined.includes("CONFLICT")) {
					new GitErrorModal(
						this.app,
						"GitHub Sync — Merge Conflict",
						"Merge conflicts were detected. Sync has been paused. Resolve the conflicts manually in your git client, then re-enable the plugin."
					).open();
					this.stopSync();
					return;
				}
			} catch (pullErr: any) {
				const output: string = (pullErr.stdout ?? "") + (pullErr.stderr ?? "");
				if (output.includes("CONFLICT")) {
					new GitErrorModal(
						this.app,
						"GitHub Sync — Merge Conflict",
						"Merge conflicts were detected. Sync has been paused. Resolve the conflicts manually in your git client, then re-enable the plugin."
					).open();
					this.stopSync();
					return;
				}
				// Non-conflict pull errors (e.g. no upstream yet) — proceed to push
			}

			const timestamp = new Date().toISOString();
			await run(`git commit -m "vault backup: ${timestamp}"`);

			try {
				await run(`git push "${authUrl}" "${branch}"`);
				await run(`git pull "${authUrl}" "${branch}" --no-rebase`);
			} catch (pushErr: any) {
				const safeMsg = ((pushErr.stderr ?? "") as string).replace(
					new RegExp(accessToken, "g"),
					"***"
				);
				new GitErrorModal(this.app, "GitHub Sync — Push Failed", safeMsg).open();
			}
		} catch (err: any) {
			const safeMsg = ((err.message ?? "") as string).replace(
				new RegExp(accessToken, "g"),
				"***"
			);
			new GitErrorModal(this.app, "GitHub Sync — Error", safeMsg).open();
		}
	}
}

class GitErrorModal extends Modal {
	private title: string;
	private message: string;

	constructor(app: App, title: string, message: string) {
		super(app);
		this.title = title;
		this.message = message;
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.createEl("h2", { text: this.title });
		contentEl.createEl("p", { text: this.message });
		const btn = contentEl.createEl("button", { text: "Dismiss" });
		btn.addEventListener("click", () => this.close());
	}

	onClose() {
		this.contentEl.empty();
	}
}

class GitHubSyncSettingTab extends PluginSettingTab {
	plugin: GitHubSyncPlugin;

	constructor(app: App, plugin: GitHubSyncPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl)
			.setName("GitHub repo URL")
			.setDesc("HTTPS URL of the GitHub repository (e.g. https://github.com/user/repo)")
			.addText((text) =>
				text
					.setPlaceholder("https://github.com/user/repo")
					.setValue(this.plugin.settings.repoUrl)
					.onChange(async (value) => {
						this.plugin.settings.repoUrl = value.trim();
						await this.plugin.saveSettings();
						this.plugin.startSync();
					})
			);

		new Setting(containerEl)
			.setName("Branch")
			.setDesc("Branch to push to")
			.addText((text) =>
				text
					.setPlaceholder("main")
					.setValue(this.plugin.settings.branch)
					.onChange(async (value) => {
						this.plugin.settings.branch = value.trim();
						await this.plugin.saveSettings();
						this.plugin.startSync();
					})
			);

		new Setting(containerEl)
			.setName("Access token")
			.setDesc("GitHub personal access token with repo write permission")
			.addText((text) => {
				text
					.setPlaceholder("ghp_...")
					.setValue(this.plugin.settings.accessToken)
					.onChange(async (value) => {
						this.plugin.settings.accessToken = value.trim();
						await this.plugin.saveSettings();
						this.plugin.startSync();
					});
				text.inputEl.type = "password";
			});

		new Setting(containerEl)
			.setName("Sync interval (minutes)")
			.setDesc("How often to commit and push changes. Minimum 1 minute.")
			.addText((text) =>
				text
					.setPlaceholder("5")
					.setValue(String(this.plugin.settings.syncIntervalMinutes))
					.onChange(async (value) => {
						const parsed = parseInt(value, 10);
						if (!isNaN(parsed) && parsed >= 1) {
							this.plugin.settings.syncIntervalMinutes = parsed;
							await this.plugin.saveSettings();
							this.plugin.startSync();
						}
					})
			);

		new Setting(containerEl)
			.setName("Pull interval (seconds)")
			.setDesc("How often to pull the latest changes from origin. Minimum 10 seconds.")
			.addText((text) =>
				text
					.setPlaceholder("30")
					.setValue(String(this.plugin.settings.pullIntervalSeconds))
					.onChange(async (value) => {
						const parsed = parseInt(value, 10);
						if (!isNaN(parsed) && parsed >= 10) {
							this.plugin.settings.pullIntervalSeconds = parsed;
							await this.plugin.saveSettings();
							this.plugin.startPull();
						}
					})
			);
	}
}
