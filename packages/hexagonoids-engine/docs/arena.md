# The arena

A game on the whole globe, against other ships or alone with the rocks. `startArena(state, playerId, opponents, rng, rocks)`
starts it. Everything else goes through `step()`, as in any game. With 0 opponents, the globe
[gets fuller while the person lives](rocks.md#alone-with-the-rocks). All other rules stay.

## The rules

1. **Opponents are players.** They have the same ship, speed, gun and rocks, and as many lives. Their ids are
   `opponent-1`, `opponent-2` and so on, and `isOpponent(player)` tells them from people. The only difference is
   what happens after the last ship: an opponent starts again, with no points and all of its lives, and rounds change neither. A person who
   loses the last ship ends [the round](#rounds).
2. **Ships can shoot each other and crash into each other.** A ship that is shot down is worth
   `ARENA_KILL_VALUE` to the player who fired, also if that player has crashed since. When two ships crash
   into each other, both are lost and nobody scores. A player's own bullets do no harm to them.
3. **Nothing that lives is ever moved.** Ships and rocks are where they flew to, also on the other side of the globe. A
   ship that flies out of sight is still there, and one can go after it.
4. **A new ship rests.** It comes in off screen, 8° or more from every rock, and as far from the other ships as can be
   (`findRoom`, the best of 12 random places). It points anywhere, and it is safe for `SHIP_REGENERATION_GRACE_PERIOD`,
   as every new ship is.
5. **It comes in on the person's side of the globe,** at most `ARENA_COMPANY_RANGE` away. The globe is large and the screen
   shows 3% of it. If new ships came in anywhere, one would meet them seldom. From there it flies wherever it likes.
6. **They come one after another,** the last after `ARENA_ENTRY_PERIOD`. After a crash an opponent is back in
   `ARENA_RETURN_PERIOD`. It waits for nobody: while no person has a ship, it comes in anywhere.
7. **Nobody is shot from off screen.** Opponents shoot rocks and each other wherever they are. But what an opponent
   fires further than `ARENA_GUN_RANGE` from every person goes through the ships of people.
8. **The globe holds the same amount of rock all the time,** when there are opponents. See [how rocks fill the world](rocks.md).

A person is a player who is not an opponent. In training nobody is there: a rule-based pilot flies that
ship, and the networks that learn fly those of the opponents. So they learn with the same rules that they meet in the game
([how they fly](../../hexagonoids-environment/docs/goals.md#how-they-fly)).

## How often one meets somebody

Here is what a person meets with learned pilots (60 generations) and Medium rocks, in three games of an hour for each
line. The first number is for a person who only flies about, and the second for one who hunts. "On screen" is within 16° of
the ship:

| Opponents | A ship on screen | Explosions a minute there | A pilot lives | Deaths a minute, everywhere |
| --------- | ---------------- | ------------------------- | ------------- | --------------------------- |
| 4         | 14%, 30%         | 0.3, 2.3                  | 33 to 41 s    | 6                           |
| 6         | 20%, 32%         | 0.4, 2.5                  | 30 to 35 s    | 10                          |
| 8         | 24%, 37%         | 0.7, 3.1                  | 27 to 30 s    | 15                          |
| 10        | 28%, 39%         | 1.0, 3.2                  | 24 to 27 s    | 20                          |

About half of them die of rocks, a third are shot down, and a tenth crash into each other. With 10 opponents that came in
anywhere on the globe, it was 18% and 32% (in shorter games).

## Rounds

A game in the arena has `ARENA_ROUNDS` rounds. A round ends when the person has lost the last ship, and only then. The
world never stops for it: rocks and opponents fly on, and opponents who are lost come back.

- **The points of a round** are those of the moment it ended. They are in `state.rounds`, the person first. From then on
  until the next round begins nobody scores and nobody pays with a life. `endedAt` says when it ended.
- **`winnerOf(round)`** is who has the most points. If it is equal, the person is the winner.
- **`startNextRound(state, playerId, place, rng)`** gives the person 0 points and all lives, and puts the new
  ship at a place. An opponent keeps its points and its lost ships. Both start again only when it loses its fourth ship. The round begins `ROUND_COUNTDOWN` later, at `nextRoundAt`. Until then nothing hits that ship and its
  keys do nothing. As with any new ship, it is safe for a moment after that, too.
- **`findFreePlace(state, near, milliseconds)`** finds a place for it, as near as can be, where no rock comes close
  in that time.
- **`roundPoints`** of a player are what it has made since the round began. They stay when an opponent's points start again. In `state.rounds`
  they are `made`.
- **`pointsOf(state, playerId)`** adds up all rounds of a person and the one that is on.
- **`startNextGame(state, playerId, place, rng)`** plays three more rounds in the same world, once the last one is over.
- **`startWithCountdown(state, playerId)`**, right after `startArena`, counts down to the first round as well.

Whoever shows the game decides when to go on. `hasNextRound(state)` says whether there is anything to go on to. Training never
goes on: there a flight ends with its first crash.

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
| `ARENA_COMPANY_RANGE` | 60°        | new ships come in further away, and are on the screen less    |
| `ARENA_GUN_RANGE`     | 11°        | more harm from ships that are not on the screen               |
| `aimError`            | 25° to 45° | opponents miss more. The first one to turn if they are too good |
| `trigger`             | 12% to 30% | opponents shoot more                                          |
| `nerve`               | 1.6 to 2.2 s | they dodge earlier, and live longer among rocks             |
| `cruise`              | 9 to 14°/s | they fly faster, meet more often, and crash more              |
| `keepAway`            | 10° to 16° | they fight from further away                                  |
| `reaction`            | 100 to 170 ms | they are slower to see and to act                          |

A kill is worth 1000 because a large rock with all of its pieces is worth 1050, and because the small saucer
of the arcade game was worth 1000. In simulated games, opponents then pay 10 to 30% more per second than rocks in waves did.
