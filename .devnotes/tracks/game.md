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

- The sound effects are in the game. They wait for the release of the audio packages
  ([261225-game-sound-effects](../tickets/open/261225-game-sound-effects.md)).
- The menus, pause, settings and high scores are done
  ([261225-game-menus](../tickets/closed/261225-game-menus.md)).
- The owner decides what else a complete game needs
  ([261225-game-complete-game](../tickets/open/261225-game-complete-game.md)).
- The owner plays and judges three changes to the look and feel
  ([261225-game-physics-feel](../tickets/closed/261225-game-physics-feel.md)).

## Proven, not yet integrated

- None.

## Backlog

- Improve the sound effects ([261225-game-better-sounds](../tickets/open/261225-game-better-sounds.md)).
- More game modes, such as a battle against an AI. No ticket yet.
- Parked: music, through the same audio code as the sound effects
  ([261225-game-music](../tickets/parked/261225-game-music.md)).
