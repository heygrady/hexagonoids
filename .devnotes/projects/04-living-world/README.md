# A living world

The owner played the arena with pilots that learn (2026-12-26): "This feels great." Next, the evolution itself becomes the
game. Pilots learn when one of them dies, a new mode lets a person watch over a whole world of them, and they should go on
getting better for thousands of generations.

It has three tracks. Each can go on by itself.

## 1. The arena: options, and learning on death

The arena's screen has these rows, and nothing deeper:

| Row        | Values                      | Meaning                                                                                      |
| ---------- | --------------------------- | -------------------------------------------------------------------------------------------- |
| Opponents  | 0 to 10                     | It starts at 8. With 0 a person is [alone with the rocks](../../../packages/hexagonoids-engine/docs/rocks.md#alone-with-the-rocks) |
| Rocks      | Low, Medium, High, Max      | 20, 32, 80 and 128 large rocks on the whole globe. It starts at Medium                       |
| Population | Current, Heroes, Fresh      | **Current** goes on with the saved population. **Heroes** flies the best pilots so far, and nobody learns. **Fresh** starts a population from nothing for this game, and leaves the saved one alone |

**The globe is the arena.** Opponents are permanent: a ship that flies away is still there, and nothing that lives is ever
moved. The first arena kept ships and rocks near the person, and with 4 opponents that moved a living ship 71 times a minute.
Now the arena is the overseer's world with a person that ships see and that can die
([what was measured](../../tickets/open/261226-game-arena-globe.md)).

**A population learns when one of its ships dies**, and not all the time. The ship is away for `ARENA_RETURN_PERIOD`, 4 seconds. In
that time its population evolves for as many generations as fit, and then the newest pilot takes the ship. If many ships die at
once, each of them gets the newest pilot that there is, even if that is one generation. At the start of a game the ships come in one
after another, and the populations learn while they wait.

**Heroes** need a fair choice. A champion's training score is the luckiest of 100 networks, so it says little. Whoever is to be a
hero flies again in many new games first.

**A scoreboard and three rounds.** The points of all opponents are in the corner. A round ends when the person has lost the last
ship, and the world goes on: the camera follows the best pilot, the scoreboard opens up into the result, and the next round
begins by itself ([how it goes](../../../apps/hexagonoids/docs/structure.md#after-a-round)).

**Alone** the same three rounds have more and more rocks. `alone.mjs` measures how long a round is, and
[the engine's docs](../../../packages/hexagonoids-engine/docs/rocks.md#alone-with-the-rocks) have the numbers.

### What was measured

`grow.mjs` trains the three populations as the app does and keeps what each generation cost. `living.mjs` then plays the arena with
those pilots and the app's own code for learning on a death. That takes about a minute, without workers. The numbers are for two seeds,
8 opponents and Medium rocks.

**These pilots grew up in the arena before it was a globe, and with the old goals.** So read the numbers as sizes. What happens now is in the
[recorded sessions](../../../packages/hexagonoids-telemetry/README.md), so nobody has to run the scripts again for it. A generation is
much cheaper with the new goals. In the first recorded session (8 opponents, High rocks, 6 workers, 1.6 minutes) this is what the populations
did in the 4 seconds after a death:

| Goal       | Generations   | For each lesson | Time for one |
| ---------- | ------------- | --------------- | ------------ |
| Hunter     | 48 to 300     | 12.2            | 238 ms       |
| Generalist | 34 to 210     | 11.2            | 264 ms       |
| Miner      | 29 to 110     | 5.1             | 523 ms       |

And this is what the scripts measured before.

How many generations of a population fit into 4 seconds with 6 workers, when it learns alone, and when all three learn at once:

| Generation | Hunter   | Miner    | Generalist |
| ---------- | -------- | -------- | ---------- |
| 1 to 5     | 3.3, 1.1 | 7.7, 2.6 | 2.9, 1.0   |
| 6 to 20    | 1.6, 0.5 | 3.3, 1.1 | 0.6, 0.2   |
| 21 to 40   | 1.1, 0.4 | 2.5, 0.8 | 0.4, 0.1   |
| 41 to 70   | 0.8, 0.3 | 1.8, 0.6 | 0.3, 0.1   |
| 71 to 100  | 0.7, 0.2 | 1.4, 0.5 | 0.2, 0.1   |

A generation takes longer when its pilots live longer, above all for generalists. These times are the work of each network, on a
free core, shared out over 6 workers. A busy computer is slower.

Learning on a death costs little with 8 opponents. 19 ships a minute are lost, so somebody is away 74% of the time:

| Minute of play            | 1    | 2    | 3    | 4    | 5    |
| ------------------------- | ---- | ---- | ---- | ---- | ---- |
| Strength, on a death      | -1.9 | -1.8 | -1.7 | -1.6 | -1.5 |
| Strength, all the time    | -1.9 | -1.7 | -1.6 | -1.5 | -1.4 |
| Generations, on a death   | 34   | 52   | 69   | 84   | 97   |
| Generations, all the time | 41   | 64   | 84   | 102  | 119  |

The generations are those of all three together. The strength comes from games that no pilot has seen.

## 2. Overseer: a mode of its own

A world full of pilots that live, die and evolve, for as long as one likes. A person flies through it as the overseer.

- **The ships do not see the overseer, and nothing hurts it.** It can shoot rocks and ships.
- **Each pilot is a living hero.** When it dies, its population evolves until it comes back, with the rule above. Nobody learns
  at other times.
- **The world does not start again.** It goes on when one comes back from the menu.
- **Room for each.** The screen shows 3% of the globe, so about 33 ships have a screen each. The choices are 10, 30 and 60, and
  it starts at 30. With 60 the world is crowded, and one sees somebody most of the time.
- **Rocks for everybody**, spread over the globe, and not in waves for one person. As with the arena: busy in places, never a
  swarm, and never empty after a long time.
- **The overseer guides them.** What happens in the world becomes training. The first version: the seconds before a death are kept
  as a *moment*, and some training flights start from such moments and not from an empty sky. So pilots practise what kills
  them. Ships that the overseer shoots die sooner, so their populations get their turn sooner.
- It shows the generations and the average of the pilots, as the arena does. There is no score and no game over.

**Where it stands:** the mode is in the app ([how the world works](../../../packages/hexagonoids-engine/docs/overseer.md),
[what is left](../../tickets/open/261226-game-overseer.md)). Moments before a death are not used yet. `world.mjs` measures what happens in it,
`zoom.mjs` how much of it one sees from each distance, and `tick.mjs` what it costs.

## 3. Deep generations

A few minutes of play make thousands of generations. Do pilots still learn then, and what helps?

They do not learn the games by heart, because each generation plays new ones. What does hold them back, probably:

- **Luck.** The better the pilots, the smaller the difference between them, and the more games it takes to see it.
- **The search.** A search that changes only the weights made 2.6 times NEAT's points for the same work.
- **One species, one set of mutation numbers**, for ever.

To try, each against today's training, for the same computing time, and judged in games that no training saw:

1. **A world that gets harder at milestones:** more ships, more rocks, own heroes as opponents, moments before a death.
2. **Mutation numbers that evolve too.** Each genome carries its own, and passes them on. The owner asked about this one.
3. **More games for each network** as the pilots get better.
4. **A polish of the weights** of the best network, between generations.
5. **More species**, or fresh blood when nothing gets better.

### What came out so far

**Points only, and a generation that flies together** (2026-12-26). That is how the game trains now
([what a pilot is rewarded for](../../../packages/hexagonoids-environment/docs/goals.md)). In new worlds with eight rule-based
pilots, with a full turn of four ships:

| Pilot (seed)    | Points at 200 generations | At 500 | A ship lives, at 500 | Hit, at 500 |
| --------------- | ------------------------- | ------ | -------------------- | ----------- |
| Hunter (1)      | 3,338                     | 4,507  | 20 s                 | 26%         |
| Hunter (2)      | 3,998                     | 4,564  | 21 s                 | 26%         |
| Generalist (1)  | 3,915                     | 4,175  | 19 s                 | 27%         |
| Rule-based      | 5,396                     |        | 28 s                 | 58%         |

**What was tried before that**, with the same goals in an older build of the world. These points are for **three** ships, so they are
about a quarter lower. The rule-based pilot made 3,692 there.

| Training of a generalist                                   | Generations | Points with three ships | A ship lives |
| ---------------------------------------------------------- | ----------- | ----------------------- | ------------ |
| A second near ships pays 60 points                         | 60          | 418                     | 37 s         |
| Points only                                                | 500         | 3,389 and 3,408         | 18 to 19 s   |

| The same, but the company in the exam is the pilot's own kind       | Generations | Points with three ships | A ship lives |
| ------------------------------------------------------------------- | ----------- | ----------------------- | ------------ |
| Points only                                                         | 500         | 2,081 and 2,171         | 13 to 14 s   |
| Hunger too: who hits nothing for 25 seconds is out                  | 500         | 2,342                   | 10 s         |
| Points only, and half of the shots must hit for all of them to count | 310         | 2,323                   | 26 s         |

- **Hunger brings nothing** once time does not pay any more. What it does is make them die sooner.
- **Each network alone among rule-based pilots** took about 30 s of one core for a generation, and together it takes about 1 s.

**Why rocks kill them** (2026-12-26). `deaths.mjs` looked at 1,120 crashes into a rock, of five runs at 500 generations:

- **They see it.** The danger numbers show the rock in 96% of the cases one second before.
- **They react too seldom.** 37% of them turn in that second, against 54% at any other time.
- **Nearly all could get away.** A rule-based pilot in the same place, 1.5 seconds before, crashes in 7% of the cases.
- **Speed is not the reason**, and pieces of their own shots are only a third of it.
- **They can learn it.** `drill.mjs` trains nothing but this. After 40 to 60 generations 6 to 9% still hit a rock, in the exam of
  `dodge.mjs`, where a ship that nobody flies hits one in 50% and a rule-based pilot in 3 to 4%.

**Two ways to teach it**, for hunter and generalist with two seeds each, 500 generations, 200 full turns for the newest ten champions
of each run. This exam is wider than the one of the first table, so compare only inside this one.

| Training | Points | Into a rock, a minute | Ships a minute | Hit a rock in `dodge.mjs` | Computing for a generation |
| --- | --- | --- | --- | --- | --- |
| Points only, as in the game | 4,317 | 1.54 | 3.14 | 25% | 0.61 s |
| Half of the flights start two seconds before a crash of another ship | 4,201 | 1.73 | 3.38 | 23% | 0.77 s |
| Close calls: eight in each world, and the share that a network survives multiplies its points | 4,466 | 1.26 | 2.85 | 17% | 1.10 s |
| Four close calls, and the square of that share | 5,151 | 1.00 | 3.26 | 15% | 0.90 s |

- **A start in danger teaches nothing**, because the score hardly shows who got away. **Close calls do**: all networks of a world get the
  same ones, moments from that world with the rocks and ships that were there.
- **They cost time**: about half more for a generation, and part of that is that pilots live longer. With the same computing time (300
  generations) the last form makes about the same points, 4,414, and hits a rock 1.19 times a minute. The owner took the
  longer generations for the better pilots, so the game has the last form.
- **A miner hides with them.** It lives 46 seconds in place of 16, but breaks 7 rocks a minute in place of 16. It never gets them.
- **Holding thrust and fire** makes 638 points with a pilot's gun, and fire alone 728. So pilots do more than spray.

The scripts are in `deep/`. They need the packages packed, and frozen with `freeze.sh`.

| Script          | What it does                                                                                          |
| --------------- | ----------------------------------------------------------------------------------------------------- |
| `train.mjs`     | trains one population, and goes on where it stopped. `deep.sh` works through a list of them           |
| `variants.mjs`  | the ways to train                                                                                     |
| `progress.sh`   | how far each run is                                                                                   |
| `scorecard.mjs` | how good the pilots of a run are in new worlds, and whether that is for the right reasons             |
| `average.mjs`   | how honest "AI average" is, and what each limit of a goal takes away                                  |
| `arena.mjs`     | what a person meets, and what the opponents die of                                                    |
| `deaths.mjs`    | why pilots hit rocks: what they saw, what they did, and who would have got away                       |
| `dodge.mjs`     | who gets away from a rock, in the same moments for all. `drill.mjs` trains only that                  |
| `recorded.mjs`  | how good the champions are that a game recorded while somebody played it                              |
| `population.mjs` | how large the networks of a population are, and how different they still are                          |

**What pilots see** is part of it. They look all around, see rocks 29° away and ships 90° away. A person sees 12° up and down and 21° to
the sides, a little more ahead when fast. So pilots see more than a person, and do not see shots. The owner asked if a fair view, only what a person's
screen shows, makes a difference, and for one number that changes it.

## Rules for all tracks

- Training is measured in plain Node with the engine, in short runs, on few cores and with low priority.
- No old versions to support. What was saved by an older version is dropped, and nothing crashes.
- Everything that trains runs in web workers, on half of the cores and at most six.
- A result counts with several seeds. One run says nothing: a single game is mostly luck.
