## Github Plugin
# Github Plugin

## Status
Done

## Goal
To push to github periodically for the current obsidian vault

---

## Requirements

### Functional
- [x] The obsidian vault is pushed to github on a configurable interval (default 5 minutes)
- [x] Auto pull the latest from github before push
- [x] Show a notice if there are merge conflicts; sync pauses until the user resolves them manually and re-enables the plugin
- [x] If there are no staged changes then no commit or push is performed
- [x] The path to push is the current vault path
### Input
- [x] Github repo URL
- [x] Branch name
- [x] Github access token
- [x] Sync interval in minutes (configurable, default 5)

### Non-functional
- Access token is stored via Obsidian's plugin data API and masked in password input
- Token is never logged; scrubbed from error messages shown to the user
- Plugin is desktop-only (`isDesktopOnly: true` in manifest)

---
