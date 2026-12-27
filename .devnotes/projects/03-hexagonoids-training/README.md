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

"Play" is the game that came before [the arena without
opponents](../../tickets/open/261226-game-arena-alone.md): rocks in waves around the ship, and one round. The scripts fly alone in
the arena now, so they give other numbers.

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
today. [Near a person](#near-a-person) is.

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
used up to 80°, until [the guns worked only near a person](#near-a-person). It costs the miner points: its trigger is as
slow as everybody's.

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

Four rule-based pilots give the person 33 seconds.

**With too much pay, a hunter hunts less the longer it trains**, because staying alive pays better. Four hunters against the
person, 24 games for each run. The times are those of the game with 13 workers and three populations:

| Points for a second | Runs | After        | A hunter's kills a minute | A hunter lives | The person lives |
| ------------------- | ---- | ------------ | ------------------------- | -------------- | ---------------- |
| **30**              | 3    | 15 seconds   | 3.2                       | 10 s           | 12 s             |
|                     |      | one minute   | 2.8                       | 13 s           | 13 s             |
|                     |      | two minutes  | 3.1                       | 12 s           | 12 s             |
|                     |      | five minutes | 3.1                       | 13 s           | 12 s             |
| 35                  | 3    | 15 seconds   | 2.5                       | 11 s           | 14 s             |
|                     |      | one minute   | 1.6                       | 20 s           | 18 s             |
|                     |      | two minutes  | 1.2                       | 24 s           | 20 s             |
|                     |      | five minutes | 0.9                       | 31 s           | 25 s             |

After 60 generations, which is most of a minute, 40 gave anything from tame to deadly (the person lived 10 to 52 seconds, 6 runs), 45 gave
0.4 kills a minute, and 20 gave 3.7.

The game uses **30 for the hunter**, the highest pay that does not make it tamer. Four of them are too much for a person, but
in the mix mostly one or two ships of four have a hunter. With 35 the mix gets easier than an arena of rule-based pilots within
five minutes. Pay that stops after half a minute in the air does the same as a lower pay, so it is not worth a rule of its own.

The generalist stays at 60. It gets tamer too, and that keeps the mix bearable: with 30 it is almost as hard as a hunter with 20.

### The three pilots

The goals and hands of the game on 3 new seeds, after as much training as the game does in five minutes with 13 workers:

| Pilot             | In motion      | Shots that hit | Turns back and forth | Key presses  | Lives | Ships a minute |
| ----------------- | -------------- | -------------- | -------------------- | ------------ | ----- | -------------- |
| Rule-based, Play  | 60%            | 66%            | 1.9 a second         | 4.4 a second | 160 s |                |
| Miner, Play       | 74% (64 to 79) | 33%            | 0.7                  | 3.0          | 129 s |                |
| Rule-based, arena | 73%            | 72%            |                      | 4.6          | 33 s  | 1.1            |
| Hunter, arena     | 84% (76 to 94) | 19%            | 1.6                  | 3.8          | 23 s  | 3.8            |
| Generalist, arena | 84% (79 to 92) | 15%            | 0.9                  | 3.6          | 52 s  | 0.4            |

They fly like this early. After 15 seconds the miner is in motion 70% of the time, and the others 85%. What grows after that is how
long they live: miners from 55 to 129 seconds, generalists from 23 to 52, hunters from 17 to 23. They also press fewer keys.

![The first 20 seconds of three flights of each pilot](flight-paths.svg)

The first seed and the first three games of an earlier hunter, miner and generalist, so these are not the best ones.

### What a person meets

An arena with four opponents, as in the game: the newest three networks of each population take turns. "The person" is the
rule-based pilot. 3 runs with 40 games of three minutes each:

| After                    | The person lives | The person's kills a minute | An opponent lives | Its kills a minute | Of these the person |
| ------------------------ | ---------------- | --------------------------- | ----------------- | ------------------ | ------------------- |
| rule-based pilots        | **34 s**         | 1.1                         | 34 s              | 1.0                | 0.3                 |
| 13 workers, 15 seconds   | **19 s**         | 0.5                         | 16 s              | 1.3                | 0.7                 |
| one minute               | **24 s**         | 0.5                         | 25 s              | 0.8                | 0.5                 |
| two minutes              | **25 s**         | 0.6                         | 28 s              | 0.9                | 0.5                 |
| five minutes             | **26 s**         | 0.5                         | 33 s              | 0.7                | 0.4                 |
| 6 workers, 15 seconds    | **20 s**         | 0.5                         | 16 s              | 1.2                | 0.6                 |
| one minute               | **22 s**         | 0.6                         | 26 s              | 1.0                | 0.6                 |
| two minutes              | **24 s**         | 0.5                         | 27 s              | 0.8                | 0.5                 |
| five minutes             | **29 s**         | 0.5                         | 35 s              | 0.6                | 0.4                 |

- **6 or 13 workers make no difference that a player could see.** Between the runs of one row, the person's life differs by up
  to 13 seconds.
- **It is harder than an arena of rule-based pilots**, by about a quarter. With 2 opponents it is the same (33 and 36
  seconds), and with 8 it is much harder (16 and 29 seconds).
- **They are harder to hit.** The person shoots down half as many.

The training ran with four workers, which make the same networks, only later. One minute with 13 workers is 111 seconds with
4, and 74 with 6. `learn.mjs` trains, now with three workers, and `heroes.mjs` prints the table.

After one minute, with four opponents of one kind:

| Opponents            | The person lives | An opponent lives | Its kills a minute |
| -------------------- | ---------------- | ----------------- | ------------------ |
| hunters              | 13 s             | 13 s              | 2.8                |
| miners               | 47 s             | 29 s              | 0.2                |
| generalists          | 38 s             | 39 s              | 0.4                |

Against a gun that never moves (`--person still`), the mix is shot down 3.0 times a minute in place of 5.4 for rule-based pilots.
So standing still pays about half as much, because they are hard to hit. The gun lives 17 seconds, and rocks end most of its
lives. Its aim is exact here and its trigger is free, which no person has.

### The first seconds

The same table, for the first generations. The times are the average of the three populations:

| Generation | With 13 workers | With 6 workers | The person lives | An opponent lives | In motion |
| ---------- | --------------- | -------------- | ---------------- | ----------------- | --------- |
| 1          | under a second  | under a second | 13 s             | 5 s               | 95%       |
| 5          | 2 s             | 3 s            | 16 s             | 8 s               | 83%       |
| 10         | 4 s             | 5 s            | 19 s             | 12 s              | 81%       |
| 20         | 9 s             | 11 s           | 19 s             | 15 s              | 83%       |
| 30         | 16 s            | 19 s           | 19 s             | 15 s              | 85%       |
| 50         | 32 s            | 40 s           | 23 s             | 22 s              | 84%       |

**Beginners are the hardest opponents, and not good ones.** They fly at full speed into everything and shoot on the way, so
both sides die all the time.

### Near a person

The owner played the arena with these pilots: "You tend not to see agents very often. They pop in and out. They shoot a lot."
That is right, and the rules and the goals have changed since. After 60 generations, about a minute with six workers, 3 runs with 20 games
of three minutes, four opponents, and the camera of the game on a screen of 1600 by 900:

| Opponents and person                | On screen | A visit (median) | Under 1 s | A ship shoots  | At something | Hits on the person from off screen | An opponent lives | Explosions on screen |
| ----------------------------------- | --------- | ---------------- | --------- | -------------- | ------------ | ---------------------------------- | ----------------- | -------------------- |
| before, the person cruises          | 26%       | 1.7 s            | 32%       | 70 a minute    | 69%          | 66%, 0.7 a minute                  | 23 s              | 1.6 a minute         |
| **now**                             | **67%**   | **2.1 s**        | **27%**   | **4**          | **84%**      | **14%, 0.1**                       | **15 s**          | **7.6**              |
| rule-based, with the rules of now   | 82%       | 2.5 s            | 18%       | 2              | 96%          | 10%, 0.1                           | 35 s              | 4.0                  |
| before, the person is rule-based    | 30%       | 1.7 s            | 31%       | 72             | 70%          | 54%, 0.8                           | 19 s              | 2.3                  |
| **now**                             | **69%**   | **2.1 s**        | **24%**   | **6**          | **82%**      | **10%, 0.2**                       | **12 s**          | **10.0**             |
| rule-based, with the rules of now   | 82%       | 2.4 s            | 20%       | 3              | 95%          | 8%, 0.2                            | 24 s              | 5.9                  |

"On screen" is the share of the time with at least one opponent in view. A shot is "at something" if it comes within 3° of a ship or rock. A
rule-based person lives 11 seconds now, 19 before, and 14 among rule-based ships. All three kinds of pilots are
seen equally often now, 66 to 68% of the time each. Before, it was 39% for miners, 33% for hunters and 17% for generalists.

What did it, with the cruising person. Each was measured on the way, with the other settings of that moment:

- **Opponents that wander off come in again** (`ARENA_RANGE`). On screen: 28% to 59%, trained for 20 generations.
- **An opponent's gun works only near a person** (`ARENA_GUN_RANGE`). Hits from off screen: 0.7 a minute to 0.2 with 14°, and to 0.1 with 11°. It
  also ends most of the shots at nothing.
- **An opponent that comes in is safe for two seconds**, as a person's new ship is. Before, 16% were gone within two seconds, three
  in four of them on large rocks: those come in off screen as well, so they wait along its edge.
- **A second pays only near another ship.** Without that, a gun that seldom works makes pilots stay away: after 60 generations
  hunters lived 36 seconds and were on screen 41% of the time.
- **An aim that is up to 12° off, and 1.2 seconds between two shots.** The aim was up to 80° off, so lining up a shot paid no
  better than spraying. With 80° and all the other rules, pilots fly faster and live 9 seconds, not 14.

What did nothing:

- **A shorter sight.** Agents see ships over a quarter of the globe. Trained with 30° or 21°, they were on screen as often, 28%.
- **A price for a shot that misses.** 20 points changed nothing, because a blind shot at a ship worth 1,000 still pays. 100 points
  changed nothing either, once guns worked only near a person.
- **A higher price for a crash.** With hits in full from 90 seconds on, they lived one or two seconds longer and hunted less. Pilots that were paid only
  for staying alive lived 13 seconds, before ships came in safely.

**More training keeps them near.** One run went on to 150 generations: somebody is in view 65% of the time. But a ship lives 11 seconds
then, not 13, because learned ships crash into each other. In training the others are rule-based pilots, who get out of the way.

**What it costs: more explosions.** The dial for that is the number of opponents. With three there are 5.3 a minute on the screen of a cruising person,
and somebody is in view 62% of the time. With two it is 3.0 and 51%. A longer way back after a crash, 8 seconds in place of 4, makes it 6.3 and 63%.

**With rocks in waves it is calmer.** All of the above was measured with seven large rocks around every ship. The owner found
that too much, and [rocks come in waves now](../../../packages/hexagonoids-engine/docs/rocks.md). The cruising person, 3 runs trained for 20
generations and one for 45:

| Pilots                 | On screen | A visit (median) | An opponent lives | Explosions on screen |
| ---------------------- | --------- | ---------------- | ----------------- | -------------------- |
| 20 generations         | 62%       | 1.2 s            | 39 s              | 3.2 a minute         |
| 45 generations (1 run) | 63%       | 1.2 s            | 50 s              | 2.4 a minute         |
| rule-based             | 87%       | 2.4 s            | 54 s              | 2.9 a minute         |

Opponents live about three times as long, and there are less than half as many explosions. A visit is shorter than it was. In
the same 60 seconds of training the generalist scored 2,406 points and not 1,812, though its longer games allowed only 21 generations
in place of 37 (one run each).

**A new player** meets the first opponent after 3.3 seconds (2.3 to 5 in eight of ten games). In the first 40 seconds, when the pilots are as old
as the game, somebody is in view 61% of the time. They shoot 4 times a minute, and live 13 seconds.

`company.mjs` measures all of this: `node company.mjs --person slow rule g60`, and `new` with `--seconds 40` for a new player.
The goals and the arena have changed since then. For pilots of today, see [a living world](../04-living-world/README.md).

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

## What the game does with it

In the arena, three populations train while a person plays, and the ships get the best networks of their newest three generations
([how](../../../apps/hexagonoids/docs/structure.md#pilots-that-learn)). What is open is in
[the ticket](../../tickets/open/261225-agents-learning-pilots.md).

**The owner decides** whether a search that changes only the weights goes into neat-js, next to NEAT and with the same
workers and sessions. It is about 60 lines here (`es.mjs`).

**A faster way to run a network** would help all of it. `fast.mjs` gives exactly the same outputs as neat-js and
doubles the speed of training on a busy computer, measured with 90 inputs. It is on its way into neat-js itself.

## Still to measure

- NEAT, CPPN and HyperNEAT for the same computing time: `node run.mjs algorithms`. It waits for settings that fit HyperNEAT
  and CPPN. `layout.mjs` says what kind of number each input is, so that each kind can get a layer or a plane of its own.
- The training in a browser with nothing else running: seconds for each generation, frames per second and the longest pause on
  the page.
- Whether pilots that train against heroes get better, or only learn to beat each other. They should at least learn not to crash into
  each other.

## Not checked

- How a person does against these pilots. The person here is always the rule-based pilot.
- Runs longer than 90 million ticks.
- ES-HyperNEAT and DES-HyperNEAT.
- Networks with hidden nodes in CMA-ES.

## In this folder

Build the packages first. Some experiments above ran with inputs, hands or goals that are gone, and only their results
are kept. Results go to `out/`, which git ignores.

`run.mjs`, `train.mjs`, `es.mjs` and `paths.mjs` need neat-js 0.8, because they call a part of it that is gone. Run them in commit
`2821194d`. `learn.mjs` runs with the neat-js of today, and trains in the same way as the game.

| File                    | What it does                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------- |
| `layout.mjs`            | what each of the 30 inputs is, and a place on a map for every input and button        |
| `experiments.json`      | the experiments that can still run: their seeds, runs and settings                    |
| `run.mjs`               | `node run.mjs <experiment>` runs one and writes `out/<experiment>.jsonl`              |
| `table.mjs`             | `node table.mjs <experiment> "<row to compare with>"` prints the results              |
| `train.mjs`             | one training run with neat-js, for a number of ticks or for a computing time          |
| `es.mjs`                | one training run with CMA-ES                                                          |
| `flight.mjs`            | one flight, and what a person would notice about it                                   |
| `arena.mjs`             | a whole arena, and what happens to everybody in it                                    |
| `learn.mjs`             | trains the three populations of the arena as the game does, a minute at a time        |
| `heroes.mjs`            | what a person meets after so much of that: `node heroes.mjs rule 60@13 300@13`         |
| `company.mjs`           | how much of the opponents a person sees, and who shoots from where                    |
| `fleet.mjs`, `screen.mjs` | the pilots of a run in the order of the arena, and the camera of the game            |
| `paths.mjs`             | pictures of flight paths                                                              |
| `pilots.mjs`, `fast.mjs` | pilots that never learn, and a faster way to run a network                           |
| `still.mjs`             | what it pays to stand still ([ticket](../../tickets/open/261225-game-standing-still.md)) |
| `pool.mjs`              | how fast the three populations train with so many workers, and what those hold        |
| `same.mjs`              | whether a faster engine still plays the same games                                    |
| `browser/speed.mjs`     | how fast games run in browser workers                                                 |
