# Collisions

How a bullet hits a rock and a rock hits a ship. The code is in `src/features/engine/collision/`:
`detectCollisions` lists the pairs that touch, and `handleCollisions` changes the game.

## Where it sits in a tick

`step()` does things in this order:

```text
time → inputs → move → remove old bullets → detect → handle → bring ships back → rock supply
```

Old bullets go first, so a bullet whose time is up cannot score.

## Detecting

Every object counts as a circle. Each bullet and each ship is compared with every rock, by the angle between
them. That is 70 rocks or so on the whole globe, so `detectCollisions` first writes down where they are, as plain
numbers in one list. Reading that list is much quicker than visiting each rock again for every ship and bullet, and quick
enough to need no index of who is near whom. A bullet takes the first rock that touches it, so each bullet gives **at most one pair** in a
tick. A ship takes every rock that touches it, so it can give several.

A ship that has just come back is safe for `SHIP_REGENERATION_GRACE_PERIOD` (two seconds). There is no
flag for this. `detectCollisions` compares the clock with `player.regeneratedAt`, which is why it needs
the whole game state.

## Handling

**A bullet and a rock.** The player who fired it scores, also when their ship is gone by then, `onScoreChanged` and `onCollision` are called, the bullet
is destroyed and the rock splits. A bullet or a rock counts once per tick. Two bullets that reach the
same rock together score once, and a rock that was just shot cannot crash into a ship in that tick.

**A ship and a rock.**

1. If the caller gave a `verifyCollision` hook, it can say no. A circle is only roughly the shape on
   screen, so the app uses this to compare the drawn outlines. Training draws nothing and goes by the
   circles. After a no, the next rock that touches the ship is looked at.
2. `onCollision` is called, the ship is destroyed and `onPlayerDied` is called.
3. With no lives left, the game ends and `onGameOver` is called. From then on nothing scores, so the number
   on the game over screen does not change.

Training does count the shots that are still in the air after the last crash. The simulators call
`landShots()`, which moves everything on until those shots have hit or are too old.

A ship crashes once in a tick, however many rocks touch it. The rock is not harmed by a crash. It does
not split, and it stays where it was.

**In the arena and the overseer's world** ships also crash into each other, and can shoot each other down. Both go through
`verifyCollision` too. A bullet never hits the ship of the player who fired it. See [the arena](arena.md) and
[the overseer](overseer.md), whom nothing hits. In a game of Play ships pass through each other.
