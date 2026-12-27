# Track: game

**Purpose:** a finished, fun game of Asteroids on a sphere, in the browser. **Status:** active.

## Scope

The rules of the game, how it is drawn, its sound and its controls. It does not own the agents that play
it, or observe mode; the [agents](agents.md) track does.

Read first: [how the game is put together](../../apps/hexagonoids/docs/structure.md),
[the arena](../../packages/hexagonoids-engine/docs/arena.md),
[the overseer's world](../../packages/hexagonoids-engine/docs/overseer.md),
[collisions](../../packages/hexagonoids-engine/docs/collisions.md) and
[how rocks fill the world](../../packages/hexagonoids-engine/docs/rocks.md).

Code: `apps/hexagonoids/src/components/hexagonoids`, `packages/hexagonoids-engine`.

## Now

- Arena mode is built, and waits for the owner to play it
  ([261225-game-arena](../tickets/open/261225-game-arena.md)).
- The arena gets options, a scoreboard and rounds, and its pilots learn when they die
  ([261226-game-arena-options](../tickets/open/261226-game-arena-options.md)).
- The whole globe is the arena, and nothing in it is moved
  ([261226-game-arena-globe](../tickets/open/261226-game-arena-globe.md)).
- Opponents starts at 0 now, and that takes the place of Play: three rounds alone, on a globe that gets fuller. It waits for the
  owner to play it ([261226-game-arena-alone](../tickets/open/261226-game-arena-alone.md)).
- The overseer, a mode to watch over a world of pilots, is built, and waits for the owner to play it
  ([261226-game-overseer](../tickets/open/261226-game-overseer.md)).
- Worlds have their own size and light, the first step to [a solar system](../projects/05-solar-system/README.md). It waits for the owner
  to judge it ([261226-game-worlds](../tickets/open/261226-game-worlds.md)).
- The overseer has a map of the worlds, and flies from one to the next. It waits for the owner to fly it
  ([261226-game-solar-map](../tickets/open/261226-game-solar-map.md)).
- Each world has pilots of its own, and sends them to the arena. It waits for the owner to play it
  ([261226-game-world-populations](../tickets/open/261226-game-world-populations.md)).
- The other worlds hang in the sky of each one ([261226-game-sky](../tickets/open/261226-game-sky.md)).
- Most worlds have more than two lights, and two moons have eclipses ([261226-game-world-lights](../tickets/open/261226-game-world-lights.md)).
- The campaign goes from world to world. A first version of it waits for the owner to play it
  ([261226-game-campaign](../tickets/open/261226-game-campaign.md)).
- The arena can be on every world that was won, and the choice of a population is gone
  ([261226-game-arena-worlds](../tickets/open/261226-game-arena-worlds.md)).
- The sound effects are done
  ([261225-game-sound-effects](../tickets/closed/261225-game-sound-effects.md)).
- The menus, pause, settings and high scores are done
  ([261225-game-menus](../tickets/closed/261225-game-menus.md)).
- Standing still pays better than flying. The owner decides if that should change
  ([261225-game-standing-still](../tickets/open/261225-game-standing-still.md)).
- The owner decides what else a complete game needs
  ([261225-game-complete-game](../tickets/open/261225-game-complete-game.md)).
- Turning, split rocks and new rocks behave as the code always said they should
  ([261225-game-physics-feel](../tickets/closed/261225-game-physics-feel.md)).
- The camera leans ahead of a fast ship ([261226-game-camera-lean](../tickets/closed/261226-game-camera-lean.md)).
- V shows more of the globe, or all that there is to see of it, to look at how a game works
  ([261226-game-view-key](../tickets/closed/261226-game-view-key.md)).
- The game draws with Babylon Lite, and that is live
  ([261225-game-lite-switch](../tickets/closed/261225-game-lite-switch.md)). All of
  [the move](../projects/01-babylon-lite/README.md#phases) is done.

## Backlog

- Improve the sound effects ([261225-game-better-sounds](../tickets/open/261225-game-better-sounds.md)).
- Trained agents as opponents in the arena, once they play well enough. A pilot is one function, so they fit in
  without a change to the game.
- Music behind the menus and the games. The game's side is built, and it waits for the song
  ([261225-game-music](../tickets/open/261225-game-music.md)).
