# Hexagonoids agents that fly well

**Question:** why do agents never learn to play hexagonoids well, and what would make them?
**Answer:** the training score is wrong, and the search is slow. Today's score gives random buttons as much as a
pilot with five times the points. With plain points as the score, networks that start with all their links, and
a search that changes only the weights, agents pass the rule-based pilot after 7 million ticks of the game,
about 5 seconds of work for three browser workers, and reach more than twice its points. They do it in an
unnatural way, by turning and firing without a break. The score can change that. Nothing here is built into the
game yet.

## Done means

- Trained agents beat the simple rule-based pilot in whole games. **In the study they do.**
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

## The training score is wrong

Today's score for the same pilots, 20 times each. "Without the gates" leaves out four factors that punish a pilot
for how it uses its buttons:

| Pilot                       | Points | Today's score | Without the gates |
| --------------------------- | ------ | ------------- | ----------------- |
| Random buttons              | 3,004  | 0.467         | 0.467             |
| Turns and fires, thrusts    | 12,770 | 0.637         | 0.637             |
| Rule-based pilot            | 15,633 | 0.475         | 0.490             |
| Turns and fires, no thrust  | 34,914 | **0.078**     | 0.648             |

- **The gates punish good pilots.** One that never thrusts keeps a fifth of its score, and then loses 40% of that
  again.
- **It counts rocks for the time that a game lasted**, so a short game can score as well as a long one. A crash
  costs little: three in 68 seconds take off 13%.
- **The saved moments mislead.** They are the largest part after the games, last two seconds each, and give the
  rule-based pilot 0.08 and random buttons 0.35.

96 half-trained networks were ranked by each score and by 60 whole games. 1 means the same order, 0 no relation:

| Score                                          | Agrees with real strength | Ticks for each network |
| ---------------------------------------------- | ------------------------- | ---------------------- |
| Today's                                        | 0.42                      | 22,400                 |
| Today's, without the gates                     | 0.80                      | 22,400                 |
| Points in 8 games of 68 seconds                | 0.74                      | 13,700                 |
| Points in 4 whole games                        | 0.88                      | 10,000                 |
| Points of the first ship only, in 16 games     | 0.87                      | 9,100                  |
| Points of the first ship only, in 8 games      | 0.81                      | 4,650                  |
| Seconds alive in 4 whole games                 | 0.33                      | 10,000                 |

So plain points of whole games, or of one ship until it crashes, are the best score and the cheapest. Training with
them, and nothing else changed (12 runs each, 30 million ticks):

| Training score                    | Points in the exam       | Against today's |
| --------------------------------- | ------------------------ | --------------- |
| Today's                           | 2,398 (1,146 to 4,249)   |                 |
| Today's, without the gates        | 2,948 (1,339 to 6,319)   | p = 0.27        |
| Points, 4 games of 68 seconds     | 4,284 (2,968 to 5,899)   | p < 0.001       |
| Points, 3 whole games             | 4,983 (2,319 to 10,798)  | p = 0.002       |
| Points of the first ship, 8 games | 6,089 (1,857 to 13,716)  | p = 0.001       |

**With today's score, agents end up below random buttons.**

## What else limits training

The base is NEAT with the last score above, all links from the start, a bias on the buttons, every weight moved a
little in each child, and one species. Each row changes one thing. 12 runs each, 20 million ticks. The p of
thirteen comparisons counts as clear below 0.004.

