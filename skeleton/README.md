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

## Keep the Classic builder connected

Use the [builder reference](https://developer.etalva.com/themes#builder) and CLI 0.6.0 with theme format 1. Keep each of these hooks once, at the top level of its template or inside an unconditional container.

| File | Hook | What a merchant controls |
| --- | --- | --- |
| `layout/theme.html` | `<template data-slot="navigation"></template>` | Automatic categories, ordered links, groups and published destinations |
| `layout/theme.html` | `<template data-page></template>` | Current home, collection, product, cart or published content page |
| `layout/theme.html` | `<template data-slot="footer"></template>` | Menu, store message, website, shipping and returns, blog, contact, social profiles, policies and payment badges |
| `templates/index.html` | `<template data-slot="home"></template>` | Banner and buttons, category tiles, section order, responsive grid, filters and grid visibility |
| `templates/product.html` | `<template data-slot="options"></template>` | Available product variants |

Keep the starter’s sample markup **inside** the navigation, home and footer templates for the CLI preview. A merchant store fills those slots with live components instead. Place theme-owned content that should always appear outside those slots. Use `data-slot="before"` and `data-slot="after"` around the sample catalog. In the live home slot Etalva follows the saved reading order and renders declared variants from their section files. Avoid duplicating a hard-coded banner or catalog.

Use `[data-classic-slot="home"]`, `[data-classic-slot="navigation"]`, `[data-classic-slot="content"]` and `[data-classic-slot="footer"]` for scoped styling. Respect `--classic-width` and `--classic-inset`. Avoid global image dimensions and high-specificity rules that overwrite Studio’s per-section spacing, colors, alignment, columns and image sizing.

Read `page.type`, `page.title` on content pages, `features.home`, `features.content` and `features.builder` (live components). Loop over `pages` for published `title` and `url`, or `navigation.header` and `navigation.footer` for `label`, `url`, `group` and `location`. Shopping links use `customer.website`, `customer.shipping`, `customer.returns` and `customer.email`. Use the supplied links instead of constructing paths. Templates never receive editable page HTML or draft records.

After packing, test on a separate merchant store. In Classic store design, move the banner, tiles, products and a rich section. Edit text, images, columns, buttons and product views. Check inline and standalone models, controls, angle and rotation on an eligible plan. Test a published page, a hidden draft, grouped menus, payment logos, search, variants, bag, checkout handoff and reset on desktop and phone. Sample data cannot verify a merchant’s plan or saved settings.

## Merchant handoff and Classic hooks

Use CLI 0.6.0 or newer. Run `etalva theme check` and `etalva theme pack` to create `etalva-theme.json`. The merchant imports it under Studio → Settings → Classic store and chooses when to save. A development push stays isolated. Move an existing export before packing again.

- Declare up to 12 blocks in theme.json. Each has an id, name and type (story, note, collection, product or question). Pair the ID with a section file such as `sections/spotlight.html`. The merchant adds it in Homepage sections. Use `<template data-slot="before">` and `<template data-slot="after">` with the fallback in `snippets/block.html`. Use block.title, block.body, block.image, block.label, block.url, block.products and the featured product scope.
- Use data-action buttons for menu, account, language, catalog, help, room, policy, bag, checkout and model. Use data-each loops for languages, policies, payments and models. The first two sample shoes support rotation and zoom. Preview payment labels come from preview.payments and never authorize a charge.
- Use product.description, product.hasModel, product.colors, product.sizes and product.variants. Insert `<template data-slot="options"></template>` before the add button. Use plus, minus, edit and remove on bag lines. The live shop retains its native product, account, stock and checkout controls.
- Read shop.currency, shop.language, shop.development, hero.title, hero.image, layout.header and layout.footer. Check available features with data-if. See the [hook reference](https://developer.etalva.com/themes#actions).
