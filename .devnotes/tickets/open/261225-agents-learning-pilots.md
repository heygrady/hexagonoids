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

- Three populations train in the background: a **hunter** in arena games, a **miner** for rocks and a
  **generalist** for the game's own score.
- When a ship is lost, it comes back with a pilot from the newest heroes: the best networks of a population's
  last generation.
- **Natural flying counts more than points.** A gun that never moves gets the most points and is no opponent.
- All training runs in web workers, on half of the cores and at most six.
- **Give each population its own random numbers** with `rng.derive(name).toSeed()`. Text after a seed that came from
  `toSeed()` is ignored, and the three would be one population three times.

## Done when

- [x] A score that a better pilot gets more of: points until the first crash.
- [x] An agent sees other ships: how close they are, how soon they hit it, and where to aim.
- [x] A network can fly a ship in the arena, with hands as slow as a person's: it decides ten times a second,
      presses 100 to 165 ms later, shoots at most once in 0.6 seconds, and its aim at ships is off.
- [x] Three goals make a hunter, a miner and a generalist that fly in a natural way and that a person can beat.
- [x] The three populations train, and the arena takes its pilots from them.
- [x] What a person meets after 15 seconds, 1, 2 and 5 minutes is measured
      ([in Node](../../projects/03-hexagonoids-training/README.md#what-a-person-meets)).
- [ ] Frames per second and the longest pause on the page are measured in a browser while the pilots learn.
- [x] The owner has chosen how many workers it takes.
- [x] The player sees how strong the pilots are by now.
- [ ] The owner has played it, and says that it is fun.
- [ ] NEAT, CPPN and HyperNEAT are compared for the same computing time, once HyperNEAT and CPPN have settings of
      their own. Until then all three populations use NEAT.
- [ ] It is decided what a player meets in the first seconds.

## Leaving the arena

Back in the main menu, all workers end. The best networks, the heroes, stay until the page closes. The populations
do not, so in the next game they start from nothing, and the old heroes fly until the new ones have caught up.

**Workers that only pause are no cure.** They keep all their memory: 1 GB for four of them, and the same after half a minute.

**The cure is a small change in `@neat-evolution/evolution-session`.** The page takes the last finished generation of each
population before it ends the workers, and gives it back the next time. After 100 to 270 generations one population is 0.7 to
0.9 MB, and a copy takes 3 ms. What it needs:

1. `PopulationWorker.checkpoint(name)` resolves to `session.checkpoint` of that population, or to `undefined` before its first
   generation. This is one new message, next to `stopPopulation`.
2. `servePopulations` also accepts a function in the place of a session: `(checkpoint?: unknown) => EvolutionSession`. It calls
   it when the page first lets that population evolve. A session reads its checkpoint only when it is made, so it cannot be made before.
3. `PopulationWorker.evolve(name, limits, checkpoint?)` sends the checkpoint along. It counts only for the first call, because after that
   the session goes on by itself.

Here, `trainArenaPilots` then stops the three populations, asks for their checkpoints and closes. The next call passes them on. The rule
in `fleet.ts` that keeps old heroes can go. The same three steps are enough to save a population for the next visit.

## How many workers

Half of the cores, and at most six: `WORKERS` in `population.worker.ts`. The plan was one fewer than the computer has cores
([measured in Node](../../projects/03-hexagonoids-training/README.md#how-fast-it-trains), 14 cores):

| Workers | Generations a minute | Memory of the workers | The person lives, after 1, 2 and 5 minutes |
| ------- | -------------------- | --------------------- | ------------------------------------------ |
| 6       | 273                  | 0.9 GB                | 22, 24 and 29 s                            |
| 13      | 330                  | 2 GB                  | 24, 25 and 26 s                            |

The owner played both, and all cores but one is too much. A player meets the same opponents, for less than half of the memory
and of the computer.

## The strength on the screen

The owner asked for a number that says how good the pilots are, as a z-score. "AI strength 0.0" means: as good at their goals
as the rule-based pilot. At -1.0 they are one standard deviation worse. Training scores a network with the average of eight
games. The rule-based pilot, scored in the same way 300 times:

| Goal       | Average | Standard deviation |
| ---------- | ------- | ------------------ |
| hunter     | 1,080   | 460                |
| miner      | 3,110   | 1,160              |
| generalist | 2,000   | 860                |

**What a champion scores in training is no measure by itself.** It is the best of 100 networks in the same eight games, so most
of the score is luck. In 40 to 60 games that it has not seen, it gets about half: 0.37 to
0.49 as a hunter, 0.42 to 0.64 as a miner and 0.46 to 0.57 as a generalist, in three training runs. `strength` in `fleet.ts`
takes the other half off, and averages the last ten generations of the three populations.

It does not say how long a person lives. Beginners fly wildly, and are the hardest to live with at a low strength.

## The first seconds

Until a population has its first network, rule-based pilots fly. That takes less than a second, and training begins when the
arena's screen opens. So today nearly all ships have a beginner from the start. Beginners are the hardest opponents and the
silliest ones: [in the first generations](../../projects/03-hexagonoids-training/README.md#the-first-seconds) the person lives 13 to 16
seconds and they live 5 to 8, because they fly at full speed into everything.

**Proposal: a population's networks fly from its 50th generation on.** Until then the ships keep their rule-based pilots, against whom the person lives
34 seconds. The networks then live 22 seconds and the person 23. That is after 32 seconds with 13 workers and 40 with six, some
of them spent in the menu. It is one line at the start of `add` in `fleet.ts`:
`if (champion.generation < 50) return`. With 30 in place of 50 they come in half the time, but live only 15 seconds.

## Open questions

- Whether a returning visitor goes on with their own population, saved in their browser.
- Whether the mix is too hard. With four opponents a person lives a quarter less than among rule-based pilots, and with eight
  about half as long. The dial is `second` in `goals.ts`: with 35 in place of 30 for the hunter, the mix is as hard as rule-based pilots after two
  minutes, and easier after five.

## Log

- 2026-12-25: filed. The first item is done, with the training project.
- 2026-12-25: the three pilots fly, and are measured in
  [the project](../../projects/03-hexagonoids-training/README.md#pilots-for-the-arena). Agents did not dodge before, because
  their inputs did not say what was about to hit them.
- 2026-12-25: training runs faster: a hunter and a generalist learn in half the time, a miner in four fifths. The first version
  for the page is written, but not merged yet.
- 2026-12-26: the arena trains its pilots. The hunter gets 30 points a second in place of 45, because with more it hunts less the
  longer it trains. Measured what a person meets, with 6 and 13 workers.
