# Hexagonoids agents that fly well

**Question:** why did agents never learn to play hexagonoids well, and what makes them?
**Answer:** the training score was wrong. It gave random buttons as much as a pilot with five times the points. Now
an agent scores the points that it makes until its first crash, and nothing else. With that, NEAT gets
past the rule-based pilot in 11 of 12 runs. A search that changes only the weights gets more than twice as far with the
same work. Both do it in an unnatural way, by turning and firing without a break.

## Done means

- Trained agents beat the simple rule-based pilot in whole games. **They do**, after 90
  million ticks in 11 of 12 runs.
- They fly in a way that looks natural, so that they can take its place in the arena.
- The opponents in the arena learn while a person plays.

## How skill is measured

By `demo exam` in `packages/hexagonoids-demo`: 100 whole games that no training run has seen, all ships, at most
ten minutes a game. It counts points, and shows time in the air, crashes and how the buttons are used.

The rule-based pilot is the opponent of the arena. It flies as a person might: it reacts late, and it does not
always shoot when it could.

200 games each. "±" is the margin of error.

| Pilot                                                               | Points       | Seconds alive |
| ------------------------------------------------------------------- | ------------ | ------------- |
| Does nothing                                                        | 0            | 121           |
| Random buttons                                                      | 3,004 ± 216  | 60            |
| Turns to the nearest rock and fires, thrusts if it is off to a side | 12,770 ± 862 | 197           |
| Rule-based pilot                                                    | 15,633 ± 970 | 413           |
| Turns to the nearest rock and fires, never thrusts                  | 34,914 ± 940 | 549           |

Two of them see only the 90 numbers that an agent sees, so those numbers are enough. The best is a gun that never
moves. Points alone do not make a pilot worth watching.

## What was wrong

Measured with neat 0.7 and the old score. The scripts for this part are in the git history, in commit `e6a13ec8`.

The old score had parts for hits, survival and movement, four factors that punished a pilot for how it used its buttons
("gates"), and two-second exercises that started from saved moments:

| Pilot                      | Points | Old score | Without the gates |
| -------------------------- | ------ | --------- | ----------------- |
| Random buttons             | 3,004  | 0.467     | 0.467             |
| Turns and fires, thrusts   | 12,770 | 0.637     | 0.637             |
| Rule-based pilot           | 15,633 | 0.475     | 0.490             |
| Turns and fires, no thrust | 34,914 | **0.078** | 0.648             |

96 half-trained networks were ranked by each score and by 60 whole games. 1 means the same order, 0 no relation. Then
12 training runs with each score, 30 million ticks of the game each:

| Score                               | Agrees with real strength | Points after training   |
| ----------------------------------- | ------------------------- | ----------------------- |
| The old one                         | 0.42                      | 2,398 (1,146 to 4,249)  |
| The old one, without the gates      | 0.80                      | 2,948 (1,339 to 6,319)  |
| Points, whole games                 | 0.88                      | 4,983 (2,319 to 10,798) |
| **Points until the crash, 8 games** | 0.81                      | 6,089 (1,857 to 13,716) |

**With the old score, agents ended up below random buttons.** Points until the first crash are cheaper than whole games
and train at least as well.

What else mattered, from thirteen comparisons with 12 runs each: all links from the start, a bias on the buttons, and
moving every weight a little in each child. Each of the three was worth a quarter to a half of the points. What did not
help: exercises and the curriculum (they cost 40%), games that good agents lost coming back, moments before crashes
coming back, sight of far rocks, and eight species.

**One game is mostly luck.** Among good networks, 80% of the differences in points are luck, 18% the network and 2% the
seed of the game. So there are no games that are hard for everybody. This study took that for the reason why NEAT stays
behind: it breeds from lucky winners. The next part shows that this was wrong.

## What NEAT gets now

Everything from here to "How they fly" is measured with neat 0.8, which has all links from the start, a bias on every node
and one species by default. Each run is 30 million ticks and has its own seed. The number is the average of the runs,
with the lowest and the highest.

**Start weights.** 12 runs each:

| Links at the start, and steps      | After 5 million | After 15 million | After 30 million         | Against the defaults |
| ---------------------------------- | --------------- | ---------------- | ------------------------ | -------------------- |
| **up to 4, steps up to 1.5**       | 6,919           | 10,794           | 14,343 (11,139 to 19,686) | p = 0.005           |
| up to 0.5, steps up to 0.5 (the defaults) | 1,626    | 4,845            | 9,857 (5,154 to 15,539)  |                      |
| up to 1, steps up to 0.2 on all links | 3,493        | 6,150            | 9,384 (3,114 to 15,351)  | p = 0.76             |

