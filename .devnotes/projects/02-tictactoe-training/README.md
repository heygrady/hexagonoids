# Strong tic-tac-toe agents

**Question:** why do the tic-tac-toe agents stay weak, and what makes them strong?
**Answer so far:** they start with almost no links between inputs and outputs, and their score hides who won.
With all links from the start and a new kind of tournament, a sketch cut the losses to a random mover from
14.8% to 1.6%. The tournament itself is not built yet. The owner approved the design below.

Tic-tac-toe is the small place to find this out. What works here goes to hexagonoids next, so the method
must not need a perfect player or a perfect score.

## Done means

- Agents trained on the page never lose to an opponent that moves at random, and rarely to a perfect
  player, after a minute or two.
- There is one tournament strategy. It has few settings, each explained, with a default that was measured.
- The page lets the visitor play the agent that is really the strongest.

## How strength is measured

By [the exam](../../../packages/tictactoe-environment/docs/exam.md). It follows every reply that an opponent
could make, and says how often the agent loses to a random mover and to a perfect player. A player that
moves at random loses 43.7% and 87.3%.

A run scores 10,000 agents, 100 generations of 100, unless a table says otherwise. A run is judged by the
agent that its own score puts first in the last generation. The tables show the average of 12 runs, with
the lowest and highest run in brackets. "p" is the chance of so large a difference by luck alone. The
tables used different seeds, so small differences between two tables mean nothing.

## What limits training

"The page" is the page of today: NEAT, 100 random changes to start with, `GlickoStrategy`. "Exam as score"
is the ceiling: training with the exact answer, which no real game has.

| Score used for training                     | Few links at the start | All links at the start |
| ------------------------------------------- | ---------------------- | ---------------------- |
| The page's score                            | 14.0% (10.3 to 19.4)   | 11.6% (5.8 to 20.1)    |
| Its fixed opponents only, no tournament     | 10.9% (6.4 to 16.2)    | 5.8% (4.4 to 8.2)      |
| Exam as score                               | 8.3% (5.6 to 12.6)     | 1.9% (0.8 to 4.3)      |

1. **The start.** 100 random changes make about 12 links of the 162 that are possible, and training adds
   only about one in eight generations. So most agents cannot see most of the board. Even the exact score
   only gets to 8.3% from there.
2. **The tournament makes the score worse.** Without it, training does better with both starts (p = 0.03 with
   few links, p < 0.001 with all). It adds noise: about 14 games for each agent, scored by weights and not by
   who won.
3. **HyperNEAT is the wrong tool here.** 13.2% against NEAT's 8.3%, with the exam as score (p < 0.001). Five
   other layouts of its inputs were no better (11.2% to 13.4%).
4. **Species do not help here.** One species gave 0.9%, eight gave 1.9% (p = 0.004, one of eleven settings tried,
   so about 0.04 after correcting for that). With a full start all fitness numbers are close together, and
   then the species share the offspring almost equally, good or bad.

5. **Links that grow faster** help, but less than having them all from the start: 3.4% against 8.3% when the
   chance of a new link goes from 0.2 to 0.9 (p < 0.001).

What made no clear difference, with the exam as score:

| Few links at the start (8.3%)          |       | All links at the start (1.9%)      |                  |
| -------------------------------------- | ----- | ---------------------------------- | ---------------- |
| 800 random changes at the start        | 7.0%  | No new links or nodes at all       | 1.8%             |
| Bias on the nodes, or as an input      | 7.0%, 8.4% | Bias on the nodes, or as an input  | 2.1%, 2.0%  |
| 400 or 1,000 agents in a generation    | 7.7%, 9.5% | 50 or 400 agents in a generation   | 2.4%, 1.9%  |
|                                        |       | Weight steps of 0.1, 0.2 and 1     | 2.8%, 2.0%, 1.9% |

So NEAT's changes of structure add nothing in this game once all links are there. Its weights do the work.

## What makes a tournament work

All with a full start and one species. The sketches know only who won. Seeds 201 to 212:

| Score used for training                          | Loses to random     | Loses to perfect, average and middle |
| ------------------------------------------------ | ------------------- | ------------------------------------ |
| The page as it is today                          | 14.8% (6.2 to 23.0) | 16.7%, 16.4%                         |
| The page's score, full start, one species        | 7.8% (2.1 to 12.9)  | 8.3%, 5.6%                           |
| Its fixed opponents only (a perfect one is among them) | 3.0% (0.8 to 4.8) | 4.5%, 5.6%                         |
| Sketch: against other agents only                | 7.3% (1.9 to 19.7)  | 54.6%, 50.1%                         |
| Sketch: against random movers only               | 1.9% (1.5 to 2.6)   | 10.7%, 8.7%                          |
| Exam as score                                    | 0.8% (0.2 to 1.5)   | 5.3%, 5.2%                           |

**A tournament among the agents alone does not find their blind spots.** Everybody has the same ones, so
nobody is punished for them. That is what the owner saw. Opponents that move at random do find them, but
seldom: a weak spot that shows in one game of a hundred hardly counts.

