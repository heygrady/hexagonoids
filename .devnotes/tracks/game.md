# Track: game

**Purpose:** a finished, fun game of Asteroids on a sphere, in the browser. **Status:** active.

## Scope

The rules of the game, how it is drawn, its sound and its controls. It does not own the agents that play
it, or observe mode; the [agents](agents.md) track does.

Read first: [how the game is put together](../../apps/hexagonoids/docs/structure.md),
[the arena](../../packages/hexagonoids-engine/docs/arena.md),
[collisions](../../packages/hexagonoids-engine/docs/collisions.md) and
[how rocks fill the world](../../packages/hexagonoids-engine/docs/rocks.md).

Code: `apps/hexagonoids/src/components/hexagonoids`, `packages/hexagonoids-engine`,
`packages/h3-babylon`.

## Now

- Arena mode is built, and waits for the owner to play it
  ([261225-game-arena](../tickets/open/261225-game-arena.md)).
- The sound effects are done
  ([261225-game-sound-effects](../tickets/closed/261225-game-sound-effects.md)).
- The menus, pause, settings and high scores are done
  ([261225-game-menus](../tickets/closed/261225-game-menus.md)).
- Rocks stay near the ship now, and waves grow by one
  ([261225-game-rock-population](../tickets/closed/261225-game-rock-population.md)).
- Standing still pays better than flying. The owner decides if that should change
  ([261225-game-standing-still](../tickets/open/261225-game-standing-still.md)).
- The owner decides what else a complete game needs
  ([261225-game-complete-game](../tickets/open/261225-game-complete-game.md)).
- Turning, split rocks and new rocks behave as the code always said they should
  ([261225-game-physics-feel](../tickets/closed/261225-game-physics-feel.md)).
- The game moves from Babylon.js to Babylon Lite, in eight phases. Phase 1 is done. Phase 3 is built, and its
  browser test passes in CI. Phase 2 is next ([project](../projects/01-babylon-lite/README.md)).

## Proven, not yet integrated

- The game drawn with Babylon Lite: a renderer in `components/hexagonoids/render`, and an experiment around it
  that plays the game. The site uses neither. Phase 6 brings them in
  ([261225-game-lite-switch](../tickets/open/261225-game-lite-switch.md)).

## Backlog

- The phases of the move, in order: [engine maths](../tickets/open/261225-game-engine-maths.md),
  [Lite renderer](../tickets/closed/261225-game-lite-renderer.md),
  [observe mode's words](../tickets/open/261225-game-observe-text.md),
  [plain frame](../tickets/open/261225-game-plain-frame.md),
  [the switch](../tickets/open/261225-game-lite-switch.md) and
  [no store around the engine](../tickets/open/261225-game-no-engine-store.md).
- Improve the sound effects ([261225-game-better-sounds](../tickets/open/261225-game-better-sounds.md)).
- Trained agents as opponents in the arena, once they play well enough. A pilot is one function, so they fit in
  without a change to the game.
- Parked: music, through the same audio code as the sound effects
  ([261225-game-music](../tickets/parked/261225-game-music.md)).
