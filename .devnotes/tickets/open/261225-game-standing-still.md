---
title: Standing still pays better than flying
status: open
track: game
created: 2026-12-25
updated: 2026-12-25
---

A ship that never moves can make more points than one that flies. The training of agents showed it: the best of
them stop flying. A person can do it too. This is a question about the game, for the owner. Nothing is changed.

## What it is worth

200 games each. "Slow hands" means ten decisions a second that take effect 100 to 165 ms later, about as late as a
person. The arena has four opponents. "±" is the margin of error.

| Pilot                                                                     | Play           | Arena        |
| ------------------------------------------------------------------------- | -------------- | ------------ |
| Never moves, aims exactly, no delay                                       | 34,786 ± 952   | 12,753 ± 717 |
| **Slow hands: never moves, holds fire, turns to the nearest rock**        | 20,041 ± 1,265 | 12,396 ± 753 |
| The rule-based pilot, which flies, dodges and aims                        | 16,531 ± 951   | 5,539 ± 500  |
| Slow hands: the same as above, but thrusts when the rock is off to a side | 6,167 ± 474    | 6,102 ± 486  |
| Holds left and fire, and looks at nothing                                 | 5,074 ± 360    | 7,270 ± 511  |
| Rule-based pilot without its thrust key                                   | 2,256 ± 235    | 1,272 ± 158  |

- **With a person's reactions, standing still gets a fifth more than the rule-based pilot in Play, and more than
  twice as much in the arena.** Speed of hand is only a part of it.
- **In the arena, holding two keys down beats the rule-based pilot.**
- **It is the firing that pays, together with the standing.** The rule-based pilot fires when it expects to hit, and
  without its thrust key it dies in 85 seconds.
- The third and fourth row are not the best way to fly. A person who flies well may beat all of these.

## Why

Holding fire costs nothing. The gun fires every 150 ms and a shot lives for 900 ms, so up to six shots are in the
air. Rocks come to the ship, because new ones start around it. And nothing hunts a ship that stays where it is.

## What could change

- **Fewer shots in the air.** The original game allowed four. This is the smallest change, and it makes aim count.
- **Something that hunts a ship that stays**, like the saucers of the original. In the arena that can be the
  opponents: a hunter that learns should find an easy target.
- **Points for moving**, for example a bonus that grows while the ship flies.
- **Nothing.** It is a way to play, and it may be dull enough that nobody does it for long.

If the rules change, agents learn other ways to fly, so it is worth deciding before their training is tuned.

## Done when

- [ ] The owner has decided whether the game should change.
- [ ] If it does: the table is measured again.

## Log

- 2026-12-25: filed.
- 2026-12-26: Play is [the arena without opponents](261226-game-arena-alone.md) now, and there it is the same. In 60 rounds the gun
  that aims exactly and never moves makes 40,188 ± 4,506 points, and the rule-based pilot 14,668 ± 1,512.
- 2026-12-25: measured against the opponents that learn
  ([the project](../../projects/03-hexagonoids-training/README.md#how-they-fight)). A gun that never moves shoots down less
  than half as many of them as of the rule-based ones, because they are hard to hit. The hunter shoots it down almost
  twice as often, but rocks still end most of its lives. Nothing in the rules is changed.
