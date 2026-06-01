# Obsidian Plugins

A monorepo of Obsidian plugins by Hoe Zi Yang. Each plugin lives in its own subdirectory with an independent build setup.

## Plugins

| Plugin | Description |
|--------|-------------|
| [github-sync](./github-sync) | Periodically commits and pushes your vault to a GitHub repository |

---

## Using a Plugin in Obsidian

### Prerequisites

- [Node.js](https://nodejs.org/) (v16+)
- npm
- [Obsidian](https://obsidian.md/) desktop app (these plugins are desktop-only)

### Build steps

1. **Clone this repository**

   ```sh
   git clone https://github.com/your-username/obsidian-plugins.git
   cd obsidian-plugins
   ```

2. **Navigate to the plugin directory**

   ```sh
   cd github-sync
   ```

3. **Install dependencies**

   ```sh
   npm install
   ```

4. **Build the plugin**

   ```sh
   npm run build
   ```

   This produces a `dist/` folder containing everything the plugin needs:

   ```
   github-sync/dist/
     main.js
     manifest.json
     styles.css   ← only if the plugin has one
   ```

### Install into Obsidian

5. **Copy the `dist/` folder into your vault**

   Copy the entire `dist/` folder to your vault's plugin directory and rename it to match the plugin id:

   ```sh
   cp -r dist "<your-vault>/.obsidian/plugins/github-sync"
   ```

   On Windows (PowerShell):

   ```powershell
   Copy-Item -Recurse dist "<your-vault>\.obsidian\plugins\github-sync"
   ```

8. **Enable the plugin in Obsidian**

   - Open Obsidian and go to **Settings → Community plugins**
   - Turn off **Safe mode** if prompted
   - Click **Reload plugins**, then find **GitHub Sync** in the list
   - Toggle it on

### Development mode (hot-reload)

Instead of rebuilding manually, run the dev watcher and point it at your vault:

```sh
npm run dev
```

Each time you save a `.ts` file, `main.js` is rebuilt automatically. Copy the updated `main.js` to your vault's plugin folder (or symlink it) to pick up changes without restarting Obsidian.

---

## GitHub Sync — Plugin Configuration

After enabling the plugin, open **Settings → GitHub Sync** and fill in:

| Field | Description |
|-------|-------------|
| **Repository URL** | Full HTTPS URL of your GitHub repo, e.g. `https://github.com/you/my-vault` |
| **Branch** | Branch to push to, e.g. `main` |
| **Access token** | A [GitHub personal access token](https://github.com/settings/tokens) with `repo` scope |
| **Sync interval** | How often to sync, in minutes (default: 5) |

The plugin will automatically pull the latest changes before each push. If a merge conflict is detected, sync pauses and a notice is shown — resolve the conflict manually in the vault folder, then re-enable the plugin to resume.
