# Strong tic-tac-toe agents

**Question:** why do the tic-tac-toe agents stay weak, and what makes them strong?
**Answer:** they start with almost no links between inputs and outputs, their score hides who won, and a population
that is all alike cannot close its last hole. With all links from the start, a new kind of tournament and four
populations in place of one, a visitor plays an agent that cannot be beaten after two minutes, in 6 of 6 runs. The page
of before gives one that loses 13.8% of its games to random moves.

Tic-tac-toe is the small place to find this out. What works here goes to hexagonoids next, so the method
does not need a perfect player or a perfect score.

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

"The page" is the page as it was before this project: NEAT, 100 random changes to start with, and `GlickoStrategy`, which
is deleted now. "Exam as score" is the ceiling: training with the exact answer, which no real game has.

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
| The page as it was before                        | 14.8% (6.2 to 23.0) | 16.7%, 16.4%                         |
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
  every time. Against a perfect player the average is therefore no better than the old page's (14.8%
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

The p is for the average against a perfect player.

### Why the hole stays open

The 24 runs of the last sketch were run again and watched, generation by generation (`watch.mjs`). The lost
matches are not forgotten and not outvoted. In the runs that got stuck, lost corner matches fill 350 to 640 of
the 800 places. But **in their last 20 generations, not one of the 100 agents answers in the centre.** In the
good runs, 80 to 100 of them do.

About one new agent in eight has the right answer by chance. It is worse at everything else, so it dies out in
the first few generations, and changing the weights a little does not bring it back. So the matches show the hole,
and nobody is left who could close it.

## What closes it

**1. Shared credit.** Every match is worth 1, divided among those who do well in it. The few agents that win
where nobody else can now get a lot for it, and they stay. 48 new seeds, 701 to 748, both kinds on each:

| Lost games come back, and a win counts | Loses to random | Loses to perfect, average and middle | Runs that lose more than 10% | Never loses to perfect |
| -------------------------------------- | --------------- | ------------------------------------ | ---------------------------- | ---------------------- |
| the same always                        | 1.6%            | 17.6%, 3.2%                          | 13 of 48                     | 12 of 48               |
| 1, shared among the winners            | 0.5%            | 2.0%, 0.0%                           | 2 of 48                      | 35 of 48               |

Both p are at most 0.0001. An earlier test on seeds 601 to 624 pointed the same way (p = 0.085). Shared credit alone,
without the lost games, had brought nothing in phase 2. It needs them: without them, the matches that show the hole are
rare.

**2. Several populations.** Four populations learn, each on its own. Then their champions play the same 2,000
new matches against random movers, and the one that loses the fewest is taken. From 96 runs with shared
credit, seeds 701 to 796:

| Populations | Loses to random | Loses to perfect, average and worst | Unbeatable |
| ----------- | --------------- | ----------------------------------- | ---------- |
| 1           | 0.50%           | 2.6%, 74.5%                         | 52 of 96   |
| 2           | 0.04%           | 0.0%, 0.2%                          | 38 of 48   |
| 4           | 0.00%           | 0.0%, 0.2%                          | 23 of 24   |

Choosing by points, with 0.8 for a draw, is worse: 21 of 24 with four populations, and without shared credit it
kept two agents with a hole. A hole is rare, so it hardly shows in the points.

**What could be left out,** 24 runs each on seeds 701 to 724, against the 24 with shared credit:

| Change                                                              | Loses to random | Loses to perfect | Unbeatable |
| ------------------------------------------------------------------- | --------------- | ---------------- | ---------- |
| none                                                                | 0.5%            | 1.9%             | 13 of 24   |
| agents of the same generation are no opponents, only old champions  | 0.6%            | 2.9% (p = 0.72)  | 18 of 24   |
| no agents as opponents at all                                       | 1.1%            | 11.7% (p = 0.007) | 4 of 24   |
| bring back what good agents did worse in than the best, not only lost | 1.1%          | 4.8% (p = 0.02)  | 1 of 24    |

So the opponents are old champions and random movers. In the last row, matches that could have been won in place of
drawn filled the memory and pushed the lost ones out.

### Checked and dropped

- **Swiss pairing.** It did no better than pairs at random, 19.3% against 16.0% (12 runs each, first sketch),
  and it means that no two agents play the same games.
