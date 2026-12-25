---
title: /favicon.ico is missing
status: open
track: repo
created: 2026-12-25
updated: 2026-12-25
---

Browsers ask for `/favicon.ico` when a page does not name an icon, and the site answers with a 404. The
site has only `apps/hexagonoids/public/favicon.svg`. `src/layouts/Layout.astro` links to it, but the
tic-tac-toe page has its own `<head>` and does not.

## Done when

- [ ] `/favicon.ico` loads.
- [ ] The tic-tac-toe page shows the icon.

## Log

- 2026-12-25: filed.
