# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

This repository is for developing Obsidian plugins. It is currently being set up — no plugin code exists yet.

## Typical Obsidian Plugin Project Structure

Each plugin in this monorepo should be a self-contained directory with its own `package.json`. The standard Obsidian plugin scaffold looks like:

```
<plugin-name>/
  main.ts          # Entry point — exports a class extending Plugin
  manifest.json    # Plugin metadata (id, name, version, minAppVersion)
  styles.css       # Optional CSS
  package.json
  tsconfig.json
  esbuild.config.mjs  # or rollup.config.js
```

## Common Commands (per plugin directory)

```sh
npm install          # Install dependencies
npm run dev          # Watch mode — rebuilds on save, outputs main.js
npm run build        # Production build
```

## Architecture Notes

- Obsidian plugins are TypeScript compiled to a single `main.js` bundle.
- The `Plugin` class lifecycle: `onload()` runs on enable, `onunload()` on disable.
- Settings are persisted via `this.loadData()` / `this.saveData()` — these store JSON in the plugin's data directory.
- UI components use Obsidian's `Modal`, `ItemView`, `PluginSettingTab` classes rather than raw DOM frameworks.
- Hot-reload during development: copy `main.js` (and `styles.css` if present) into the vault's `.obsidian/plugins/<plugin-id>/` directory.
- The build script should create a new build folder and put all the files need to be copy to obsidian vault, so that we can easily copy the whole folder to obsidian vault without worrying about missing files.
- if there is adhoc update, also update the spec files

## Specs
All feature specs and architecture docs are in `/specs`.
Read the relevant spec before writing or modifying code in that area.
When implementing a feature, update the corresponding spec if behaviour changes.
Read the architecture file before making significant changes to the code structure or design.
If status is to do then the spec need to be implemented, if is draft then don't need to do.
update the status to done when the feature is implemented and tested.

## Dev steps
1. Start with plan mode and identify any gap or critical edge cases need to be clarify
2. Start the work with auto mode
3. For each feature create one subfolder from the root
4. Create a readme file for each feature:
   - High level of how to use the plugin, available config