The first row is what `demo train` and observe mode use. It is far ahead early, and that counts when agents start from
nothing in a browser.

A bias that moves more (in 8 of 10 children, by up to 1, in place of 2 of 10 and up to 0.5) saves the small weights: 15,444
in place of 9,384 (p = 0.002). The large weights do not need it. With them it gave 15,203 and 15,747, and 13,264 in 24
later runs.

**Cures for lucky winners.** Each has the same number of ticks, so more flights mean fewer generations. 10 runs each,
all with large weights and the bias that moves more:

| NEAT with                                         | Points                    | Against the first row | Distance to CMA-ES closed |
| ------------------------------------------------- | ------------------------- | --------------------- | ------------------------- |
| 8 flights, the best 20 of 100 breed (the default) | 14,075 (10,060 to 20,693) |                       |                           |
| the best 50 breed                                 | 17,798 (11,736 to 27,633) | p = 0.09              | 16%                       |
| the best 50 breed, and every child has two parents | 15,960 (11,558 to 21,104) | p = 0.29             | 8%                        |
| the best 20 fly 24 more, the best 50 breed        | 13,504 (5,708 to 20,859)  | p = 0.79              | none                      |
| the best 20 fly 24 more before they breed         | 13,468 (7,351 to 20,341)  | p = 0.76              | none                      |
| a game is worth one point, shared by all who do well | 11,692 (8,179 to 15,630) | p = 0.17            | none                      |
| 24 flights                                        | 11,383 (7,058 to 18,630)  | p = 0.16              | none                      |
| **CMA-ES, 8 flights**                             | 36,750 (31,883 to 44,199) | p < 0.001             | all                       |

- **Luck is not what holds NEAT back.** With less luck in the scores and fewer generations, nothing got better. CMA-ES has
  the same 8 flights, just as much luck and fewer generations, and gets 2.6 times the points.
- **What is left is how a child is made**, though that was not tested part by part. CMA-ES moves one network toward the average of the best 50, and learns
  for each weight how large its steps should be. NEAT makes a child from one or two parents, with steps that never
  change.
- **A larger share of parents may help a little.** On 14 new seeds it was 14,143 against 12,684 (p = 0.40). All 24 runs
  together: 15,666 against 13,264 (p = 0.08), about a tenth of the distance. That is not enough to change a default.
- **Several small populations are no better than one.** Four that share the ticks, and the best of them in 20 more
  games: 12,617 with 25 networks each, 11,895 with 100, and 14,075 for one with all the ticks. For a short training 25
  networks are as good as 100: 9,055 and 9,187 after 7.5 million ticks, 40 runs each. They get through three times as
  many generations in that time, so new heroes come three times as often.

**The real thing.** 12 more runs of the settings that `demo train` and observe mode use, for three times as long:

| Million ticks                       | 5     | 15     | 30     | 45     | 60     | 90     |
| ----------------------------------- | ----- | ------ | ------ | ------ | ------ | ------ |
| Points, average                     | 7,653 | 12,235 | 15,774 | 19,146 | 20,833 | 24,133 |
| Lowest run                          | 4,384 | 6,680  | 8,476  | 12,169 | 13,731 | 15,410 |
| The ten heroes, average             | 8,126 | 11,398 | 16,317 | 18,555 | 19,834 | 24,720 |
| Runs above the rule-based pilot     | 0     | 1      | 5      | 9      | 10     | 11     |
| Generation                          | 9     | 19     | 30     | 40     | 48     | 63     |

`demo train` itself, six runs of 40 generations with six workers, took 22 to 61 seconds each. In `demo exam` the six got
8,935 to 31,228 points, on average 20,597, and five of them passed the rule-based pilot (15,575).

## How they fly

The strongest agents turn and fire without a break, stop turning when a rock is ahead, and thrust away when one
comes from behind. They press 9 buttons a second. That is good play and looks like a lawn sprinkler.

Two changes make them fly otherwise. **Slower hands**: a pilot decides ten times a second, and the buttons follow
100 to 165 ms later, about as late as the rule-based pilot. And **another goal** in place of plain points. CMA-ES,
6 runs each, 20 million ticks:

| Hands and goal                                          | Points | Shots that hit | Fires | Thrusts |
| ------------------------------------------------------- | ------ | -------------- | ----- | ------- |
| Quick hands, points (12 runs)                           | 35,121 | 11%            | 100%  | 9%      |
| Slow hands, points                                      | 19,660 | 12%            | 100%  | 3%      |
| Slow hands, points, and each shot costs 20              | 12,466 | 30%            | 26%   | 0%      |
| Slow hands, points only while the ship moves            | 10,834 | 8%             | 100%  | 32%     |
| Slow hands, both                                        | 3,539  | 32%            | 31%   | 67%     |