| Setting                                           | Points in the exam        | Against the base |
| ------------------------------------------------- | ------------------------- | ---------------- |
| **Weights only, by CMA-ES in place of NEAT**      | 35,121 (29,495 to 41,105) | p < 0.001        |
| Moments before crashes of good agents come back   | 16,745 (9,284 to 26,347)  | p = 0.54         |
| Games that good agents lost come back             | 16,462 (10,970 to 23,628) | p = 0.60         |
| Base                                              | 15,540 (7,147 to 21,281)  |                  |
| Inputs go through the hidden activation, as NEAT did before 0.8 | 15,238 (8,162 to 22,541) | p = 0.86 |
| Far rocks shown, closeness from 1 to 0            | 13,814 (7,316 to 21,863)  | p = 0.32         |
| Far rocks shown, closeness below 0                | 12,527 (7,905 to 18,305)  | p = 0.06         |
| Eight species                                     | 12,512 (6,456 to 19,062)  | p = 0.08         |
| Few links at the start                            | 11,513 (8,354 to 14,683)  | p = 0.009        |
| Today's scenarios and curriculum next to the games | 8,758 (6,378 to 14,139)  | p < 0.001        |
| One weight changes for each child                 | 8,410 (5,275 to 12,072)   | p < 0.001        |
| No bias                                           | 7,439 (3,309 to 15,955)   | p < 0.001        |
| HyperNEAT, inputs on a map of directions          | 5,790 (4,192 to 7,604)    | p < 0.001        |
| HyperNEAT, inputs on a line, as today             | 5,179 (4,093 to 6,746)    | p < 0.001        |

1. **How the weights are searched matters most.** One game is mostly luck: among good networks, 80% of the
   differences in points are luck, 18% the network and 2% the seed of the game. NEAT breeds from single winners, and
   many of those were lucky. CMA-ES moves one network toward the average of the best 50, and the luck
   cancels out. It is an ordinary method with one network of 364 weights, no hidden nodes and no species.
2. **No games are hard for everybody.** The seed explains 2%, because a game goes its own way after the first
   shot. So the idea from tic-tac-toe, that lost games come back, has nothing to hold on to here. Moments before
   crashes gave no clear gain either.
3. **Scenarios and the curriculum hurt**, mostly because they take two thirds of the ticks.
4. **Far rocks do not help** a network that already plays this well. Showing them is still right for a
   pilot that should look as if it sees them.
5. **HyperNEAT stays at about a third of NEAT**, also with directions on a map.

How agents get better, average of 12 runs:

| Million ticks           | 0.5   | 3.6   | 7      | 10.5   | 14     | 17.5   | 20.5   |
| ----------------------- | ----- | ----- | ------ | ------ | ------ | ------ | ------ |
| CMA-ES                  | 2,005 | 7,847 | 17,960 | 23,247 | 28,304 | 32,133 | 35,121 |
| NEAT, the base          | 3,906 | 7,544 | 10,145 | 10,909 | 12,692 | 14,101 | 15,540 |
| HyperNEAT               | 4,231 | 4,683 | 4,841  | 5,223  | 5,077  | 5,219  | 5,179  |

One worker in Chromium ran 510,000 ticks a second, and three together 1,460,000, on an Apple computer with 14
cores that was busy with other work (load 68). At that speed 7 million ticks take 5 seconds, and one generation of
100 networks about half a second. That is only the games and a fast way to run a network. neat 0.7 itself takes about
twice as long.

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

- With slow hands agents still pass the rule-based pilot (15,633).
- A price for each shot makes them aim. Points only while moving make them move. Both at once are too much for this
  much training.
- **Another goal makes another pilot, more than another seed does.** Over 835 moments, two pilots with the same goal
  press exactly the same buttons in 22 to 65% of them, and two with different goals in 2 to 27%.


## A list of heroes

Three ways to keep the ten best pilots while a population trains, looked at after 30 million ticks. Each hero then
flew 40 games of the exam. Average points of the ten, and of the weakest of them, 12 runs each:

| The list                                               | NEAT, all ten | NEAT, weakest | CMA-ES, all ten | CMA-ES, weakest |
| ------------------------------------------------------ | ------------- | ------------- | --------------- | --------------- |
| The ten best scores of all generations                 | 17,610        | 14,841        | 25,547          | 20,343          |
| The ten best of the last generation                    | 18,154        | 15,094        | 25,472          | 20,038          |
| Heroes play the new games too, and their average counts | 18,439        | 15,843        | 26,705          | 21,888          |

The three hardly differ, so lucky scores do not fill the list while the population still gets better. The ten best
of the last generation is the simplest. After a much longer training this has to be looked at again. With CMA-ES the
average network belongs in the list too: it is the best pilot of all, with 35,434 points.

