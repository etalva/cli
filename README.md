# Etalva CLI

[![Etalva CLI in PowerShell showing all 12 commands for creating, previewing, sharing and updating Classic themes](docs/etalva-cli.png)](docs/etalva-cli.png)

Build Classic storefront themes in your code editor, preview changes on your computer and share a temporary review link. Etalva CLI runs on Node.js 22 or later and has no third-party runtime dependencies.

[Theme guide](https://developer.etalva.com/themes) · [Development stores](https://developer.etalva.com/stores) · [Skeleton theme](https://github.com/etalva/skeleton-theme) · [Releases](https://github.com/etalva/cli/releases)

## Install

Install the current CLI from Etalva with npm.

```sh
npm install -g https://developer.etalva.com/cli/etalva-cli.tgz
etalva --version
```

For a pinned installation, use the package attached to a specific release.

```sh
npm install -g https://github.com/etalva/cli/releases/download/v0.5.0/etalva-cli-0.5.0.tgz
```

## Help and updates

Run `etalva` or `etalva help` to see the command list. Help works offline. Set `NO_COLOR=1` for uncolored output.

```sh
etalva update --check
etalva update
```

The first command only checks the version. The second shows the available release and asks before downloading and installing it globally with npm. Press Enter to decline. The CLI checks the package SHA-256 before installation. No store key is needed. Automated sessions never install updates.

If you have a version older than 0.4.0, repeat the npm installation above once. Restart running previews after updating.

## Preview your first store

1. Create a [development store](https://developer.etalva.com/stores). It comes with a starter theme, 18 products, four collections and a test bag.
2. Create a store key in Developer Studio. Copy the hostname without `https://`.
3. Replace the example hostname below with yours. Paste your key at the hidden prompt.

```sh
etalva theme preview --store dev-0123456789abcdef-alex.etalva.com
```

Open the `127.0.0.1` link on the same computer. The OS chooses a free local port. Keep the terminal running. Press Ctrl+C to close the private bridge.

On Windows, if Git Bash reports non-interactive use, run `etalva.cmd theme preview --store <hostname>` in PowerShell and paste the store key at the hidden prompt.

### Copy preview links in Developer Studio

Open your store in [Developer Studio](https://developer.etalva.com/stores). After updating the CLI, restart any running previews.

- **Local preview** updates when you run `theme preview` or `theme dev`. The CLI sends the local port and temporary path to Developer Studio every five seconds so the signed-in store owner can copy the URL. Open it on the computer running the CLI.
- **Tunnel** stays locked until you explicitly run `theme share`. Anyone with the shared link can see the preview. Only share it with trusted reviewers.

Both rows update automatically. If the CLI loses its connection, the last report expires after 15 seconds and disappears on the next refresh.

## Build a theme

```sh
etalva theme init my-shop
cd my-shop
etalva theme check
etalva theme dev --store dev-0123456789abcdef-alex.etalva.com
```

Edit `templates/index.html` or `assets/theme.css` and save. The watcher syncs valid changes to the development store and the browser refreshes automatically. Use a separate store if another developer is working on the same preview.

| Command | What it does |
| --- | --- |
| `etalva theme init DIR` | Copy the bundled starter into a new folder. |
| `etalva theme check` | Check the current theme offline. |
| `etalva theme pack` | Export a validated `etalva-theme.json` for a merchant to import in Studio. |
| `etalva theme info --store HOST` | Check your connection and active revision. |
| `etalva theme preview --store HOST` | View the current preview locally without uploading files. |
| `etalva theme dev --store HOST` | Sync local edits and open a private preview bridge. |
| `etalva theme share --store HOST` | Create a temporary read-only HTTPS link. |
| `etalva theme push --store HOST` | Save the current project as a restorable development version. |
| `etalva theme pull DIR --store HOST` | Recover the active preview into a new folder. |

Stop the watcher before pushing a milestone or restoring an earlier version. Developer Studio keeps the five most recent saved versions. Use Git for source history.

## Share a preview

Run `etalva theme share --store HOST` in another terminal. Anyone with the link can see the theme files, test catalog and subsequent changes. Share it only with trusted reviewers. Press Ctrl+C in the sharing terminal to revoke the link. If the connection drops, access expires within 15 seconds of the last heartbeat.

## Credentials

Store keys expire after 30 days. Replace or revoke them in Developer Studio. For automation, set `ETALVA_STORE` and inject `ETALVA_THEME_TOKEN` through a secret manager. Keep keys out of command arguments, Git, screenshots and theme files. Use sample data only.

## Run from source

```sh
git clone https://github.com/etalva/cli.git
cd cli
node etalva.mjs --help
node --test
```

Tests use temporary files, a loopback server and simulated API responses. No Etalva account is required.

## Build a Classic theme for a merchant

CLI 0.6.0 includes the [Classic builder slots](https://developer.etalva.com/themes#builder) for navigation, the editable homepage and the footer. Keep the page placeholder for published content pages. The check and pack commands catch duplicate and misplaced slots. Preview data is illustrative. Verify saved settings on a separate merchant store before handoff.

The starter includes a custom product spotlight, merchant-managed sections, menu and policy actions, two sample 3D viewers, product options, a test bag and payment labels. See the [Classic hook reference](https://developer.etalva.com/themes#actions).

Run `etalva theme pack` in the theme directory. Send the exported file to the shop owner for import in Studio → Settings → Classic store. Move an earlier export before packing again. Only the supported theme files are included. Keep private data out of those files. Pushing a preview never changes a live shop.
