# A living world

The owner played the arena with pilots that learn (2026-12-26): "This feels great." Next, the evolution itself becomes the
game. Pilots learn when one of them dies, a new mode lets a person watch over a whole world of them, and they should go on
getting better for thousands of generations.

It has three tracks. Each can go on by itself.

## Where the pilots stand

2026-12-26. The training rests here. Nothing in the game's settings changed after the close calls, because nothing beat them. What is left to try
is in [one ticket](../../tickets/open/261226-agents-next-steps.md).

**How good are they?** On Medium about as good as the rule-based pilot, and on High far behind it. All numbers are points of a full turn of
four ships, in worlds that no training saw.

| Pilot | Medium, 32 rocks | A ship lives | High, 80 rocks | A ship lives |
| --- | --- | --- | --- | --- |
| At the start of this project (a generalist, paid for company) | about 560 | 37 s | | |
| Points only, 500 generations | 4,317 | 19 s | | |
| **Now, with close calls, 500 generations** | **5,151** | 22 s | **2,947** | 14 s |
| The owner's hunter, generation 4,350 to 4,450 | 4,600 | 19 s | 2,610 | 10 s |
| The owner's generalist, generation 3,200 to 3,300 | 4,360 | 21 s | 2,360 | 13 s |
| The owner's miner, generation 1,200 to 1,300 | 4,080 | 42 s | 2,660 | 22 s |
| Rule-based pilot | 5,568 | 28 s | 6,763 | 34 s |
| The owner, for each of three rounds | | | 19,800 | |

- *Sure:* the step from 560 to 4,300 to 5,150, with two hunters and two generalists each and 200 turns for each of them. *Sure:* High is hard for them.
- *Roughly:* the owner is seven times as good on High. That is one game, 59,350 points, and the best opponent had 3,250.

**How fast do they learn?** Fast at first, and then hardly at all.

| Generations | 5 | 50 | 100 | 200 | 300 | 500 | 900 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Hunter (1) | 1,073 | 4,340 | 2,696 | 4,637 | 4,545 | 5,053 | 4,869 |
| Generalist (1) | 905 | 2,048 | 2,890 | 3,014 | 3,588 | 4,866 | |
| Generalist (2) | | | | | 5,136 | 5,809 | 6,083 |

- A new population is a real opponent after 50 generations, which is about a minute of play. 500 are about seven minutes of play. *An estimate*, from
  0.9 seconds of computing for a generation, six workers and three populations that share them.
- *Sure:* after about 500 generations a hunter stands still. The owner's went from 2,894 to 2,654 points in 2,400 generations and 77
  minutes, in the game's own trials. *Less sure:* a generalist still gets a little better.

**What does one see on the screen?**

- **They hunt well.** 3.3 ships a minute, and the rule-based pilot gets 1.9. *Sure.*
- **They dodge better than before, and still not well.** Of 100 rocks that are about to hit them they get away from 85. It was 75, the rule-based pilot gets
  away from 96, and a ship that nobody flies from 50. On High a rock hits them 3.4 times a minute, so 63 to 70% of all deaths are by rocks. *Sure.*
- **They aim so-so.** 30% of their shots hit, against 59%. They do not spray: 15 to 23 shots a minute, and 37 to 47 in their first 50
  generations. *Sure.*
- **Nobody hides.** They fly 80 to 90% of the time, and a turn without any point is one in a hundred. *Sure.*
- **Most of them do not live long.** In the owner's session half of the hunters lost a ship within 5.6 seconds. *One session, 2,016 ships.*

**What worked, and what did not?** *All with two seeds or more unless it says something else.*

| Worked | Did nothing, or harm | Never found out |
| --- | --- | --- |
| Only points of the game pay | A start in danger | Moments for aiming |
| A generation flies together: 30 times cheaper | Two more inputs, for the danger after a turn | The gun with heat |
| Close calls: a fifth more points, a third fewer rocks | More rocks in training: a third fewer crashes, and fewer points | Whether pilots of High overtake later |
| | Visitors from a young population: they take over, and that is a new start | How many flights win in the same time, and a score with less luck |
| | Eight species (one seed), links that can go (one seed), scores by family, fewer networks that fly more (one seed), smaller steps | Whether they are better company with a fair view |