## What to build

1. **The score is points, and nothing else.** The first ship of 8 games in training, whole games in the exam. The
   gates go, and so do scenarios and the curriculum in training. Another way of flying comes from another goal in
   points, not from a factor on top.
2. **A search that changes only weights, in neat-js,** next to NEAT and with the same workers and sessions.
   About 60 lines in this study (`es.mjs`). NEAT with the defaults of neat 0.8 is good enough to start with.
3. **Ships in what an agent sees.** The 90 numbers have rocks and the pilot's own bullets, and no other ship. A
   hunter cannot learn anything before that, and no pilot can dodge another ship.
4. **Slow hands** for every pilot in the arena.

**Opponents that learn while a person plays.** The owner's design: populations train in the background, each with
its own goal, and each keeps a list of about ten heroes. When a ship is lost, its next pilot comes from one of the
lists as they are then. What the study says about it:

- **Whole games are enough to train on.** Moments before crashes brought no clear gain, so moments from the
  person's own games are probably not worth the work. The hunter needs arena games.
- **The goals give the variety.** Miner, hunter and generalist should differ more than three seeds of one goal. A
  goal that already flies unlike the others here is "points only while the ship moves".
- **A plain list of the best scores is good enough** (see above).
- **One population for each ship, that learns in flight, is out of reach.** A generation plays 800 games of one
  ship, about 800,000 ticks. That is over 7 hours of flying at the speed of the game, and half a second for three
  workers.
- **All of a session goes into workers.** Playing and breeding already do. Choosing parents and keeping scores
  still run where the session was made, so the session itself has to live in a worker.

## Phases

| #   | Ticket                                                                 | State                                              |
| --- | ---------------------------------------------------------------------- | -------------------------------------------------- |
| 1   | [the exam](../../tickets/closed/261225-agents-hex-exam.md)               | done, except that the rule-based pilot has to join |
| 2   | [what limits training](../../tickets/open/261225-agents-hex-limits.md) | the causes are found; the timed runs are next      |

## Still to measure

With the library versions and settings that will ship:

- Points after 1, 2, 5 and 10 minutes in a browser, from nothing and from a trained population.
- Seconds for each generation and frames per second with 10 opponents, with one, two and three populations.
- The three goals with NEAT, then NEAT, CPPN and HyperNEAT for the same time, then the owner's pairs.
- Whether pilots that train against heroes get better, or only learn to beat each other.
- Links that start at up to 4 and move by up to 1.5, against 1 and 0.2, now that a bias can do what they were for.
  With a bias, the limit of 0.75 for a button matters only in the first generations.

## Not checked

- Anything in a browser, except how fast games run in workers.
- ES-HyperNEAT, DES-HyperNEAT and CPPN.
- Runs longer than 30 million ticks.
- Networks with hidden nodes in CMA-ES.

## In this folder

The scripts belong to neat 0.7 and the packages as of the commit that added them. Build the packages first.

| File                     | What it does                                                             |
| ------------------------ | ------------------------------------------------------------------------ |
| `experiments.json`       | every experiment: its seeds, runs and settings                           |
| `run.mjs`                | `node run.mjs <experiment>` runs one and writes `out/<experiment>.jsonl` |
| `table.mjs`              | `node table.mjs <experiment> "<row to compare with>"` prints the results |
| `train.mjs`, `scores.mjs` | one training run with neat-js, and the ways to score                    |
| `es.mjs`                 | one training run with CMA-ES                                             |
| `today.mjs`, `pool.mjs`  | today's score, part by part, and how well each score knows real strength |
| `heroes.mjs`, `goals.mjs` | three ways to keep a list of heroes, and how alike pilots fly           |
| `far-rocks.mjs`          | makes the two versions that show far rocks                               |
| `pilots.mjs`, `game.mjs`, `fast.mjs` | the fixed pilots, one game, and a faster way to run a network |
| `browser/speed.mjs`      | how fast games run in browser workers                                    |
