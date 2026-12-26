# Hexagonoids agents that fly well

**Question:** why did agents never learn to play hexagonoids well, and what makes them?
**Answer:** two things were wrong. The training score gave random buttons as much as a pilot with five times the
points. And agents saw places and speeds, but not what follows from them, so none of them got out of the way of a
rock. With a score in points and 30 numbers that say what is dangerous and where to aim, agents fly, aim and dodge.

## Done means

- Trained agents beat the simple rule-based pilot in whole games. **They did with quick hands**, after 90 million ticks in 11 of
  12 runs. With slow hands and a score for natural flying they do not: the miner makes 10,758 points in Play (4 runs), and
  the rule-based pilot 15,633. In the arena the hunter makes 4,838, and the rule-based pilot in its place 4,920.
- They fly in a way that looks natural, so that they can take its place in the arena. **They do.**
- The opponents in the arena learn while a person plays. Next.

The sections up to "A list of heroes" were measured with the 90 numbers that agents saw then, and with quick hands. Their
scripts and settings are in the git history, in commit `254fbb26`. What holds today is in
[Pilots for the arena](#pilots-for-the-arena).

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

Everything from here to "How they flew" is measured with neat 0.8, which has all links from the start, a bias on every node
and one species by default. Each run is 30 million ticks and has its own seed. The number is the average of the runs,
with the lowest and the highest.

**Start weights.** 12 runs each:

| Links at the start, and steps      | After 5 million | After 15 million | After 30 million         | Against the defaults |
| ---------------------------------- | --------------- | ---------------- | ------------------------ | -------------------- |
| **up to 4, steps up to 1.5**       | 6,919           | 10,794           | 14,343 (11,139 to 19,686) | p = 0.005           |
| up to 0.5, steps up to 0.5 (the defaults) | 1,626    | 4,845            | 9,857 (5,154 to 15,539)  |                      |
| up to 1, steps up to 0.2 on all links | 3,493        | 6,150            | 9,384 (3,114 to 15,351)  | p = 0.76             |

The first row is far ahead early, and that counts when agents start from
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

## How they flew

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

## Pilots for the arena

Everything here is measured with NEAT, 100 networks and 8 flights each. Training is given in seconds of computing in one
thread, because arena games cost eight times as much as flying alone. Life, kills and the rest come from flights that
training never saw. "The person" is played by the rule-based pilot, which makes about 15,600 points in Play. Most
rows are only 3 or 4 runs, so small differences mean nothing.

The settings were found one after the other, in the order of the sections. So the first tables are not what the game does
today. "The three pilots" and "How they fight" are.

### They did not dodge

With the old inputs, hunters lived 6 to 10 seconds and shot down a "person" every 5 seconds. Harder rules for the score did
not make them careful. So they flew in Play without a gun, and were paid only for moving. A ship that does nothing lives 28 seconds
there, and one that flies straight ahead 26. NEAT got to 196 seconds and CMA-ES to 714. With eight more numbers that say what is
about to hit the ship, it was 238 and **1,754** seconds. Places and speeds do say it too, but it takes a product
and a division to get it out of them, and a small network cannot do that well.

So the inputs now carry the judgement: danger in eight directions, and sights that say how far to turn. Each input adds
four links to find, so the rest had to go. The same 100 seconds of training:

| Inputs                                       | Arena, points for a ship | Play, points for a ship |
| -------------------------------------------- | ------------------------ | ----------------------- |
| 122: places, speeds and other ships          | 549                      | 3,732                   |
| 134: the same, danger and sights             | 660                      |                         |
| 78: danger, sights, closeness of rocks and ships | 781                  |                         |
| **30: the same, with one number for each**   | **1,262**                | **9,409**               |

### Hands

Four hunters with the ship's own trigger shoot down the person every 5 to 8 seconds. What works is a pause between shots
together with an aim that is off, in the same way for 0.6 seconds:

| Hunter, four of them in the arena | The person lives | Kills a minute | A hunter lives |
| --------------------------------- | ---------------- | -------------- | -------------- |
| The rule-based pilot, to compare  | 36 s             | 1.1            | 33 s           |
| 0.3 s between shots               | 8 s              | 5.5            | 7 s            |
| 0.6 s                             | 15 s             | 2.2            | 11 s           |
| 0.6 s, up to 40° off              | 20 s             | 1.1            | 14 s           |

These are after 100 seconds of training. After 300 seconds, hunters with 40° made 2.5 to 6.6 kills a minute, so the game
uses up to 80°. It costs the miner points: its trigger is as slow as everybody's.

### A score that makes them fly

Miners with the old inputs, 6 runs of 30 million ticks each. "In motion" is the share of the time at a fifth of the top
speed or more. The rule-based pilot is in motion 60% of the time, and 66% of its shots hit.

| A hit counts                                           | Points a minute | In motion | Shots that hit |
| ------------------------------------------------------ | --------------- | --------- | -------------- |
| always                                                 | 4,558           | 24%       | 10%            |
| in full only in motion                                 | 4,109           | 70%       | 9%             |
| always, and a shot costs 10 points                     | 5,283           | 22%       | 16%            |
| in full only in motion, and a shot costs 10 points     | 5,737           | 70%       | 16%            |
| **in full only in motion, and when 3 in 10 shots hit** | **6,139**       | **67%**   | **15%**        |

A price for each shot does about as well as the last row. But it has to fit the points that a goal pays, and the share of
hits fits every goal.

With the new inputs miners aim, but in half of the runs they wait for rocks and move only to shoot. So the share of
the time in motion counts too. 6 runs, 100 seconds each:

| Hits count in full only                             | In motion, each run        | Shots that hit | Lives |
| --------------------------------------------------- | -------------------------- | -------------- | ----- |
| in motion                                           | 51, 52, 57, 59, 81 and 95% | 32%            | 36 s  |
| when the ship is in motion 60% of the time          | 51, 55, 57, 60, 69 and 74% | 32%            | 74 s  |
| **both**                                            | 60, 63, 75, 79, 80 and 88% | 31%            | 62 s  |

All of these count in full only for a flight of a minute. Pay for each second in motion makes a miner hide: with 3
points a second it lives three minutes and makes a third of the points.

### Buttons and start weights

A button used to be pressed when its output was above 0.75. **Above 0.5 is better**: miners make 1,690 points for a ship and
1,158 with 0.75 (14 runs each, two sets of seeds, p < 0.001). For hunters it is the same, 641 and 578.

It also ends the need for the large start weights of the section above. They only made up for the high bar. After 60 seconds, 6
runs each, points for a ship:

|            | 0.75, defaults | 0.75, large weights | **0.5, defaults** | 0.5, large weights |
| ---------- | -------------- | ------------------- | ----------------- | ------------------ |
| Miner      | 731            | 1,555               | **2,636**         | 2,015              |
| Hunter     | 145            | 531                 | **833**           | 632                |

The two halves have other seeds. So nothing is set for NEAT any more.

### How hard they are to beat

In the arena, a ship shot down is worth so much that hunters fly straight at everything. Pay for each second in motion
keeps them peaceful. It is the dial for how hard they are. With 0.5 and the defaults, 4 runs of 200 seconds each:

| Points for a second | Hunter: kills a minute, life | Generalist: kills a minute, life | Four of them: the person lives |
| ------------------- | ---------------------------- | -------------------------------- | ------------------------------ |
| 20                  | 3.0, 19 s                    | 2.7, 22 s                        |                                |
| 35                  | 1.8, 28 s                    | 1.7, 24 s                        | 15 and 17 s                    |
| 60 (large weights)  | 0.5, 32 s                    | 0.6, 34 s                        | 35 and 35 s                    |

Four rule-based pilots give the person 33 seconds. The game uses **45 for the hunter and 60 for the generalist**, so that the
hunter is the one to fear.

### The three pilots

The goals and hands of the game, on 4 new seeds each, after 300 seconds of computing:

| Pilot             | In motion      | Shots that hit | Turns back and forth | Key presses  | Lives | Ships a minute |
| ----------------- | -------------- | -------------- | -------------------- | ------------ | ----- | -------------- |
| Rule-based, Play  | 60%            | 66%            | 1.9 a second         | 4.4 a second | 160 s |                |
| Miner, Play       | 78% (62 to 93) | 31%            | 0.9                  | 3.4          | 77 s  |                |
| Rule-based, arena | 73%            | 72%            |                      | 4.6          | 33 s  | 1.1            |
| Hunter, arena     | 90% (85 to 92) | 10%            | 2.2                  | 5.0          | 37 s  | 0.9            |
| Generalist, arena | 88% (79 to 93) | 10%            | 2.3                  | 5.2          | 42 s  | 0.5            |

They fly like this early. After 15 seconds of computing the miner is in motion 63% of the time, and the others 85%. What
grows after that is how long they live: hunters from 18 to 37 seconds, generalists from 18 to 42, miners from 44 to 77.

![The first 20 seconds of three flights of each pilot](flight-paths.svg)

Always the first seed and the first three games, so these are not the best ones.

### How they fight

Four opponents of one kind, 24 games of three minutes. "The person" is the rule-based pilot.

| Opponents            | The person lives | The person's kills a minute | An opponent lives | Its kills a minute | Of these the person |
| -------------------- | ---------------- | --------------------------- | ----------------- | ------------------ | ------------------- |
| rule-based           | 34 s             | 1.0                         | 33 s              | 1.1                | 0.3                 |
| hunters              | 30 s             | 0.5                         | 38 s              | 0.6                | 0.4                 |
| miners               | 49 s             | 0.6                         | 24 s              | 0.3                | 0.2                 |
| generalists          | 42 s             | 0.3                         | 49 s              | 0.3                | 0.2                 |
| **all three, mixed** | **31 s**         | **0.4**                     | **30 s**          | **0.5**            | **0.3**             |

- **For the person, a mixed arena is about as hard as today's.** The hunter is the dangerous one.
- **They are harder to hit than rule-based pilots.** The person shoots down half as many.
- **Most opponents are lost to rocks**, not to shots.
- **They get more careful with time.** The hunter makes 2.0 kills a minute after 60 seconds and 0.9 after 300. If hunters turn out
  too tame in long games, lower the pay for each second.

Against a gun that never moves (`arena.mjs --still`):

| Opponents            | It lives | Its kills a minute | It is shot down, a minute | An opponent lives |
| -------------------- | -------- | ------------------ | ------------------------- | ----------------- |
| rule-based           | 17 s     | 6.1                | 0.5                       | 18 s              |
| hunters              | 17 s     | 3.3                | 0.9                       | 32 s              |
| miners               | 19 s     | 4.0                | 0.3                       | 19 s              |
| generalists          | 23 s     | 1.0                | 0.2                       | 60 s              |
| **all three, mixed** | 19 s     | 2.6                | 0.4                       | 29 s              |

So standing still pays less than half as much against them, because they are hard to hit. But only the hunter goes for a ship
that stands still, and rocks still end most of its lives. The gun's aim is exact here and its trigger is free, which no
person has.

### Settings that were looked at again

- **100 networks or 25 makes no clear difference in the first minute.** Points for a ship after 60 seconds, 4 runs each: miner
  2,443 and 1,534, hunter 1,074 and 738, generalist 656 and 720. With 25, new heroes come four times as often. After 200
  seconds, with an older version of the goals, 100 were ahead for all three. So it stays at 100.
- **More flights for each network, or half of them alone in Play, bring nothing** in the arena.

## How fast it trains

Seconds for 12 generations in one thread, after the first four:

| Goal       | Before | Now  |
| ---------- | ------ | ---- |
| miner      | 7.9    | 6.5  |
| hunter     | 29.6   | 14.6 |
| generalist | 32.7   | 14.7 |

More than half of the time of a hunter went to the rule-based pilots it trains against, to one function that thinks ahead.
It now rules out what cannot matter before it does the exact sums, so an arena with four opponents runs in 11 µs a step, down
from 31. The rest came from a list of places that the engine built in every step and hardly used: a step with ten rocks takes
0.78 µs, down from 0.97. All games are the same as before, to the last bit: `same.mjs` compares them.

The three populations share one pool of workers. First 20 seconds, one run each, on a computer with 10 fast and 4 slow
cores that other programs were using too:

| Workers | Generations a minute | A worker has work | A worker gets a core |
| ------- | -------------------- | ----------------- | -------------------- |
| 1       | 63                   | 99%               | 99%                  |
| 2       | 114                  | 99%               | 99%                  |
| 3       | 159                  | 99%               | 99%                  |
| 4       | 195                  | 99%               | 96%                  |
| 6       | 273                  | 99%               | 98%                  |
| 8       | 297                  | 99%               | 94%                  |
| 13      | 330                  | 99%               | 73%                  |

- **Nobody waits.** While one population waits for its slowest flight, the workers fly for the other two. The thread that
  breeds the populations is busy for at most a fifth of the time, and collecting garbage takes 1 to 4%.
- **The cores run out.** From about eight workers on there is no fast core left, and the same 110 generations take 30% more
  computing time with 13 workers than with 4. Only cheaper flights help against that.
- **A worker holds 150 MB, and about 20 MB of that is data.** The rest is where V8, which runs the code in Node and in
  Chrome, puts new things. It soon lets that space grow to 128 MB. In Node, `resourceLimits: { maxYoungGenerationSizeMb: 6 }` for
  a worker brings it down to 4 MB at the same speed. A web page cannot set that, so there only fewer workers help.
- **`close()` gives everything back.** Opened and closed four times, the workers are gone each time. The memory follows within
  ten seconds, and what stays does not grow.

`pool.mjs` measures this. In a browser it is not measured with nothing else running.

## What to build

The pilots are done, and they fly behind the same interface as the rule-based pilot (`createHeroPilot`). Next is
[training them while a person plays](../../tickets/open/261225-agents-learning-pilots.md):

1. **Three populations** in the background, with one shared set of workers. NEAT for all three, until HyperNEAT and CPPN are
   compared for the same computing time.
2. **The best networks of the last generation** as the heroes that fly in the arena. A ship that comes back takes the
   newest. Until there is one, a rule-based pilot flies.

**The owner decides** whether a search that changes only the weights goes into neat-js, next to NEAT and with the same
workers and sessions. It is about 60 lines here (`es.mjs`).

**A faster way to run a network** would help all of it. `fast.mjs` gives exactly the same outputs as neat-js and
doubles the speed of training on a busy computer, measured with 90 inputs. It is on its way into neat-js itself.

## Still to measure

- NEAT, CPPN and HyperNEAT for the same computing time: `node run.mjs algorithms`. It waits for settings that fit HyperNEAT
  and CPPN. `layout.mjs` says what kind of number each input is, so that each kind can get a layer or a plane of its own.
- Points after 1, 2, 5 and 10 minutes from nothing, in a browser, with three populations. Seconds for each generation, frames
  per second and the longest pause on the page.
- Whether pilots that train against heroes get better, or only learn to beat each other.

## Not checked

- How a person does against these pilots. The person here is always the rule-based pilot.
- Runs longer than 90 million ticks.
- ES-HyperNEAT and DES-HyperNEAT.
- Networks with hidden nodes in CMA-ES.

## In this folder

Build the packages first. Some experiments above ran with inputs, hands or goals that are gone, and only their results
are kept. Results go to `out/`, which git ignores.

| File                    | What it does                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------- |
| `layout.mjs`            | what each of the 30 inputs is, and a place on a map for every input and button        |
| `experiments.json`      | the experiments that can still run: their seeds, runs and settings                    |
| `run.mjs`               | `node run.mjs <experiment>` runs one and writes `out/<experiment>.jsonl`              |
| `table.mjs`             | `node table.mjs <experiment> "<row to compare with>"` prints the results              |
| `train.mjs`             | one training run with neat-js, for a number of ticks or for a computing time          |
| `es.mjs`                | one training run with CMA-ES                                                          |
| `flight.mjs`            | one flight, and what a person would notice about it                                   |
| `arena.mjs`             | what a person meets in the arena: `node arena.mjs "<experiment>/<condition>"`          |
| `paths.mjs`             | pictures of flight paths                                                              |
| `pilots.mjs`, `fast.mjs` | pilots that never learn, and a faster way to run a network                           |
| `still.mjs`             | what it pays to stand still ([ticket](../../tickets/open/261225-game-standing-still.md)) |
| `pool.mjs`              | how fast the three populations train with so many workers, and what those hold        |
| `same.mjs`              | whether a faster engine still plays the same games                                    |
| `browser/speed.mjs`     | how fast games run in browser workers                                                 |