- With slow hands, agents from CMA-ES still pass the rule-based pilot (15,633). NEAT was not tried.
- A price for each shot makes them aim. Points only while moving make them move. Both at once are too much for this
  much training.
- **Another goal makes another pilot, more than another seed does.** Over 835 moments, two pilots with the same goal
  press exactly the same buttons in 22 to 65% of them, and two with different goals in 2 to 27%.

## A list of heroes

Three ways to keep the ten best pilots while a population trains, measured with neat 0.7 after 30 million ticks. Each hero then
flew 40 games of the exam. Average points of the ten, and of the weakest of them, 12 runs each:

| The list                                               | NEAT, all ten | NEAT, weakest | CMA-ES, all ten | CMA-ES, weakest |
| ------------------------------------------------------ | ------------- | ------------- | --------------- | --------------- |
| The ten best scores of all generations                 | 17,610        | 14,841        | 25,547          | 20,343          |
| The ten best of the last generation                    | 18,154        | 15,094        | 25,472          | 20,038          |
| Heroes play the new games too, and their average counts | 18,439        | 15,843        | 26,705          | 21,888          |

The three hardly differ, so lucky scores do not fill the list while the population still gets better. The ten best
of the last generation is the simplest. After a much longer training this has to be looked at again. With CMA-ES the
average network belongs in the list too: it is the best pilot of all, with 35,434 points. neat 0.8 agrees: after 30 million
ticks the best ten get as much as the first of them, and the weakest of the ten about a fifth less.

## What to build

Done: the score, NEAT with its start weights in `demo train` and in observe mode, and the end of the gates, the exercises and
the curriculum. Next is [opponents that learn](../../tickets/open/261225-agents-learning-pilots.md):

1. **Ships in what an agent sees.** The 90 numbers have rocks and the pilot's own bullets, and no other ship. A
   hunter cannot learn anything before that, and no pilot can dodge another ship.
2. **Slow hands** for every pilot in the arena.
3. **Three goals in points:** ships shot down, rocks, and the game's own score. The goals give the variety. Miner, hunter
   and generalist should differ more than three seeds of one goal. A goal that already flies unlike the others here is
   "points only while the ship moves".
4. **The plain list of the last generation's best** as the heroes that fly in the arena.

**The owner decides** whether a search that changes only the weights goes into neat-js, next to NEAT and with the same
workers and sessions. It is about 60 lines here (`es.mjs`).

**A faster way to run a network** would help all of it. `fast.mjs` gives exactly the same outputs as neat-js and
doubles the speed of training on a busy computer: 439,000 ticks for each second of computing in place of 213,000.

## Still to measure

- NEAT, CPPN and HyperNEAT for the same computing time: `node run.mjs algorithms`. It waits for settings that fit HyperNEAT
  and CPPN. With the defaults of neat-js, which were tuned for NEAT, it would not be fair.
- Points after 1, 2, 5 and 10 minutes from nothing, in a browser, with three populations. Seconds for each generation, frames
  per second and the longest pause on the page.
- The three goals.
- Whether pilots that train against heroes get better, or only learn to beat each other.

## Not checked

- Runs longer than 90 million ticks.
- ES-HyperNEAT and DES-HyperNEAT.
- Networks with hidden nodes in CMA-ES.

## In this folder

Build the packages first. The layout of the 90 inputs and 4 buttons, for methods that use places, is in
[`layout.mjs`](layout.mjs).

| File                                 | What it does                                                                  |
| ------------------------------------ | ----------------------------------------------------------------------------- |
| `layout.mjs`                         | a place on a map for every input and button                                   |
| `experiments.json`                   | every experiment: its seeds, runs and settings                                |
| `run.mjs`                            | `node run.mjs <experiment>` runs one and writes `out/<experiment>.jsonl`      |
| `table.mjs`                          | `node table.mjs <experiment> "<row to compare with>"` prints the results      |
| `train.mjs`                          | one training run with neat-js, for a number of ticks or for a computing time  |
| `es.mjs`                             | one training run with CMA-ES                                                  |
| `pilots.mjs`, `game.mjs`, `fast.mjs` | the fixed pilots, one game, and a faster way to run a network                 |
| `still.mjs`                          | what it pays to stand still ([ticket](../../tickets/open/261225-game-standing-still.md)) |
| `browser/speed.mjs`                  | how fast games run in browser workers                                         |
