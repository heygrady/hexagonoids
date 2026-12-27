---
title: What pilots could learn next
status: open
track: agents
created: 2026-12-26
updated: 2026-12-26
---

The pilot training rests since 2026-12-26 ([where it stands](../../projects/04-living-world/README.md#where-the-pilots-stand)). These are
all ideas that are left, the best one first. Each has to win at the same computing time, with two seeds or more, in worlds that no
training saw.

## In the middle of it: which of them are the best?

**The question.** A generation keeps its best fifth. With eight flights each, that choice is almost pure luck. The owner wants each generation to
choose the really best ones, with fewer mistakes. A lost ship is away for four seconds (`ARENA_RETURN_PERIOD`), and its population learns until
then (`learnOnDeath.ts`). That is six to eight generations today. So the setting has to win **in the same computing time**, and not for the same number of generations.

**As it stands:** the game keeps its eight flights, and nothing in it has changed. The likely answer is 40 for hunters and generalists, because 40 to 80 won or were as good in every run so far, and
40 fit into the four seconds. Do it when a second seed says the same. If the new score below wins too, fewer may do.

### Settled

Each network of four populations flew 1,600 or 3,200 times. Some flights chose, and other flights said how good the chosen ones really are (`flights.mjs`, `judge.mjs`).

| | Hunters, 50 generations | Hunters, 500 | Generalists, 500 | The owner's hunter, 4,600 |
| --- | --- | --- | --- | --- |
| Networks really differ by | 16% | 6.5% | 7.7% | 9.4% |
| A score of eight flights is off by | 98% | 80% | 77% | 87% |
| Of that score is real | 2.6% | 0.7% | 1.0% | 1.2% |
| Flights until half of it is real | 280 | 1,200 | 840 | 660 |
| The chosen fifth is really better by, with 8 flights | 3.9% | 0.7% | 1.2% | 1.5% |
| with 40 | 7.2% | 1.5% | 2.2% | 2.9% |
| with 80 | 9.4% | 2.0% | 2.7% | 3.8% |

- **Ten times the flights choose about 2.5 times as well.** That is the root of ten, more or less. So more flights cost more than they bring for each generation,
  and win only where eight flights no longer lead anywhere.
- **Rounds, in which the better ones fly more, are hardly better** than the same number for all: 1.6% against 1.5% for the young hunters. After 16 flights the order is still nearly chance.
- **A number that follows the measured error** would ask for the upper limit nearly from the start: 280 flights at generation 50 already.
- **The same seeds for all do not help.** Networks of one world share none of the luck of their flights. Even from the same seat in the same world it would probably not last (this is an argument and not a measurement): after a few
  seconds each pilot has flown and shot differently, and meets other rocks. Close calls are short, and there about 40% of the luck is shared.
- **More flights need more worlds.** The close calls belong to a world, four for each network. In the runs called `many` 80 flights were in two worlds, with
  eight close calls as before, and that lost a quarter of the gain. On the branch `study/flights` a world always has four flights.
- **Why the miner takes 2.5 times as long: it lives longer.** A flight of the owner's miner lasts 50 seconds on average, and one of the hunter 12. One in ten goes on
  until the limit of 119 seconds. From 30 seconds on a flight counts in full. With a limit of 40 seconds (`maxTicks`) a generation takes 59% of the time, and with 30
  seconds 48%. Whether it learns as well then is open.

### Open, best first

1. **A score with less luck, from the same flights.** `measure.mjs` compared 25 ways to turn the recorded flights into a score. "Worth" says how many times as many
   flights today's score needs to say as much. The first number is for the score of today, the second for the points of the game.

   | Score of a world with four flights | Hunters, 50 | Hunters, 500 | Generalists, 500 | The owner's hunter |
   | --- | --- | --- | --- | --- |
   | **Root of (points a minute x travel x aim) x share of close calls** | 1.0, 1.8 | 2.2, 3.6 | 1.7, 3.2 | 2.1, 2.3 |
   | The same without the aim | 1.2, 2.4 | 3.0, 5.5 | 2.2, 3.6 | 2.7, 2.6 |
   | Points a minute x travel x aim x close calls squared | 0.7, 1.2 | 2.2, 3.5 | 1.4, 2.9 | 1.9, 2.1 |
   | Today's score, but the root, the logarithm or a limit for each flight | 1.2 to 1.4, 1.3 to 1.7 | 1.0 to 1.2, 1.4 to 2.9 | 0.8 to 1.2, 1.1 to 1.4 | 1.2 to 1.3, 1.3 to 1.5 |
   | The median flight | 0.3, 0.4 | 0.8, 1.8 | 0.6, 1.1 | 0.5, 0.6 |
   | Close calls alone | 0.1, 0 | 0.3, 0 | 0.5, 0.1 | 0.1, 0 |
   | The share of time in motion alone | 0, 0 | 4.1, 0.1 | 5.0, 4.6 | 4.1, 2.8 |
   | A mixture with weights from another grown population | 0.1 to 0.7, 1.2 to 4.6 | 3.7 to 5.6, 3.4 to 13.7 | 3.5 to 5.7, 1.7 to 5.9 | 3.9 to 4.5, 3.5 to 4.0 |

   **The first one is the candidate.** It says more in every population but the youngest, and it still takes points off for spraying shots and for standing still. The reason: how long a ship
   lives is mostly luck, and points a minute leave that luck out. What it might teach wrongly is not to care about a short life, because only the close calls speak against
   that. So look at the length of life in the exam. Without the aim it would allow spraying. The mixture is off for young populations. The time in motion alone would be a pilot that only flies around.
   It is built (`root` and `root24`, on the branch `study/flights`), and **no population has learned with it yet**.
2. **Few or many flights in the same time.** The first runs say many: points of 3,000 turns after 450 seconds of computing from the same start, right to about 60.

   | Flights for each network | Hunter (1) | Generalist (2) | The owner's hunter |
   | --- | --- | --- | --- |
   | 8, as today (`on`) | 4,818 | 5,251 | 4,006 |
   | 40 (`f40`) | 4,816 | 5,915 | not run |
   | 40 on average, in rounds (`stages`) | 4,901 | 5,934 | not run |
   | 80 (`many`) | 5,267 | 5,682 | 4,735 |

   It is one training each. What is missing: 40 flights for the owner's hunter (`f40 hunter 11 450s`, ready), other seeds (`fork.mjs squared-hunter-2 f40`), and a start from nothing, where eight may
   still be better: then few flights at first, and more from about generation 100 on.
3. **A limit of 30 or 40 seconds for a flight of the miner.** See above. Try it from `squared-miner-1` or from the owner's miner.

### How to go on

The scripts are in `.devnotes/projects/04-living-world/deep`, and the populations and frozen builds in the ignored folder `out` next to it, in the worktree of the branch `docs/pilots-rest`.
The owner's archive of 2026-12-26 has a copy of all of `out`, also of the runs that lost. The branch `study/flights` has the trial code. Two tests fail there, because they expect today's score.

```sh
cd .devnotes/projects/04-living-world/deep
# Six runs are ready, from the same starts as all others. Two cores, about 25 minutes.
printf 'root hunter 1 900s\nroot generalist 2 900s\nroot hunter 11 450s\nroot24 hunter 1 900s\nroot24 generalist 2 900s\nroot24 hunter 11 450s\n' > ../out/queue.txt
./slots.sh ../out/queue.txt
./progress.sh
# The exam: 3,000 turns, a minute and a half for each run. Compare with `on-...`, which is today's training for the same time.
node exam.mjs on-hunter-1@900s root-hunter-1 on-generalist-2@900s root-generalist-2 on-hunter-11@450s root-hunter-11
node dodge.mjs --moments 800 on-hunter-1@900s root-hunter-1
```

It wins when it has more points than `on-...` in all three, and its ships do not live shorter. Then: take the commits of `study/flights`, add tests for `scoreFlights` and for the stages (or leave the
stages out), write the reason into `docs/goals.md`, a changeset for the environment and the demo package, and look at every place that shows a score: the root is a much smaller number.
Saved populations go on as they are, because a score is only compared within a generation.

**The number of flights for the game,** if more win: `games` in `createTraining`, eight today. At least one generation has to end within the four seconds, by the measured time of the last one, and fewer
when several populations share the workers or lessons wait. The owner's recordings have 390 to 520 ms for a generation of hunters or generalists on Home, 1,270 ms for miners, and up to 2,500 ms
with 30 ships in the overseer. So 40 flights would fit for hunters, and 16 to 24 for miners.

**Runs that exist** (`<variant>-<goal>-<seed>`, see `variants.mjs`): seed 1 and 2 go on from 500 generations (433 and 456 s of computing), seed 11 from 100 copies of the owner's hunter at 0 s. `on` is today's training, `f40` has 40 flights for
all, `stages` 40 on average in rounds, `many` 80 in two worlds. No training was running when this was written.

## All ideas that are left

**A flight** is one ship, from the start to its first crash. Today a generation is 800 of them, eight for each of 100 networks, about 18 seconds of
the game each. Hunters and generalists also get 800 close calls of three seconds, which is a sixth on top. A new population of 500 generations
is 400,000 flights. The costs are in flights too, because a faster engine changes what is cheap.

| Idea | What it could bring | What it costs | In flights |
| ---- | ------------------- | ------------- | ---------- |
| **Moments for aiming**, in the form that taught dodging: a rock or a ship is in reach, all networks fly the same moment, and what counts is the share that they hit with few shots | Aim is the largest gap that is left: 30% of their shots hit, and 59% of a rule-based pilot's. Close calls made a fifth more points | Two days | A sixth more for a generation |
| **Visitors** (the owner's idea of worlds that send their best): the best tenth of a young population moves into an old one | Tried twice: within ten generations nothing is left of the old family. So it is a new start with a head start, and as good as the young ones alone. Worth it for old populations that learned without close calls: 26% of these moments end in a crash for them, and 9 to 11% afterwards. Only when the owner chooses it, and the old population is kept | A day, for a button in the settings | 400,000 for the young ones, unless a colony has them already |
| **The gun with heat** (the owner's): a burst, then it tapers off and cools down. The pilot sees its heat, and early hits of a burst may count more | Shooting that one can read on the screen, and no pause that only pilots have. Holding fire must stay worth less than aiming | Engine, sound and inputs, so a clean start for all saved pilots | None more for a generation. 400,000 for each population that starts again |
| **Weights only**: a search such as an evolution strategy polishes the best network | In an old study it made 2.6 times NEAT's points for the same work, and it is made for scores with much luck | A new part for neat-js, about three days | The same. It would rather have 800 networks with one flight than 100 with eight |
| **More rocks in training**, when a person plays High or Max | A third fewer crashes into rocks there. But fewer points at the same computing time, so it is no win yet | [Measured](../../projects/04-living-world/README.md#the-amounts-of-rock). The code is an hour of work | The same number, but each takes two to three times as long |
| **Close calls for ships and shots** | Fewer deaths by ships. Crashes between ships are rare, a third of one a minute | Shots need new inputs, because pilots do not see them | A sixth more, or as much again if the other ships of a moment fly too |
| **A form for the miner**: close calls count only for what it earns above today's miner, or only near rocks | It dies 3.5 times a minute at rocks. With plain close calls it hides | One try, half a day. In long sessions it lives 40 s already | A sixth more |
| **A school** (the owner's): fly to a place, shoot at a rock, then the arena | A faster start. A hunter is decent after 50 to 200 generations already, so there is little to win | Two days | About 80,000 before the arena, and short ones |
| **Settings that evolve too** (the owner's): each network carries its own size of mutation | Steps that get smaller by themselves. A third of the size, by hand, [did not help](../../projects/04-living-world/README.md#why-they-stop-getting-better) | A change in neat-js | The same for a generation, but it needs scores with less luck |
| **The endless arena** (the owner's): no generations, a pilot that dies is replaced by a child of those that live | A world that never stops, and it fits the overseer. The luck of a single life is as large there | A new kind of evolution in neat-js, a week | One for each new pilot |
| **A fair view** (the owner's): pilots see only what a screen shows | Fairness, and pilots that can be surprised. They would get weaker | One number in the encoding, and a clean start | 400,000 for each population |
| **Lessons from the overseer**: moments that the overseer or a person makes | A person's own style becomes a lesson | Two days, after the overseer has been played | A sixth more |
| **Predict the scene** (the owner's): extra outputs that say what comes next | Little, probably: two inputs that say what turning would bring changed nothing | A day, and a clean start | None more |
| **Trim large networks** | Less computing: 2.1 s for a generation with 1,108 links, 0.9 s with 220. With 500 links the hunter keeps about 91% of its points, with 300 about 83%. It does not learn again because of it | `trim.mjs` does it. A day to put it into the app | None |

## When flights are cheap

- **Ten times the flights for each network:** see above.

- **A larger population** is the other use of cheap flights, and nobody tried it. Helpful mutations are rare now, so more children find more of them.
  1,000 networks with eight flights are 8,000 flights for a generation, as many as 100 networks with 80.
- **The two together** would be the honest test: 1,000 networks with 80 flights are 80,000 for a generation, a hundred times today's.
- **To see who is better from flights alone**, half of the difference between two scores has to be real. That takes about 800 flights for each network, a hundred
  times today's. A record of the family gives a good part of that for nothing. It was written and works, and did not make pilots better by itself.

## Measured, and not worth another try

- Eight species in place of one, links and nodes that can go again, fewer networks that fly more, and scores by family: see
  [why they stop getting better](../../projects/04-living-world/README.md#why-they-stop-getting-better).
- Two more inputs, for the danger after a turn to each side.
- Close calls from the population's own deaths: they are that already, from the same generation.
- Starting a flight in danger. Hunger. A stricter limit for the share of shots that hit.
