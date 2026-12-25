# Track: game

**Purpose:** a finished, fun game of Asteroids on a sphere, in the browser. **Status:** active.

## Scope

The rules of the game, how it is drawn, its sound and its controls. It does not own the agents that play
it, or observe mode; the [agents](agents.md) track does.

Read first: [how the game is put together](../../apps/hexagonoids/docs/structure.md) and
[collisions](../../packages/hexagonoids-engine/docs/collisions.md).

Code: `apps/hexagonoids/src/components/hexagonoids`, `packages/hexagonoids-engine`,
`packages/h3-babylon`.

## Now

- Sound effects are being made on another branch
  ([261225-game-sound-effects](../tickets/open/261225-game-sound-effects.md)).
- The owner decides what a complete game needs
  ([261225-game-complete-game](../tickets/open/261225-game-complete-game.md)).

## Proven, not yet integrated

- None.

## Backlog

- The engine's entity and player hooks never update
  ([261225-game-entity-hooks](../tickets/open/261225-game-entity-hooks.md)).
- Parked: music, through the same audio code as the sound effects
  ([261225-game-music](../tickets/parked/261225-game-music.md)).