**Where is the limit?** In what the lessons teach, and not in the size of the networks or in the settings: see [below](#why-they-stop-getting-better). **The next step that is worth most is
a lesson for aiming**, in the form that taught dodging. Close calls were the only change after the points that made pilots better.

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

They do not learn the games by heart, because each generation plays new ones. What we expected to hold them back
([what does](#why-they-stop-getting-better)):

- **Luck.** The better the pilots, the smaller the difference between them, and the more games it takes to see it.
- **The search.** A search that changes only the weights made 2.6 times NEAT's points for the same work.
- **One species, one set of mutation numbers**, for ever.

This was the list, and what became of it. Each was tried against the training of the day, for the same computing time, and judged in games that
no training saw:

1. **A world that gets harder at milestones.** Close calls, the moments before a death, made pilots much better. More rocks did not.
2. **Mutation numbers that evolve too.** Not tried. The owner asked about this one. Mutations of a third of the size, set by hand, did not help.
3. **More games for each network.** With fewer networks, so that it costs the same, pilots got worse. With as many networks it is still open: see
   [who are the best?](#who-are-the-best)
4. **A polish of the weights** of the best network, between generations. Not tried.
5. **More species** made pilots much worse. **Fresh blood** simply took over: ten young hunters came into the owner's old population, twice, and ten generations later nothing
   was left of the old family.

What is left is in [the ticket](../../tickets/open/261226-agents-next-steps.md).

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

### Why they stop getting better

Hunters stand still from about 500 generations on, and their networks grow for ever: the owner's had 1,108 links at 4,450 generations. Size was the first
suspect, and it is not the reason.

1. **A large network has children that are as good as it is.** The owner's hunter makes 4,700 to 5,000 points, and its children by
   mutation 4,450 to 4,570. It is the same with networks of 200 to 1,100 links, and with a tenth of the weights moved or only one (`children.mjs`).
2. **A training score is nearly all luck.** One score of a hunter is off by 77 to 93%, while the networks of a population really differ by 5 to 11%. So
   about 1% of what selection sees is real, and the parents that it picks are 0 to 3% better than the rest (`luck.mjs`). **The miner
   still gets better because its score has less luck**: it is off by 30%, and 6% of what selection sees is real. Many small rocks are a fairer exam than a few ships.
3. **But less luck alone does not help.** A record of the family, over ten generations, brings the luck in a score down from 80 to 10%. The parents
   that it picks are 7% better than the average, and still the pilots do not improve. What good parents gain, mutation takes away again.

So they sit on a peak: nearly every change is a little worse, and none that we tried leads higher. These are the ways to go on, all from the same
populations of 500 generations and for the same computing time, about 450 seconds:

| From generation 500 on | Hunter (1), from 5,053 | Generalist (2), from 5,809 |
| --- | --- | --- |
| **As today** | **4,869** | **6,083** |
| Scores by family, ten generations | 4,657 | 5,176 |
| The same, and mutations of a third of the size | 4,461 | 4,727 |
| 40 networks that fly 20 times, and the best eight fly again | 4,133 | |
| Links and nodes can go again | | 4,920 |
| Eight species | | 3,228 |
| 32, 80 or 128 rocks, another amount in each generation | | 5,122 |

Each number is 200 to 300 turns of the newest ten champions, and is right to about 200 points.

**And the owner's hunter itself**, 100 copies of its last recorded champion, for 450 seconds:

| | Points | A ship lives | Hit by a rock in close calls |
| --- | --- | --- | --- |
| As today | 4,375 | 18 s | 26% |
| Scores by family | 4,387 | 18 s | 27% |
| Trimmed to 299 links first, then as today | 3,314 | 18 s | 26% |

No setting wakes it up. It also shows that **an old population hardly learns a new lesson**: it had close calls for 2,400 generations and
still hits a rock in 26% of them, and a new hunter is at 11 to 14% after 500. *One population only.* **Only new blood helped.** Ten hunters
of 500 generations came into 90 copies of the old one, and the mixture trained for the same 450 seconds: 5,187 and 4,827 points, and 9 and 11% hit a rock in close calls (`visit.mjs`, two young
populations, 300 turns each). But after ten generations nothing was left of the old family. So it is a new start with a head start, and as good as the young ones alone. Links always fit
between two populations: in neat-js the number of a link comes from its two ends.

### Who are the best?

A generation keeps its best fifth. The owner wants it to choose the really best ones. So every network of four populations flew 1,600 or 3,200 times: some
flights choose, and others say how good the chosen ones really are.

- **With eight flights the choice is almost pure luck.** Of a score 0.7 to 1.2% is real after 500 generations, and 2.6% after 50. It takes 660 to 1,200 flights until half of it is real.
- **More flights help slowly.** The chosen fifth is better than all by 0.7 to 1.5% with 8 flights, by 1.5 to 2.9% with 40, and by 2 to 3.8% with 80.
- **Rounds, in which the better ones fly on, are hardly better** than the same number of flights for all.
- **Another score says about twice as much from the same flights:** the root of the points a minute, less for a bad aim and for standing still, times the share
  of close calls. How long a ship lives is mostly luck, and this score leaves it out. No population has learned with it yet.

After the same computing time, from the same starts. Points of 3,000 turns, right to 60 or 80:

| Flights for each network | Hunter (1) | Generalist (2) | The owner's hunter |
| --- | --- | --- | --- |
| 8, as today | 4,818 | 5,251 | 4,006 |
| 40 | 4,816 | 5,915 | |
| 40 on average, in rounds | 4,901 | 5,934 | |
| 80 | 5,267 | 5,682 | 4,735 |

**More flights won or were as good in all of them**, although they had only 40 to 100 generations in the time in which 8 flights had 210 to 400. It is one training each, and two trainings of
the same kind can differ by a few hundred points. So the game still has 8. The runs with 40 flights had 2 to 8% more time. The rule-based pilot makes 5,264 in this exam. It has other
worlds than the exams above and today's engine, so compare only within the table.

[The ticket](../../tickets/open/261226-agents-next-steps.md) says how to go on.

### The amounts of rock

For the same computing time, 450 seconds from nothing, two hunters and two generalists each. The numbers are points, and crashes into a rock a minute.

| Learned with | Exam with 32 | With 80 | With 128 |
| --- | --- | --- | --- |
| **32 rocks, as today** | **5,151**, 1.0 | **2,947**, 3.4 | 2,146, 5.6 |
| 32, 80 or 128, another one in each generation | 4,062, 0.7 | 2,695, 2.3 | 2,069, 4.0 |
| 80 rocks | 3,845, 0.6 | 2,513, 2.4 | 2,191, 3.8 |

More rocks teach care, and care costs points. A generation takes two to three times as long, because pilots that live longer fly longer. So 32 stays.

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
| `luck.mjs`      | how much of a training score is luck                                                                  |
| `children.mjs`  | whether the children of a network are as good as it is                                                |
| `fork.mjs`      | lets a population go on under other settings                                                          |
| `stuck.mjs`     | makes a population of a recorded champion, and with `trim.mjs` a smaller one                          |
| `colony.mjs`    | how good pilots are on another world                                                                  |
| `visit.mjs` | puts young visitors into an old population, and counts what is left of each family |
| `flights.mjs` | records every flight of all networks of a population |
| `judge.mjs` | how many flights it takes to choose the best ones, from these records |
| `measure.mjs` | which score says most about a network, from these records |
| `exam.mjs` | one line for each run, with ten times the flights of the scorecard, to compare runs that differ little |
| `slots.sh` | trains a list of runs, two at a time |
| `population.mjs` | how large the networks of a population are, and how different they still are                          |

**What pilots see** is part of it. They look all around, see rocks 29° away and ships 90° away. A person sees 12° up and down and 21° to
the sides, a little more ahead when fast. So pilots see more than a person, and do not see shots. The owner asked if a fair view, only what a person's
screen shows, makes a difference, and for one number that changes it.

## Rules for all tracks

- Training is measured in plain Node with the engine, in short runs, on few cores and with low priority.
- No old versions to support. What was saved by an older version is dropped, and nothing crashes.
- Everything that trains runs in web workers, on half of the cores and at most six.
- A result counts with several seeds. One run says nothing: a single game is mostly luck.
