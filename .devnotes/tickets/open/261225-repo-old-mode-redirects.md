---
title: Remove the redirects for the old record and playback modes
status: open
track: repo
created: 2026-12-25
updated: 2026-12-25
---

`apps/hexagonoids/astro.config.js` sends `/mode/record` and `/mode/playback` to `/`. The two modes were
removed on 2026-12-24, before their code first reached `main`, so no public link to them should exist.

The redirects are not needed even if one does. `vercel.json` serves the game for every `/mode/*` path,
and the game opens normal play for a mode that it does not know. The only difference is that the address
bar would keep the old path.

## Done when

- [ ] The two redirects are gone.
- [ ] `/mode/record` still opens normal play on a preview deployment.

## Log

- 2026-12-25: filed.
