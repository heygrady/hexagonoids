---
title: Use the new neat-js defaults for tic-tac-toe
status: closed
track: agents
created: 2026-12-25
updated: 2026-12-25
---

Tic-tac-toe agents only learn to play well when every input is linked to every output from the start. neat-js 0.7
could not do that, so `packages/tictactoe-demo/src/fullStart.ts` wrapped the algorithm and added the links.

neat-js 0.8 has this as its default, and more that tic-tac-toe wants: one species, and no first mutations for NEAT.
Its [settings page](https://github.com/neat-evolution/neat-js/blob/main/docs/settings.md) lists all of them.

These differ from what the numbers in [the project](../../projects/02-tictactoe-training/README.md) were measured with:

| Setting               | Tic-tac-toe then             | neat-js 0.8                   |
| --------------------- | ---------------------------- | ----------------------------- |
| first weights         | up to 1 from 0               | up to 0.5                     |
| weights in a mutation | all of them move             | a tenth of them               |
| bias                  | none                         | hidden nodes and outputs      |
| removing links, nodes | now and then                 | never                         |
| first mutations of the HyperNEAT variants | none, 100 for DES-HyperNEAT | 100 for all three |

## Done when

- [x] `fullStart.ts` is gone, and `createSession.ts` sets nothing that is a default of neat-js: the species, the first
      mutations and `mutateOnlyOneLink`.
- [x] `product.mjs` and `page.mjs` in the project ran again with it, at least 24 and 6 runs in all. After 100 generations
      almost every champion cannot be beaten, as now. If not, the setting that made it worse is set here, with the
      numbers.

## Log

- 2026-12-25: filed.
- 2026-12-25: neat-js 0.8 is out. The list above comes from its settings page.
- 2026-12-25: done. 12 runs of `product.mjs` for each of two activations, and 6 of `page.mjs`. After 100 generations 10 of 12
  champions cannot be beaten, with 24 of 24 before (p = 0.10), and on the page it was 6 of 6.