So the last sketch **remembers the games that good agents lost, and everybody plays them again**. Seeds 601
to 624, 24 runs each:

| New games are against | Lost games come back | Loses to random   | Loses to perfect, average and middle | Unbeatable |
| --------------------- | -------------------- | ----------------- | ------------------------------------ | ---------- |
| random movers         | no                   | 2.4% (1.4 to 5.0) | 24.2%, 12.0%                         | 0 of 24    |
| random movers         | yes                  | 1.2% (0.0 to 6.4) | 14.6%, 3.9%                          | 1 of 24    |
| half are other agents | no                   | 3.0% (0.7 to 5.7) | 38.5%, 15.9%                         | 0 of 24    |
| half are other agents | yes                  | 1.6% (0.0 to 9.2) | 14.8%, 2.5%                          | 7 of 24    |

- **Lost games that come back help**: 1.3 points fewer losses to a random mover (95% range 0.7 to 1.9,
  p = 0.001) and 17 points fewer to a perfect player (9 to 24, p < 0.001). Twelve runs were planned and
  twelve more added after a look at the first. The new twelve alone say the same (p = 0.016 and p = 0.001).
- **Other agents as opponents: no clear gain** on average (p = 0.06, in the wrong direction). With them more
  runs end unbeatable, but nobody planned that comparison, so it is only a hint.
- **It is not reliable yet.** Most runs end very strong and a few keep a hole that a perfect player finds
  every time. Against a perfect player the average is therefore no better than the page's today (14.8%
  against 16.7%, p = 0.78). Only the middle run is.
- Random movers are also half of the exam, so the first number flatters every score that trains with them.
  The number against a perfect player does not.

### What more training does

50,000 agents in place of 10,000. 12 runs each, seeds 601 to 612:

| Score used for training       | Loses to random   | Loses to perfect, average and middle | Never loses to perfect |
| ----------------------------- | ----------------- | ------------------------------------ | ---------------------- |
| The last sketch, both parts   | 0.7% (0.0 to 2.6) | 12.5%, 11.1%                         | 6 of 12                |
| Exam as score, same start     | 0.5% (0.0 to 1.9) | 4.4%, 1.5%                           | 2 of 12                |
| Exam as score, few links at the start | 5.4% (2.7 to 8.8) | 21.9%, 21.2%                 | 0 of 12                |

**More training does not close the last hole.** The middle run stops getting better after about 15,000 agents.

### The hole that is left

Five of the runs with 10,000 agents that still lose to a perfect player were opened up. All five have the same
hole. The opponent opens in a corner, and the agent does not answer in the centre, the only square that
holds. That alone costs 22 points, because four of the nine openings are corners.

Two changes to the rules were tried against it, on the same 24 seeds as above:

| Change                                             | Loses to random | Loses to perfect, average and middle | Runs that lose more than 10% |
| -------------------------------------------------- | --------------- | ------------------------------------ | ---------------------------- |
| none                                               | 1.6%            | 14.8%, 2.5%                          | 9 of 24                      |
| remember also the games that everybody lost        | 1.8%            | 12.7%, 0.2%                          | 6 of 24, not clear (p = 0.71) |
| new games start after 0, 1 or 2 random moves       | 2.1%            | 23.0%, 23.8%                         | 20 of 24, worse (p = 0.15)   |
| both                                               | 2.6%            | 27.5%, 23.1%                         | 24 of 24, worse (p = 0.02)   |

The p is for the average against a perfect player. Why the hole stays open is the first question of phase 3.

### Checked and dropped

- **Swiss pairing.** It did no better than pairs at random, 19.3% against 16.0% (12 runs each, first sketch),
  and it means that no two agents play the same games.
