# Etalva Skeleton Theme

Fieldwork is a small, responsive starting point for Classic storefront development on Etalva. Fork or clone it, replace the markup and styles in your editor, and preview it with an isolated test catalog.

## Quick start

1. Install Node.js 22 or later and create a [developer account and store](https://developer.etalva.com/stores).
2. Create a CLI key for that store. Keep it outside this directory.
3. Run these commands from your clone, replacing the sample hostname with yours. Paste the key at the hidden prompt.

```sh
npm install -g https://developer.etalva.com/cli/etalva-cli.tgz
etalva theme check
etalva theme dev --store dev-0123456789abcdef-alex.etalva.com
```

Open the private localhost URL, edit a template and save. Stop watching with Ctrl+C. Run `etalva theme push --store YOUR_HOST` to save a restorable version in the development store. For a fresh copy without Git, run `etalva theme init my-shop` from a parent directory.

Each store starts with 18 products and four collections. Use `etalva theme preview --store YOUR_HOST` to view it locally without uploading anything. To let a reviewer see the current theme and catalog, run `etalva theme share --store YOUR_HOST` in another terminal and share the temporary HTTPS link. Ctrl+C closes the tunnel. If disconnected, the link expires within 15 seconds of the last heartbeat.

## Files

- `theme.json` identifies the theme and format version.
- `layout/theme.html` wraps the page slot with navigation and a footer.
- `templates/` contains the home, collection, product and bag views.
- `snippets/card.html` renders a single product inside a loop.
- `assets/theme.css` controls the full responsive design.

See the [theme authoring guide](https://developer.etalva.com/themes) for available data, reusable sections, safe markup, limits and troubleshooting. This preview uses sample data only. It cannot publish to a merchant, charge a card or run arbitrary scripts. Never put private information in a theme or test catalog.
