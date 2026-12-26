# The arena

A game against other ships. `startArena(state, playerId, opponents, rng)` starts it, in place of
`restartGame`. Everything else goes through `step()`, as in any game.

## The rules

1. **Opponents are players.** They have the same ship, speed, gun and rocks, and as many lives. Their ids are
   `opponent-1`, `opponent-2` and so on, and `isOpponent(player)` tells them from people. The only difference is
   what happens after the last ship: an opponent starts again, with no points and all of its lives. A person who
   loses the last ship ends [the round](#rounds).
2. **Ships can shoot each other and crash into each other.** A ship that is shot down is worth
   `ARENA_KILL_VALUE` to the player who fired, also if that player has crashed since. When two ships crash
   into each other, both are lost and nobody scores. A player's own bullets do no harm to them. These hits
   count only while `state.mode` is `arena`, so nothing changes in other games or in training.
3. **Opponents come to the fight.** The globe is large and the screen shows 3% of it, so ships that start
   anywhere would never meet. An opponent comes in the way a rock does: just out of range of a player who is
   not an opponent, off screen, clear of rocks and other ships, and already on its way there. It is safe for
   `SHIP_REGENERATION_GRACE_PERIOD`, as every new ship is.
4. **They stay near.** An opponent that is further than `ARENA_RANGE` from every such player, off screen, and
   flies away comes in again, like a new one.
5. **They only shoot where a player sees them.** An opponent's gun works within `ARENA_GUN_RANGE` of a player who
   is not an opponent. That player can shoot anywhere.
6. **They come one after another,** the last after `ARENA_ENTRY_PERIOD`. After a crash an opponent is back
   in `ARENA_RETURN_PERIOD`. It waits while no such player has a ship.

"A player who is not an opponent" is a person in the game. In training nobody is there: a rule-based pilot flies that
ship, and the network that learns flies an opponent's. So it learns with the same rules that it meets in the game.

Rules 4 and 5 and the safe start are there for the person. Without them, learned pilots were on the screen 28% of the time,
and more than half of the shots that hit a person came from off screen. Rocks come in off screen too, so many wait
just outside of it, where the opponents come in. Without the safe start, one ship in six crashed within two seconds.

## Rounds

A game in the arena has `ARENA_ROUNDS` rounds. A round ends when the person has lost the last ship, and only then. The
world never stops for it: rocks and opponents fly on, and opponents who are lost come back.

- **The points of a round** are those of the moment it ended. They are in `state.rounds`, the person first. From then on
  until the next round begins nobody scores and nobody pays with a life. `endedAt` says when it ended.
- **`winnerOf(round)`** is who has the most points. If it is equal, the person is the winner.
- **`startNextRound(state, playerId, place, rng)`** gives everybody 0 points and all lives, and puts the person's new
  ship at a place. The round begins `ROUND_COUNTDOWN` later, at `nextRoundAt`. Until then nothing hits that ship and its
  keys do nothing. As with any new ship, it is safe for a moment after that, too.
- **`findFreePlace(state, near, milliseconds)`** finds a place for it, as near as can be, where no rock comes close
  in that time.
- **`pointsOf(state, playerId)`** adds up all rounds and the one that is on.

Whoever shows the game decides when to go on. `hasNextRound(state)` says whether there is anything to go on to. Play and
training have no rounds: they end with the last ship.

## Pilots

A pilot presses the keys of one ship. It sees the whole game and gives the keys that are down:

```ts
interface Pilot {
  fly: (state: GameState, playerId: string) => PlayerInputState
}
```

`createOpponentPilots(createPilot)` keeps one for each opponent, and gives the inputs of all of them for a
tick. `createPilot` gets the id of the player. To let trained agents fly, let it wrap a network. Nothing else
changes.

`createRulePilot(rng)` is the pilot of today. It has a few fixed rules, in this order:

1. If the ship is about to hit something, fly to where there is most room.
2. Shoot the rock that would hit first.
3. Shoot the ship it hunts, if that is near. Otherwise shoot a near rock, and then fly on to that ship. It
   picks a ship by distance and chance, and stays after it for 5 to 12 seconds. So not everybody comes for
   the same one.

It plays like a person. It looks around six to ten times a second and acts one look late. Its aim is off by
a different amount each time, and it does not shoot whenever it could. It never shoots at something further
away than a player can see.

## The numbers that tune it

The first five are in the "Arena" part of `src/features/engine/constants.ts`. The rest are in
`rollHabits` in `src/features/pilot/createRulePilot.ts`. Each pilot rolls its own habits from a range, so
that no two fly alike.

| Number                | Value      | A higher value means                                          |
| --------------------- | ---------- | ------------------------------------------------------------- |
| `ARENA_KILL_VALUE`    | 1000       | hunting ships pays better than shooting rocks                 |
| `ARENA_RETURN_PERIOD` | 4 s        | more of a breath after a kill                                 |
| `ARENA_ENTRY_PERIOD`  | 5 s        | a slower start                                                |
| `ARENA_RANGE`         | 26°        | opponents wander further, and are on the screen less          |
| `ARENA_GUN_RANGE`     | 11°        | more shots from ships that are not on the screen              |
| `aimError`            | 25° to 45° | opponents miss more. The first one to turn if they are too good |
| `trigger`             | 12% to 30% | opponents shoot more                                          |
| `nerve`               | 1.6 to 2.2 s | they dodge earlier, and live longer among rocks             |
| `cruise`              | 9 to 14°/s | they fly faster, meet more often, and crash more              |
| `keepAway`            | 10° to 16° | they fight from further away                                  |
| `reaction`            | 100 to 170 ms | they are slower to see and to act                          |

A kill is worth 1000 because a large rock with all of its pieces is worth 1050, and because the small saucer
of the arcade game was worth 1000. In simulated games the arena then pays 10 to 30% more per second than Play,
and a game is about half as long.
