---
title: HyperNEAT cannot say no in tic-tac-toe
status: closed
track: agents
created: 2026-12-25
updated: 2026-12-25
---

HyperNEAT evolves a small network that gives out the weights of the real one. For tic-tac-toe, both
`EvolutionManager.ts` and `train.ts` in `packages/tictactoe-demo` set the output of that small network to
Softmax. Softmax turns the weight and the bias into two positive numbers that add up to 1. So every weight
in the real network is above 0, and no piece on the board can ever count against a square.

Checked on 200 new networks: 23,838 links above 0 and none below. With neat-js's own default, 65 of 200
networks have links of both signs.

This is not what keeps HyperNEAT weak at tic-tac-toe. See the numbers in
[the project](../../projects/02-tictactoe-training/README.md). ES-HyperNEAT and DES-HyperNEAT get the same
option and were not measured. For plain CPPN it is right, because there the small network is the player.
The hexagonoids agents trained with HyperNEAT do not have this fault: they use neat-js's default.

## Done when

- [x] The two places no longer set `outputActivations` for the algorithms that make weights.
- [x] A test makes some networks with the demo's options and finds links of both signs.

## Log

- 2026-12-25: filed. Found while looking for what limits training.
- 2026-12-25: done. The option is set for plain CPPN only. The test looks at all three HyperNEAT methods.
