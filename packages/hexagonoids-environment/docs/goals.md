# What a pilot is rewarded for

Training keeps the networks with the highest score, so the score is a contract: pilots become good at exactly what it pays for,
and at nothing else. This page says what it pays for, why, and what shows that it works. The code is
`src/evaluation/goals.ts`. A change there needs a change here, and the [scorecard](#the-scorecard).

## The rules of the contract

1. **Only points of the game pay.** A rock or a ship is worth what the scoreboard of the arena gives for it.
2. **Everything else can only take points away**, with a limit from which on all of them count. No pilot can live on it.
3. **Every limit has a reason in the table below.** What nobody can explain goes.

The first rule is there because of a mistake. A second near another ship used to pay up to 60 points. After 60 generations nearly
nine tenths of a generalist's score came from that. It followed other ships, hardly ever fired, and more training only made it
better at that.

## The three goals

| Goal           | A rock     | A ship      | Its style                                     |
| -------------- | ---------- | ----------- | --------------------------------------------- |
| **hunter**     | its points | 2× points   | goes for ships, while still clearing rocks    |
| **miner**      | its points | half points | lives on rocks, dodges them, and shoots back  |
| **generalist** | its points | its points  | plays for the scoreboard, whatever it takes   |

All three goals use full rock points and close calls, giving early generations a steady gradient before they learn to lead ships
and keeping crash rates down across the board.

## What we want, and what pays for it

The last column is what the limit takes away from the points of a champion (hunter and generalist after 500 generations, miner
after 200) and of the rule-based pilot, in the generalist's score.

| We want pilots that…                 | What pays for it                                                                             | Without it                                                   | Hunter, miner, generalist; rule-based |
| ------------------------------------ | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------- |
| score                                | the points of each hit                                                                       |                                                              |                                       |
| stay alive                           | a crash ends the flight. All hits count in full from **90 seconds** on, half of that is half | they fly straight at everything, as a ship pays so much      | 45%, 28%, 35%; 15%                    |
| shoot in flight                      | a hit counts in full from a **tenth of the top speed** on, and for nothing at rest           | a gun that turns on the spot is the best agent               | 6%, 10%, 7%; 18%                      |
| keep moving                          | all hits count in full when the ship moves for **four tenths** of the flight                 | they wait for rocks, and move only to shoot                  | 1%, 1%, 1%; 1%                        |
| get out of the way of rocks          | in [close calls](#close-calls), a network keeps the **square of the share** that it gets away from | they see the rock and fly on: only 37% turned in the last second | 27%, 27%, 27%; 6% |

`FULL_AIM` was removed from `scoreFlight` because Burst Reserve (`1/18` recharge and `0.25` threshold) now enforces firing
discipline organically in the engine; dropping it boosted High arena points +24.5% and raised Hit % +2.9 pp. `FULL_TRAVEL`
(`0.4`) and `FULL_SPEED` (`0.1`) keep anti-turret protection while giving early pilots a smoother gradient. Raising `FULL_TIME` from `30` to `90` seconds
boosted High arena points +42.1% (to 13,187) and Medium +13.4% (to 8,318) with 92s / 73s 4-ship turns.

Nothing here pays for being near a person or for being fun. What a person sees of them comes from the rules of
[the arena](../../hexagonoids-engine/docs/arena.md), and has to be measured there.

The numbers for close calls come from the exam of `dodge.mjs`, with pilots that learned with them.

**How a pilot could cheat:** a short flight with one lucky kill, which is why a network has eight flights. A hunter can still
fire at everything: three in ten is little, and a ship pays for many misses. Take care with another limit: the score used
to have four for one-sided use of the buttons, and it gave random buttons as much as a pilot with five times the points
([the study](../../../.devnotes/projects/03-hexagonoids-training/README.md)).

## How they fly

A generation flies together, in a high-density training arena (`src/evaluation/flyTogether.ts`). On Home (`r = 5.0`), 20 networks
share a world with **14 seats** and **80 large-rock equivalents** (`globeRocks: 80`), and a rule-based pilot has the place of the
person. When a ship is lost, the next network in the line gets the seat. A flight is one ship: it ends at the first crash, or after
two minutes (`maxTicks = 3600`). Each network flies ten times in each of four worlds (40 flights total), with other company.

- **They start in flight**, in any direction and with up to half of the top speed, so they have to fly from the first second.
- **The company learns too.** Every ship that a pilot meets is one of its own generation, and that gets harder by itself.
- **They can learn on any world of the game.** `createTraining({ world, globeRocks })` takes its radius and optional rock density.
  Rock counts scale by planet surface area (`rockSurface`), and smaller worlds have fewer seats (`seatsOn`), scaled cleanly from 14
  on Home so small moons do not overcrowd.
- **Every generation gets new worlds**, so there is nothing to learn by heart.
- **It is cheap.** A step of a world is a step of ten flights. A network alone among nine rule-based pilots takes about 30 times as
  long, because these compute more than a network.

Observe mode is another thing: there each network flies [alone with the rocks](../../hexagonoids-engine/docs/rocks.md#alone-with-the-rocks).
`createTraining({ alone: true })` does that.

## Close calls

After each world, its 20 networks all get the same eight close calls (`src/evaluation/dodging.ts`). A close call is a moment from that
world, two seconds before a ship hit a rock, with the rocks and ships that were there. A network flies on from there for three
seconds. Its points are multiplied by the square of the share that it survives: with six of eight it keeps 56%.

- **Why:** pilots saw the rock in 96% of their crashes, one second before, and most of them did nothing. A rule-based pilot gets away
  in 24 of 25 close calls, and a ship that nobody flies in every second one. A flight alone teaches it badly, because its
  score is mostly luck. A close call is the same for all, so it shows who is better.
- **How a pilot could cheat:** it cannot live on it, because without points there is nothing to keep. It could stay away from
  everything. With clean point weights (`miner: { rock: 1, ship: 0.5 }`) in the high-density training arena (80 rocks, 14 seats),
  all three goals enable close calls and disable aiming moments, and miners no longer use a separate 40 s `maxTicks` cap.
  In Variant B ablations against the old weights and default density, this cut crashes by 30% to 81% while lifting scores
  (+14–25% Hunter, +36–50% Miner, +7% Generalist High).
- **What it costs:** about half more computing for a generation. A part of that is that pilots live longer.
- Starting a flight in such a moment, without a score for it, taught nothing.

The numbers are in [the living world's project](../../../.devnotes/projects/04-living-world/README.md#what-came-out-so-far).

## The scorecard

One flight is mostly luck, and a champion is the luckiest of 100. So **a training score says nothing about how good a pilot
is.** These numbers come from worlds that no training saw, with eight rule-based pilots. Each pilot has a full turn of four ships, as an opponent
has before its points go back to 0. A row is 200 turns of the newest ten champions, for hunter and generalist from two training runs.

| Pilot | Points | A ship lives | Into a rock, a minute | Rocks a minute | Ships a minute | Shots a minute | Of these hit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Rule-based | 5,568 | 28 s | 0.3 | 7.0 | 1.9 | 15 | 59% |
| Generalist, 300 generations | 4,362 | 20 s | 1.3 | 3.3 | 2.9 | 21 | 28% |
| Generalist, 500 | 5,338 | 21 s | 1.1 | 2.8 | 3.5 | 23 | 28% |
| Hunter, 300 | 4,466 | 23 s | 1.0 | 1.6 | 2.8 | 18 | 26% |
| Hunter, 500 | 4,965 | 23 s | 0.9 | 1.4 | 3.0 | 15 | 30% |
| Miner, 500 | 2,384 | 16 s | 3.5 | 16.4 | 0.2 | 44 | 37% |
| Holds thrust and fire, and sees nothing | 638 | 9 s | 6.4 | 6.4 | 0.3 | 49 | 14% |

`scorecard.mjs` in [the living world's project](../../../.devnotes/projects/04-living-world/README.md) prints this table, and more. It
raises an alarm when anything but points makes more than a fifth of a training score. **Run it at 200 and 500 generations for every
change of a goal**, with two runs for each. After 50 generations, a goal that ends badly can still look good.

[`demo exam`](../../hexagonoids-demo/README.md#exam) plays whole rounds alone, for pilots that learned that way.
