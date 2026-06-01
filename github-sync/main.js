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
  default: () => GitHubSyncPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");
var import_child_process = require("child_process");
var import_fs = require("fs");
var import_path = require("path");
var import_util = require("util");
var execAsync = (0, import_util.promisify)(import_child_process.exec);
var DEFAULT_SETTINGS = {
  repoUrl: "",
  branch: "main",
  accessToken: "",
  syncIntervalMinutes: 5
};
var GitHubSyncPlugin = class extends import_obsidian.Plugin {
  constructor() {
    super(...arguments);
    this.syncIntervalId = null;
  }
  async onload() {
    await this.loadSettings();
    this.addSettingTab(new GitHubSyncSettingTab(this.app, this));
    this.startSync();
  }
  onunload() {
    this.stopSync();
  }
  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  startSync() {
    this.stopSync();
    const intervalMs = this.settings.syncIntervalMinutes * 6e4;
    this.syncIntervalId = window.setInterval(() => this.performSync(), intervalMs);
  }
  stopSync() {
    if (this.syncIntervalId !== null) {
      window.clearInterval(this.syncIntervalId);
      this.syncIntervalId = null;
    }
  }
  buildAuthUrl() {
    const { repoUrl, accessToken } = this.settings;
    const url = new URL(repoUrl.trim().replace(/\.git$/, "") + ".git");
    url.username = accessToken;
    url.password = "";
    return url.toString();
  }
  async performSync() {
    var _a, _b, _c, _d;
    const { repoUrl, branch, accessToken } = this.settings;
    if (!repoUrl || !branch || !accessToken) {
      new import_obsidian.Notice("GitHub Sync: Please configure repo URL, branch, and access token in settings.");
      return;
    }
    const vaultPath = this.app.vault.adapter.getBasePath ? this.app.vault.adapter.getBasePath() : this.app.vault.adapter.basePath;
    if (!(0, import_fs.existsSync)((0, import_path.join)(vaultPath, ".git"))) {
      new import_obsidian.Notice("GitHub Sync: Vault is not a git repository. Run 'git init' in your vault folder first.");
      this.stopSync();
      return;
    }
    const authUrl = this.buildAuthUrl();
    const run = (cmd) => execAsync(cmd, { cwd: vaultPath });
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
          new import_obsidian.Notice(
            "GitHub Sync paused \u2014 merge conflicts detected. Resolve manually in your git client, then re-enable the plugin."
          );
          this.stopSync();
          return;
        }
      } catch (pullErr) {
        const output = ((_a = pullErr.stdout) != null ? _a : "") + ((_b = pullErr.stderr) != null ? _b : "");
        if (output.includes("CONFLICT")) {
          new import_obsidian.Notice(
            "GitHub Sync paused \u2014 merge conflicts detected. Resolve manually in your git client, then re-enable the plugin."
          );
          this.stopSync();
          return;
        }
      }
      const timestamp = (/* @__PURE__ */ new Date()).toISOString();
      await run(`git commit -m "vault backup: ${timestamp}"`);
      try {
        await run(`git push "${authUrl}" "${branch}"`);
      } catch (pushErr) {
        const safeMsg = ((_c = pushErr.stderr) != null ? _c : "").replace(
          new RegExp(accessToken, "g"),
          "***"
        );
        new import_obsidian.Notice(`GitHub Sync: Push failed \u2014 ${safeMsg}`);
      }
    } catch (err) {
      const safeMsg = ((_d = err.message) != null ? _d : "").replace(
        new RegExp(accessToken, "g"),
        "***"
      );
      new import_obsidian.Notice(`GitHub Sync error: ${safeMsg}`);
    }
  }
};
var GitHubSyncSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    new import_obsidian.Setting(containerEl).setName("GitHub repo URL").setDesc("HTTPS URL of the GitHub repository (e.g. https://github.com/user/repo)").addText(
      (text) => text.setPlaceholder("https://github.com/user/repo").setValue(this.plugin.settings.repoUrl).onChange(async (value) => {
        this.plugin.settings.repoUrl = value.trim();
        await this.plugin.saveSettings();
        this.plugin.startSync();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Branch").setDesc("Branch to push to").addText(
      (text) => text.setPlaceholder("main").setValue(this.plugin.settings.branch).onChange(async (value) => {
        this.plugin.settings.branch = value.trim();
        await this.plugin.saveSettings();
        this.plugin.startSync();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Access token").setDesc("GitHub personal access token with repo write permission").addText((text) => {
      text.setPlaceholder("ghp_...").setValue(this.plugin.settings.accessToken).onChange(async (value) => {
        this.plugin.settings.accessToken = value.trim();
        await this.plugin.saveSettings();
        this.plugin.startSync();
      });
      text.inputEl.type = "password";
    });
    new import_obsidian.Setting(containerEl).setName("Sync interval (minutes)").setDesc("How often to sync. Minimum 1 minute.").addText(
      (text) => text.setPlaceholder("5").setValue(String(this.plugin.settings.syncIntervalMinutes)).onChange(async (value) => {
        const parsed = parseInt(value, 10);
        if (!isNaN(parsed) && parsed >= 1) {
          this.plugin.settings.syncIntervalMinutes = parsed;
          await this.plugin.saveSettings();
          this.plugin.startSync();
        }
      })
    );
  }
};
