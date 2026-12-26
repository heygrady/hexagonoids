---
title: Use neat-js's new defaults
status: closed
track: agents
created: 2026-12-25
updated: 2026-12-25
---

Neat-js changed its defaults, because tests showed that the old ones were wrong. Networks now read their
inputs as they are, every node has a bias, and the first networks have all links. Both games had copies of
the old defaults in their settings, so those had to go too.

The work is on `chore/neat-js-defaults`. It does not go to `main` alone: the two training studies take it
over.

## What is still set here

- The output activation of both games: `Sigmoid` for four buttons, `Softmax` for the choice of a square.
- Nothing else. For a while plain NEAT in hexagonoids had larger link weights, because a button needed an output
  above 0.75. Now that is 0.5, and the library's defaults are at least as good
  ([the training project](../../projects/03-hexagonoids-training/README.md#settings-that-were-looked-at-again)).

## Before and after

Each number is the average of eight short runs (12 generations, the same seeds before and after), measured
in games that training did not see. For hexagonoids that is 48 games of up to 99 seconds. Random buttons
score 2,861 there, over 240 games.

| Game, method           | Measure                          | Before | After |
| ---------------------- | -------------------------------- | -----: | ----: |
| tic-tac-toe, NEAT      | lost against random play         |  18.4% | 12.4% |
| tic-tac-toe, NEAT      | lost against perfect play        |  22.5% | 11.3% |
| tic-tac-toe, NEAT      | blunders                         |  39.3% | 25.1% |
| hexagonoids, HyperNEAT | points                           |  3,106 | 3,205 |
| hexagonoids, NEAT      | points                           |  2,100 | 4,670 |
| hexagonoids, NEAT      | points, without the larger links |      - | 2,800 |

The change for HyperNEAT, which observe mode used at the time, is within chance. It still plays about as well as random
buttons.

ES-HyperNEAT and DES-HyperNEAT grow larger networks now, and those take longer to build. The next release of
neat-js builds them faster, with the same result. All five methods stay in both games. Seconds for four
generations of tic-tac-toe, the average of two runs of one seed, with four threads on a busy machine:

| Method        | evolution-session 0.3.0 | evolution-session 0.4.0 |
| ------------- | ----------------------: | ----------------------: |
| ES-HyperNEAT  |                     50.1 |                     17.0 |
| DES-HyperNEAT |                    216.7 |                     66.9 |

## Done when

- [x] Both games use the new versions, and set only what the game needs.
- [x] A network or opponent from before is refused or dropped, without a crash.
- [x] The training studies have taken it over, and it is on `main`. No agents have to be trained for it: the game
      ships none.

## Log

- 2026-12-25: filed and built. No input needed a change: in 200 whole games every number was between -1
  and 1, and tic-tac-toe has only 0 and 1.
- 2026-12-25: the tic-tac-toe study took it over, and set nothing by hand but the activations
  ([project](../../projects/02-tictactoe-training/README.md)). Hexagonoids is left.
- 2026-12-25: moved on to the next release of neat-js. The same seed gives the same champions as before.
- 2026-12-25: hexagonoids has taken it over, on `feat/learning-pilots`, and settled its settings for NEAT.
- 2026-12-25: the larger link weights are gone again.
- 2026-12-25: done. Both trainings are on `main` with it.
