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
| **hunter**     | a tenth    | 1000 points | goes for ships                                |
| **miner**      | its points | nothing     | lives on rocks, and leaves ships alone        |
| **generalist** | its points | 1000 points | plays for the scoreboard, whatever it takes   |

The hunter gets a little for rocks, because at first hardly any network ever hits a ship.

## What we want, and what pays for it

The last column is what the limit takes away from the points of a champion (hunter and generalist after 500 generations, miner
after 200) and of the rule-based pilot, in the generalist's score.

| We want pilots that…                 | What pays for it                                                                             | Without it                                                   | Hunter, miner, generalist; rule-based |
| ------------------------------------ | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------- |
| score                                | the points of each hit                                                                       |                                                              |                                       |
| stay alive                           | a crash ends the flight. All hits count in full from **30 seconds** on, half of that is half | they fly straight at everything, as a ship pays so much      | 45%, 28%, 35%; 15%                    |
| shoot with purpose                   | all hits count in full when **three in ten** shots hit                                       | they never stop firing                                       | 11%, 6%, 7%; 1%                      |
| shoot in flight                      | a hit counts in full from a **fifth of the top speed** on, and for nothing at rest           | a gun that turns on the spot is the best agent               | 6%, 10%, 7%; 18%                      |
| keep moving                          | all hits count in full when the ship moves for **six tenths** of the flight                  | they wait for rocks, and move only to shoot                  | 1%, 1%, 1%; 1%                        |

Nothing here pays for being near a person or for being fun. What a person sees of them comes from the rules of
[the arena](../../hexagonoids-engine/docs/arena.md), and has to be measured there.

**How a pilot could cheat:** a short flight with one lucky kill, which is why a network has eight flights. A hunter can still
fire at everything: three in ten is little, and a ship pays for many misses. Take care with another limit: the score used
to have four for one-sided use of the buttons, and it gave random buttons as much as a pilot with five times the points
([the study](../../../.devnotes/projects/03-hexagonoids-training/README.md)).

## How they fly

A generation flies together, in the arena of the game (`src/evaluation/flyTogether.ts`). 20 networks share a world with ten seats, and
a rule-based pilot has the place of the person. When a ship is lost, the next network in the line gets the seat. A flight is one ship: it
ends at the first crash, or after two minutes. Each network flies four times in each of two worlds, with other company.

- **They start in flight**, in any direction and with up to half of the top speed, so they have to fly from the first second.
- **The company learns too.** Every ship that a pilot meets is one of its own generation, and that gets harder by itself.
- **Every generation gets new worlds**, so there is nothing to learn by heart.
- **It is cheap.** A step of a world is a step of ten flights. A network alone among nine rule-based pilots takes about 30 times as
  long, because these compute more than a network.

Observe mode is another thing: there each network flies [alone with the rocks](../../hexagonoids-engine/docs/rocks.md#alone-with-the-rocks).
`createTraining({ alone: true })` does that.

## The scorecard

One flight is mostly luck, and a champion is the luckiest of 100. So **a training score says nothing about how good a pilot
is.** These numbers come from worlds that no training saw, with eight rule-based pilots. Each pilot has a full turn of four ships, as an opponent
has before its points go back to 0. There is one training run for each goal.

| Pilot                       | Points | A ship lives | Rocks a minute | Ships a minute | Shots a minute | Of these hit |
| --------------------------- | ------ | ------------ | -------------- | -------------- | -------------- | ------------ |
| Rule-based                  | 5,396  | 28 s         | 7.1            | 1.8            | 15             | 58%          |
| Generalist, 100 generations | 2,597  | 16 s         | 4.3            | 1.9            | 20             | 32%          |
| Generalist, 200             | 3,915  | 18 s         | 3.5            | 2.8            | 20             | 32%          |
| Generalist, 500 | 4,175 | 19 s | 2.8 | 2.9 | 21 | 27% |
| Hunter, 200                 | 3,338  | 15 s         | 4.2            | 2.9            | 36             | 20%          |
| Hunter, 500                 | 4,507  | 20 s         | 3.2            | 3.1            | 24             | 26%          |
| Miner, 200                  | 2,186  | 16 s         | 14.7           | 0.2            | 43             | 34%          |

`scorecard.mjs` in [the living world's project](../../../.devnotes/projects/04-living-world/README.md) prints this table, and more. It
raises an alarm when anything but points makes more than a fifth of a training score. **Run it at 200 and 500 generations for every
change of a goal**, with two runs for each. After 50 generations, a goal that ends badly can still look good.

[`demo exam`](../../hexagonoids-demo/README.md#exam) plays whole rounds alone, for pilots that learned that way.
