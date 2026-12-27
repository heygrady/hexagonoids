---
title: Opponents that learn while a person plays
status: open
track: agents
created: 2026-12-25
updated: 2026-12-26
---

The ships in the arena follow fixed rules today. The owner wants opponents that learn. The game ships no trained
agents, as observe mode does not: in each visitor's browser, agents start from nothing and get better while the
person plays. What is known about training them is in
[the training project](../../projects/03-hexagonoids-training/README.md).

## The design

- Three populations train when they lose a ship: a **hunter** in arena games, a **miner** for rocks and a
  **generalist** for the game's own score.
- When a ship is lost, it comes back with a pilot from the newest heroes: the best networks of a population's
  last generation.
- **Points are the only thing that pays**, and a pilot gets less of them when it does not fly in a natural way
  ([the contract](../../../packages/hexagonoids-environment/docs/goals.md)).
- All training runs in web workers, on half of the cores and at most six.
- **Give each population its own random numbers** with `rng.derive(name).toSeed()`. Text after a seed that came from
  `toSeed()` is ignored, and the three would be one population three times.

## Done when

- [x] A score that a better pilot gets more of: points until the first crash.
- [x] An agent sees other ships: how close they are, how soon they hit it, and where to aim.
- [x] A network can fly a ship in the arena, with hands as slow as a person's: it decides ten times a second,
      presses 100 to 165 ms later, shoots at most once in 1.2 seconds, and its aim at ships is off.
- [x] Three goals make a hunter, a miner and a generalist that fly in a natural way and that a person can beat.
- [x] The three populations train, and the arena takes its pilots from them.
- [x] What a person meets after 15 seconds, 1, 2 and 5 minutes is measured
      ([in Node](../../projects/03-hexagonoids-training/README.md#what-a-person-meets)).
- [ ] Frames per second and the longest pause on the page are measured in a browser while the pilots learn.
- [x] The owner has chosen how many workers it takes.
- [x] A person often has an opponent in view, and sees who shoots
      ([Near a person](../../projects/03-hexagonoids-training/README.md#near-a-person)).
- [x] The player sees how many generations there have been, and how many points a pilot makes by now.
- [x] The populations go on from the last visit, and the player can clear them.
- [ ] The owner has played it, and says that it is fun.
- [ ] NEAT, CPPN and HyperNEAT are compared for the same computing time, once HyperNEAT and CPPN have settings of
      their own. Until then all three populations use NEAT.
- [ ] It is decided what a player meets in the first seconds.

## Leaving the arena

Back in the main menu, all workers end. **Workers that only pause are no cure.** They keep all their memory: 1 GB for four of
them, and the same after half a minute.

The populations go on all the same, because each one is saved in the browser each time it has learned. The owner wants that: the
evolution is what makes the arena interesting, more than how strong the pilots are. So a corner of the arena also shows
how many generations there have been. The settings can clear them.

The worker that holds the populations saves and reads them itself, so neat-js needed no change. A population is 650 kB of text after
25 generations, and 133 kB with gzip, which every browser has. With numbers of five digits it would be 62 kB. That is not
worth a format of our own, because all three take 400 kB.

## How many workers

Half of the cores, and at most six: `WORKERS` in `population.worker.ts`. The plan was one fewer than the computer has cores
([measured in Node](../../projects/03-hexagonoids-training/README.md#how-fast-it-trains), 14 cores):

| Workers | Generations a minute | Memory of the workers | The person lives, after 1, 2 and 5 minutes |
| ------- | -------------------- | --------------------- | ------------------------------------------ |
| 6       | 273                  | 0.9 GB                | 22, 24 and 29 s                            |
| 13      | 330                  | 2 GB                  | 24, 25 and 26 s                            |

These are lives with the rules of that day. The owner played both, and all cores but one is too much. A player meets the same opponents, for less than half of the memory
and of the computer.

## The number on the screen

"AI average 2,100" says what a pilot makes on the scoreboard in a full turn of four ships, before its points go back to 0. It
comes from the [trials](../../../apps/hexagonoids/docs/structure.md), in worlds that did not choose the pilot.

The first number was a z-score, and nobody could say what "AI strength 9.2" means. It came from the scores of
training, which are mostly luck, and from a table of corrections that had to be measured again after each change of the rules.

How honest is it? `average.mjs` and `arena.mjs` in [the living world's project](../../projects/04-living-world/README.md),
with pilots of 200 generations:

| What                                                 | Pilots that learned | Rule-based |
| ---------------------------------------------------- | ------------------- | ---------- |
| "AI average", the mean of 30 trials                  | 2,115               | 5,131      |
| The same pilots in the arena, 8 opponents            | 2,223               | 5,560      |
| One trial of one pilot is off by                     | 340 to 540          | 760        |

- With ten trials for each of three goals, luck moves the number by about 80 points.
- **For heroes it is a little too high**, by 2 to 10% in a simulation, because the same trials choose them.
- It does not say how hard they are to live with. Beginners fly wildly, and are dangerous with few points.

## The first seconds

Until a population has its first network, rule-based pilots fly. That takes less than a second, and training begins with the
game, before the first ship comes in. So nearly all ships have a beginner from the start. The first one comes into view after three seconds.

Beginners used to be the hardest opponents, because they shot all the time. Now a person lives 14 seconds among the first
generation and 12 among the fifth, as long as among rule-based ships (14). They still fly into everything: a ship of the first
generation lives 6 seconds, and there are 15 explosions a minute on the screen.

**The owner decides** whether rule-based pilots fly until a population's 50th generation. The start would be quieter, but
nobody would see the first steps of the evolution. It is one line at the start of `setNewest` in `fleet.ts`:
`if (champion.generation < 50) return`.

## Open questions

- Whether 8 to 10 explosions a minute on the screen are too many for a relaxing game. The dial is the number of opponents: with
  three it is 5 and somebody is in view 62% of the time, with two it is 3 and 51%.

## Log

- 2026-12-25: filed. The first item is done, with the training project.
- 2026-12-25: the three pilots fly, and are measured in
  [the project](../../projects/03-hexagonoids-training/README.md#pilots-for-the-arena). Agents did not dodge before, because
  their inputs did not say what was about to hit them.
- 2026-12-25: training runs faster: a hunter and a generalist learn in half the time, a miner in four fifths. The first version
  for the page is written, but not merged yet.
- 2026-12-26: the arena trains its pilots. The hunter gets 30 points a second in place of 45, because with more it hunts less the
  longer it trains. Measured what a person meets, with 6 and 13 workers.
- 2026-12-26: the owner played: "You tend not to see agents very often. They pop in and out. They shoot a lot." Learned pilots were in
  view 26% of the time, and most hits came from off screen. New rules for the arena, and pay for time only near another ship: in view
  67% of the time, 4 shots a minute in place of 70, and one hit from off screen in about seven minutes. A shorter sight does nothing.
- 2026-12-26: populations evolve only while one of their ships is away, and the newest pilot takes it
  ([261226-game-arena-options](261226-game-arena-options.md)).
- 2026-12-26: the generalists of the arena got worse with training: they followed ships for the pay of 60 points a second, and hardly
  fired. That pay is gone, and only points count. A generation now flies together, as opponents of each other. After 200
  generations a generalist makes 3,900 points with four ships among rule-based pilots, which make 5,400. "AI average" took
  the place of the z-score.