- **Glicko-2 in training.** After one update from equal ratings, its order is exactly the order of plain
  points. Updating after every round goes against its author's advice of
  [10 to 15 games in a rating period](https://www.glicko.net/glicko/glicko2.pdf), and brought little: the
  rank agreement with true strength went from 0.827 to 0.829 with random pairs, and from 0.832 to 0.846 with
  Swiss ones.
- **More credit for beating an opponent that few others beat** (competitive fitness sharing). No clear gain
  in four comparisons, two of them with 12 runs a side.
- **A hall of fame and varied openings.** Each looked a little better than without in the first sketch, and
  neither clearly (12 runs a side). The hall stays in the design as a source of opponents.

## The design for phase 3

**Everybody plays the same matches, and the lost ones come back.** Working name: `ReplayTournament`. A match is
an opponent, a side and the luck of every move, so it can be played again exactly.

1. Take the matches that good agents lost in the last generation, the hardest first, up to half of all.
2. Fill up with new ones: half against random movers, a quarter against agents of this generation, a
   quarter against champions of earlier ones.
3. Every agent plays every match. A win is worth 1, a draw 0.8, a loss 0. Fitness is the average.
4. Remember the matches that the best quarter lost, but not those that everybody lost: they may be
   impossible. The best agent joins the champions.

| Setting    | Default | What it does                                                | Measured                      |
| ---------- | ------- | ----------------------------------------------------------- | ----------------------------- |
| `matches`  | 1,600   | matches for each agent in a generation                      | 160 against 1,600, 12 runs: not clear |
| `replayed` | 0.5     | the most of them that may be old ones                       | 0.5 against 0, 24 runs: helps |
| `agents`   | 0.5     | the share of new matches against other agents               | 0.5 against 0, 24 runs: not clear |
| `slips`    | 0.25    | how often an agent, as opponent, moves at random instead    | five values, 6 runs each: only a hint |
| `draw`     | 0.8     | what a draw is worth                                        | 0.5, 0.8, 0.9, 6 runs each: not clear |

- **More than two players:** a match then has more seats, and the result is the share of opponents that an
  agent beat, with `draw` for a tie. With two players that is the same thing.
- **What a game must offer:** play this match from this seed, and say who won. A player that moves at
  random is any player that takes random allowed actions.
- **Hexagonoids:** the same idea without an opponent. A match is the seed of a game, and the seeds where good
  ships die early come back. That would replace scenarios chosen by hand.
- **Speed:** 1,600 matches are only possible because an agent's move in each position is worked out once and
  kept. That is 18 times faster here. Hexagonoids cannot do that, so it needs far fewer matches.
- Glicko-2 can stay for what people see, such as a visitor's own rating.

**Phase 4.** The page keeps the agent with the best fitness of all generations. With this tournament that
would be a disaster: the best of every generation scores about the same, and in all 96 runs it was the first
generation that won, with 23% losses. A rematch between all champions fixes that, but it is no better than
taking the best agent of the last generation (1.9% against 1.6%).

## Sources

- Rosin and Belew, "New Methods for Competitive Coevolution", Evolutionary Computation 5(1), 1997: sharing,
  shared sampling and the hall of fame, on Nim and 3-D tic-tac-toe. Read through the two papers below.
- [Lubberts and Miikkulainen 2001](https://www.cs.utexas.edu/users/nn/downloads/papers/lubberts.coevolution-gecco01.pdf):
  the same three on small-board Go, each taken away in turn.
- [Stanley and Miikkulainen 2004](https://www.cs.cmu.edu/afs/cs/project/jair/pub/volume21/stanley04a-html/node5.html):
  champions of species and a hall of fame as opponents, and the dominance tournament to compare generations.
- Jaśkowski and others, "Improving coevolution by random sampling", 2013 (abstract only): random opponents do
  as much as evolved ones, and teach little about strong play.
- [Czarnecki and others 2020](https://arxiv.org/abs/2004.09468): why a game needs a wide range of opponents.
- [Prioritized Level Replay](https://arxiv.org/abs/2010.03934), 2020, and
  [Regret-Guided Search Control](https://arxiv.org/abs/2602.20809), 2026 (both read in summary): go back to the
  situations with the most left to learn. This is where the idea of lost matches that come back is from.

## Phases

| #   | Ticket                                                                                    | State                    |
| --- | ----------------------------------------------------------------------------------------- | ------------------------ |
| 1   | [the exam](../../tickets/closed/261225-agents-ttt-exam.md)                                | done                     |
| 2   | [what limits training](../../tickets/open/261225-agents-ttt-limits.md)                    | measured, not yet applied |
| 3   | [one tournament](../../tickets/open/261225-agents-ttt-tournament.md)                      | the owner said yes, 2026-12-25 |
| 4   | [the real champion](../../tickets/open/261225-agents-ttt-champion.md)                     | after 3                  |

Found on the way: [HyperNEAT cannot say no](../../tickets/open/261225-agents-ttt-hyperneat-signs.md).

## In this folder

| File                 | What it does                                                               |
| -------------------- | -------------------------------------------------------------------------- |
| `experiments.json`   | every experiment: its seeds, runs and settings                             |
| `run.mjs`            | `node run.mjs <experiment>` runs one and writes `out/<experiment>.jsonl`   |
| `table.mjs`          | `node table.mjs <experiment> "<row to compare with>"` prints the results   |
| `pick.mjs`           | which agent each way of choosing a champion would pick                     |
| `factorial.mjs`      | what lost matches and other agents each add, for `confirm3`                |
| `lib.mjs`, `train.mjs` | the game as tables, and one training run                                 |
| `pairs.mjs`, `shared-tests.mjs`, `hard-tests.mjs` | the three sketches, in the order they were made. Not product code |
| `page-options.mjs`   | the page's tournament settings                                             |
| `glicko.mjs`         | Glicko-2 against plain points                                              |

The scripts need the released neat-js (`@neat-evolution/neat` 0.7), and this repo still installs 0.6. They run
here once [the move to it](../../tickets/closed/261225-agents-neat-js-release.md) is done. A run repeats
exactly from its seed, except with the page's score, which uses `Math.random`.

## Not checked

- Anything on the page itself, or in a browser. The runs are NEAT in Node, one thread for each run.
- ES-HyperNEAT, DES-HyperNEAT and CPPN.
- Whether any of this helps hexagonoids.
