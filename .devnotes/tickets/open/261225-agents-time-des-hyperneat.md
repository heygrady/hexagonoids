---
title: Time DES-HyperNEAT and ES-HyperNEAT again on the tic-tac-toe page
status: open
track: agents
created: 2026-12-25
updated: 2026-12-25
---

With the new defaults of neat-js 0.8, DES-HyperNEAT is about 20 times slower. Four generations with the normal population
took 197 seconds, and 9 seconds with the old defaults, on a busy machine. Visitors can choose it on the page, and a
speed-up in neat-js is on its way
([pull request 35](https://github.com/neat-evolution/neat-js/pull/35)). Until then, whoever picks it waits long.

ES-HyperNEAT was slow with the old defaults already: @@ESTIME@@

## Done when

- [ ] The repo uses the neat-js with the speed-up, and both methods are timed again in the app, with four generations.
- [ ] Their strength after 100 generations is in [the project](../../projects/02-tictactoe-training/README.md), and the
      page's sentence about the HyperNEAT methods still fits it. DES-HyperNEAT was never measured that far.

## Log

- 2026-12-25: filed. Both stay on the page.