- **Glicko-2 in training.** After one update from equal ratings, its order is exactly the order of plain
  points. Updating after every round goes against its author's advice of
  [10 to 15 games in a rating period](https://www.glicko.net/glicko/glicko2.pdf), and brought little: the
  rank agreement with true strength went from 0.827 to 0.829 with random pairs, and from 0.832 to 0.846 with
  Swiss ones.
- **Shared credit without lost games that come back.** No clear gain in four comparisons, two of them with 12
  runs a side.
- **A hall of fame and varied openings.** Each looked a little better than without in the first sketch, and
  neither clearly (12 runs a side). The hall stays in the design as a source of opponents.

## What was built

[`ReplayTournament`](../../../packages/tournament-strategy/README.md) scores one population. `Training` in
`packages/tictactoe-demo` runs four of them, each in a worker of its own, and picks the champion.

- **Settings:** `matches`, 1,600 for each agent in a generation. 160 was not clearly worse (12 runs). Everything
  else is a constant, because no value was clearly better: half of the matches may be old ones, half of the opponents are
  champions, a champion moves at random a quarter of the time.
- **More than two players:** a match has as many seats as the game needs, or one.
- **A game must offer** one function: play these matches with these players, and say how well each did, from 0
  to 1. The same seed must give the same match.
- **All in one thread:** neat-js can only send genomes and a seed to its workers, not a list of matches. A
  population plays 160,000 matches in a generation, and that takes about a quarter of a second, because an
  agent's move in each position is worked out once and kept. So a worker runs a whole population.
- **The start** with all links, and one species, are the defaults of neat-js since 0.8. So tic-tac-toe sets nothing but
  the activations.

## What it does

`product.mjs` trains with the finished code, in rounds of 10 generations as the page does. Each training has four
populations of 100 agents. 12 trainings with the settings that the page starts with, on neat-js 0.8:

| After generation | Loses to random, average and worst | Loses to perfect, average and worst | Cannot be beaten |
| ---------------- | ---------------------------------- | ----------------------------------- | ---------------- |
| 10               | 8.4%, 13.8%                        | 33.0%, 82.0%                        | 0 of 12          |
| 30               | 1.6%, 3.8%                         | 7.5%, 32.7%                         | 0 of 12          |
| 50               | 0.4%, 0.8%                         | 2.3%, 8.7%                          | 2 of 12          |
| 70               | 0.1%, 0.7%                         | 0.8%, 8.7%                          | 6 of 12          |
| 100              | 0.0%, 0.1%                         | 0.1%, 0.5%                          | 10 of 12         |

- **100 generations take about 35 seconds** with four workers on a busy laptop.
- **Before neat-js 0.8,** with the same start built by hand, it was 24 of 24 after 100 generations. The two do not
  differ clearly (p = 0.11), and nothing had to be set by hand any more.
- **The activation of hidden nodes makes no clear difference.** With `GELU` in place of `Tanh`, on the same 12 seeds, 11
  cannot be beaten after 100 generations. After 70 it was all 12, against 6. That is a hint for `GELU`, but nobody
  planned to look at generation 70. The page starts every method with the function that neat-js uses for it.
- **The choice between the populations is what makes it safe.** Each population alone ends with an agent that cannot be
  beaten in 21 of 48 cases, and 6 of 48 keep a hole of more than 10%.

These were measured with neat-js 0.7, and not again:

- **A stuck population stays stuck for long.** 28 populations were followed for 300 generations. After 100, 16 had
  had an agent that cannot be beaten, after 200 it was 19, and after 300 it was 22. To start a stuck one anew might be
  faster, since half of the new ones get there in 100. That was built and taken out again: with four populations the
  gain would be too small to measure. It may pay off where there is room for only one.
- **They draw games that they could win.** Against random moves they get about 0.83 points a game (a draw is 0.5), and a
  perfect player gets 0.94. With 0.5 for a draw in training in place of 0.8 they get a little more, but learn slower: 7.6%
  losses to random in place of 1.3% after 30 generations (8 runs on the same seeds, p = 0.009), and 3 of 8 cannot be
  beaten after 100. So it stays at 0.8.

## What the visitor gets

`page.mjs` opens the built page as a new visitor, with four workers, and clicks random squares without a pause for two
minutes. Then it examines the next opponent. Each run is a new browser.

| Page                                     | Loses to random      | Loses to perfect     | Cannot be beaten | Generations |
| ---------------------------------------- | -------------------- | -------------------- | ---------------- | ----------- |
| before this project                      | 13.8% (11.5 to 17.9) | 18.0% (11.6 to 25.8) | 0 of 6           | 190 to 210  |
| new                                      | 0%                   | 0%                   | 6 of 6           | 440 to 490  |

The two took turns. In the 6 new runs, 9 of the 24 populations had an agent that can be beaten, and one of those a hole of
22%. The playoff kept them from the visitor.

This is the last of three measurements. The first two were with neat-js 0.7:

- **The first build** gave 4 of 6, and the old page 0 of 6. The four populations on the page were the same population
  four times: text added to a random seed does nothing
  ([261225-agents-seed-suffix](../../tickets/open/261225-agents-seed-suffix.md)). The runs in Node had typed seeds, and
  there it works. So those six runs show what one population does.
- **With the seeds repaired** it was 12 of 12.

A visitor who plays at normal speed trains less than this, because the page trains 10 generations for each match. The
setting "generations per match" goes up to 100.

## The other methods

After 100 generations, measured as in "What it does":

| Method        | neat-js | Runs | Loses to random, average and worst | Loses to perfect, average and worst | Cannot be beaten |
| ------------- | ------- | ---- | ---------------------------------- | ----------------------------------- | ---------------- |
| NEAT          | 0.8     | 12   | 0.0%, 0.1%                         | 0.1%, 0.5%                          | 10 of 12         |
| CPPN          | 0.8     | 4    | 0%                                 | 0%                                  | 4 of 4           |
| NEAT          | 0.9     | 2    | 0%                                 | 0%                                  | 2 of 2           |
| CPPN          | 0.9     | 2    | 0%                                 | 0%                                  | 2 of 2           |
| HyperNEAT     | 0.9     | 3    | 8.3%, 9.2%                         | 11.4%, 17.9%                        | 0 of 3           |
| ES-HyperNEAT  | 0.9     | 3    | 9.4%, 11.8%                        | 21.4%, 29.9%                        | 0 of 3           |
| DES-HyperNEAT | 0.9     | 3    | 9.1%, 9.7%                         | 20.2%, 22.5%                        | 0 of 3           |

With 0.9, 100 generations take 23 to 26 seconds with NEAT, CPPN and HyperNEAT, 32 to 39 with ES-HyperNEAT and 39 to 61 with
DES-HyperNEAT, which was stopped after 15 minutes on 0.7
([261225-agents-time-des-hyperneat](../../tickets/closed/261225-agents-time-des-hyperneat.md)).

All five stay on the page, because it is a showcase of them. The page says that the three HyperNEAT methods play worse
here. The game never waits for a slow one.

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
| 2   | [what limits training](../../tickets/closed/261225-agents-ttt-limits.md)                  | done                     |
| 3   | [one tournament](../../tickets/closed/261225-agents-ttt-tournament.md)                    | done                     |
| 4   | [the real champion](../../tickets/closed/261225-agents-ttt-champion.md)                   | done                     |

Found on the way, and fixed: [HyperNEAT cannot say no](../../tickets/closed/261225-agents-ttt-hyperneat-signs.md).
Also done: [time DES-HyperNEAT and ES-HyperNEAT again](../../tickets/closed/261225-agents-time-des-hyperneat.md).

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
| `watch.mjs`          | why the hole stays open: who answers the corner, generation by generation  |
| `paired.mjs`         | conditions against one of them, on the same seeds                          |
| `playoff.mjs`        | several populations, and ways to choose between their champions            |
| `product.mjs`, `product-table.mjs` | trains with the finished code, and prints the results        |
| `page.mjs`           | plays on the built page for some time, and examines the next opponent      |
| `page-options.mjs`   | the old page's tournament settings                                         |
| `glicko.mjs`         | Glicko-2 against plain points                                              |

A run repeats exactly from its seed, except with the old page's score, which uses `Math.random`. That score
(`"score": "page"`) needs `GlickoStrategy`, which is in this repo up to commit f7473993.

The numbers up to "What closes it", and the scripts behind them, are from neat 0.7. `product.mjs` and `page.mjs` go with the
code in this repo. `page.mjs` reads the training that the page saves for NEAT with `Tanh`, so for the old page change that name
to `GELU`, and examine it with neat 0.7: from 0.8 on, networks read their inputs differently.

## Not checked

- Phones and slow machines. The numbers are from one laptop.
- Playing against people.
- Whether any of this helps hexagonoids. That study has begun.
- What neat-js could do to make this easier: send a list of matches along with the genomes to a worker. Then one
  population could use all workers, and no session would have to run inside a worker.
