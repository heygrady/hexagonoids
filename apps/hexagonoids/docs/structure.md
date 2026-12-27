# How the game is put together

The game in the browser: `src/components/hexagonoids/`. The rules of the game are in
[`@heygrady/hexagonoids-engine`](../../../packages/hexagonoids-engine/README.md). The app draws the
engine's state, passes it the keys, and adds effects. Paths below start at
`src/components/hexagonoids/` unless they say otherwise.

## The component tree

`HexagonoidsCanvas.tsx` holds it all:

```text
EngineProvider                 the game engine and its hooks
  FrameProvider                works out each picture, and calls who moves the game on
    AppModeProvider            play, observe or spawn-debug, from the URL
      InputBridgeProvider      which flight keys are down
        SettingsProvider       sound and music on or off, the choices for the games, and the game played last
          GameScreenProvider   which screen is open, and the high scores
            GameCanvas         the canvas and the renderer; decides when a picture is drawn
              ModeGameLoop     moves the game on, one way per mode
              GameSound        plays sounds as things happen
              ObserveOverlay   what observe mode is doing, in words
              Scoreboard       the points in the arena, the result of a round, and the countdown
              ArenaProgress    how far the pilots are by now, in the corner
              GameMenu         every menu, and the keyboard
```

What is inside `GameCanvas` is only there while the game can be drawn. There are no components for ships, rocks or
cells.

**The game is not in Solid.** `EngineProvider` makes it with `createGame`, and `useEngine` returns it: a plain object that
changes in place, many times a second. No memo, effect or JSX sees that. Read it when something happens, or for each
picture as below. If the page has to follow something of the game, set a signal when it happens.

## From the engine to the screen

For each picture, `canvas/GameCanvas.tsx` does this, in one callback and always in this order:

1. `onTick` callbacks move the game on. Each gets the milliseconds since the last picture. The loop of the mode is
   one of them.
2. `onPicture` callbacks look at what has happened. The sound does this, so that a shot is heard when it is seen.
3. `frame.fill` works out the picture, and `renderer.commit` hands it to the graphics card.

Components call `onTick` and `onPicture` from `engine/FrameProvider.tsx`. Both end with the component. The order in which
components are on the page does not matter. Nothing in these callbacks goes through a signal, a store or an effect.
Signals hold only what changes rarely, such as "paused", "in view" and "no WebGPU".

**When it draws.** Only while the game is not paused and enough of it is in view: 60% of the canvas, or 60% of the
window if the window is lower than that (`canvas/isEnoughInView.ts`). Otherwise the renderer stops, and the game with
it. When the canvas gets another size in that time, it draws one picture, so that nothing is stretched. A change
that has to be seen during a pause needs that too: call `renderer.draw`.

**When it cannot draw.** A browser without WebGPU gets a message in place of the game. So does a page that lost the
graphics card and got no other. The words are in `GameCanvas.tsx`.

Two folders have plain functions and no Solid:

- **`frame/`** works out what to draw. `createFrame` in `frame.ts` reads the engine's state and fills lists, once for
  each picture. It does not know Babylon Lite, so its tests need no graphics card.
- **`render/`** draws the lists. A list holds a matrix, and sometimes a colour, for everything of one shape
  (`instances.ts`, `shapes.ts`). `renderer.ts` and `mapScene.ts` are the only files that know
  [Babylon Lite](babylon-lite.md).

| File in `frame/`  | What it works out                                                           |
| ----------------- | --------------------------------------------------------------------------- |
| `frame.ts`        | one picture: ships, flames, rocks and bullets, and what the parts below add |
| `view.ts`         | where the camera is, what it sees, and how it follows the ship              |
| `lean.ts`         | how far the camera leans, and how it gets there                             |
| `zoom.ts`         | how far away the camera is: the steps of the view key, and the pull back    |
| `map.ts`          | all worlds on their orbits, and the flight there and back                   |
| `arrivals.ts`     | how large a new ship or rock is while it comes in, and a rock that goes     |
| `cells.ts`        | which hexagons are lit, and how they fade                                   |
| `debris.ts`       | sparks, and the pieces of a broken ship                                     |
| `bodies.ts`       | the other worlds in the sky, and the light on all of them                   |
| `light.ts`        | the colour of the light over the camera                                     |
| `drawHud.ts`      | all of the hud: the three below, and how it goes away at the end of a game  |
| `score.ts`        | the score and the lives                                                     |
| `board.ts`        | the points of the opponents or of the rounds, and the result of a round     |
| `corner.ts`       | how far the pilots are                                                      |
| `lines.ts`        | words and ships in lines, for the hud                                       |
| `hud.ts`          | where the hud hangs, right under the camera                                 |
| `motion.ts`       | how the parts of the hud move and fade                                      |
| `crashCheck.ts`   | whether two outlines touch                                                  |
| `spawnMarkers.ts` | the red cells of spawn debug                                                |

**Worlds.** `state.world` says how large the globe is ([worlds](../../../packages/hexagonoids-engine/docs/worlds.md)). `createFrame`
makes everything that depends on it anew when a game starts on another world: the camera, the cells, the debris and the light. `frame.picture`
tells the renderer which ball to draw. The camera is as high over the ground everywhere, so a ship is as large on the screen as on Home.
Things behind the horizon are not drawn. On a small world that is much of what is near, and the ball lets light through.

The address `?world=pale` puts the page on another world, and opens that one in the arena for this visit. The number of the overseer's ships in
the menu is that of Home, and `menu/settings.ts` makes it fit. The number of opponents is the same on every world.

**The light of a world** is in `worlds/worldLights.ts`: a colour over each pole, and how bright it is. The ground is grey everywhere, ships
and rocks are white, and nothing is painted. Most worlds have a `rig` with more: a third colour, a sharp edge, bands, a glow from the planet, a
night, or shadows. Home and Haze have none, and the lamps of Lite light all of them.

- **The ground of a world with a rig** and its cells have a shader of their own. Its light is one piece of code, `render/lightShader.ts`, and all
  bodies in the sky and on the map have the same. `rigOf` in `frame/bodies.ts` fills in its numbers. So a world looks the same from all sides.
- **Ships, rocks, shots and numbers** have the lamps of Lite on every world. No shadow falls on them, so they are easy to see in the dark. Where
  the colour is dark to the eye, as crimson is, `forThings` puts some white into their light.
- **Two moons move,** Brim and Amber, by the clock in `worlds/solarSystem.ts`. It goes on with the game, stands still in a pause and while one
  looks at another world on the map, and a new game does not set it back. Nothing else about the light has a time of its own, except the colours
  of Deep, which drift.
- **Eclipses follow from that table and that clock.** When the planet is before the sun in the sky of the moon, the moon gets dark. When the moon
  is before the sun, its round shadow wanders over the ground of the planet. `eclipse` in the rig says how much light is left.

**A new game** has to call `frame.startGame()`, right after the engine starts it. That puts the camera over the ship.

**What is drawn.** `createDrawnTest` in `view.ts` says yes to all of which a part can be in the picture, and to
some things around it. It needs the radius of the thing. A new kind of thing has to give one, or it vanishes while
its edge is still in view.

**Leaning ahead.** A fast ship flies near the edge of the screen, where the player sees the least of what comes. So
the camera leans towards that edge: `leanAhead` in `view.ts`. It stays where it is and turns about its own place,
up to 10° up and down and 3° to the sides of a 16:9 window, which show more as it is. `LEAN_STRENGTH` in `lean.ts`
is how much. The faster the ship and the nearer it is to the edge, the further. A slow ship makes no difference. A
spring moves the lean, so it never jumps. The way that the camera follows the ship does not change, because
`follow` goes by a camera that looks straight down.

The corners can show the horizon then. Lit cells lie above the ball that is drawn, so there they would stand out
against the sky. `createHorizonFade` lets them fade before that.

**Further away.** The V key makes the camera go from its normal distance to one that shows twice as much, then to
one that shows the whole globe, and back. It is there to look at how the game works, and no screen speaks of it. It
changes only the picture: `view.distance`. From there the camera also leans less, and not at all with the whole globe
in view. The engine's hooks and `follow` do not look at that distance, so the same keys give the same game at each. A test plays a game from all three. The light keeps its
place behind the camera, and the score in front of it.

**The map of the worlds** is one step further than the whole globe, and only the overseer has it. It is the same scene and the same
camera, so the way there is a flight. Left and right go from world to world, thrust goes down to the one on the screen, and V goes back
to the world of the game. The name of a world is all that the screen says.

- **Where everything is** is in `worlds/solarSystem.ts`: the worlds, and five bare bodies that nobody can go to. The distances are
  pressed together much more than the sizes. Two moons go round their planets, once in 5 and in 7 minutes.
- **The world of the game stays in the middle of the scene,** and the map is laid around it. So nothing that draws the game knows of the
  map. `map.camera()` is between the camera of the game and that of the map, and `map.things` shrinks ships and rocks on the way.
- **The lamps can only shine on one world,** which is `map.lit`. That one has the real globe. The others have a shader that does the
  same sums (`mapShaders.ts` and `lightShader.ts`), with the light from `frame/bodies.ts`. A bare body has the light of the world that it belongs
  to. The real lamps go to the chosen world as soon as the cells of the game's world are dark, and nobody sees the change: a browser test
  compares both, and they are the same to 6 steps of 255. **If a lamp or the material of the globe changes in `renderer.ts`, change
  those shaders too.** That test fails otherwise.
- **Orbits and rings** are circles in one list. A shader makes their lines equally thick on the screen, however far away they are. The
  orbit of the chosen world leaves room for its name.
- **A moon that moves** takes the camera along, or it would always be a little ahead, and the picture would jump on arrival. Its orbit rises
  behind the planet (`rise`), so the planet never hides it. While it is behind the planet its name is beside it, and not on the planet.
  The name fades over when the moon gets there.
- **`mapScene.ts` makes the shapes** of the other bodies right after the first picture, which takes about 0.05 seconds once. While none of them
  is in the picture its lists are empty, and the game draws just what it drew before.
- **Only the world on the screen goes on.** `useGameLoop` does nothing while the camera is at another one, and nothing is heard on the map.
- The map has room for one more line under the name.

**The sky** has the same bodies, on every world and in every mode. They are the shapes of the map, from the same table, so one sees
each of them in the direction where the map has it. They rise and set because one flies round the globe. Nobody plays there.

- **They are always behind the globe.** On the map some are nearer than the camera is when it shows the whole globe. So `spreadOf` moves
  all of them away and makes them larger by the same amount, which looks the same from the camera.
- **They are dimmer than the game and let the background through,** so that the edge of the globe and the numbers stay easy to read. How much is
  at the top of `frame/map.ts`. One that would look as small as a shot is left out.
- **Only what is in the picture gets drawn.** `createSkyTest` leaves out what is outside of it or behind the globe.
- **The flight to the map begins in the sky.** On the way each body goes from its place there to its place on the map, before the lamps
  can go to another world.
- **Halo's own rings** are drawn from Halo too, but only the half that is behind the globe. The other half would be right before one's eyes.
- **A few cells are lit** on each world, always the same ones (`worlds/trails.ts`). They fade on the way to the map.

**Shapes.** The outlines are plain pairs of numbers in `ship/shipShapes.ts` and `rock/rockShapes.ts`. What is drawn,
the crash check and the menu's ship all come from them.

**A lost graphics card.** Another program or a driver can take it away. The renderer then makes the scene again and
goes on. In a pause it draws the last picture again.

## Engine hooks

The engine calls back into the app through hooks. `createFrame` makes four, and `FrameProvider` gives them to the
engine:

| Hook                      | What the app does                                                            |
| ------------------------- | ---------------------------------------------------------------------------- |
| `getRegenerationPosition` | puts the player's new ship at the centre of the camera, where they can see it |
| `verifyCollision`         | compares the drawn outlines before a ship crashes or is shot down            |
| `isRockOnScreen`          | says whether the camera would see a rock from its normal distance, with its lean, so that none appears in view |
| `onCollision`             | shows sparks for a hit rock and an explosion for a lost ship; visual only    |

`engine/titleWorld.ts` has rocks on the globe behind the title and the menus, while the game has no players. The rocks of the last
game stay there. How rocks come in is in [the engine's docs](../../../packages/hexagonoids-engine/docs/rocks.md).

The engine asks for the outline check in the middle of a tick, so the check uses the places and headings that things
have at that moment, not those of the last picture. `frame/crashCheck.ts` is the same for a rock, another ship and a
bullet. It draws both outlines on a flat sheet
that touches the globe under the ship, and looks for an overlap there. Straight edges stay straight on
that sheet, so the answer is right everywhere. A map of latitude and longitude is wrong near the poles
and the 180-degree line.

## Modes

| Path                | Mode          | What advances the game                                                  |
| ------------------- | ------------- | ----------------------------------------------------------------------- |
| `/`                 | `play`        | `PlayModeGameLoop`, from the player's keys, and pilots for the others   |
| `/mode/observe`     | `observe`     | `modes/ObserveController.tsx`, from an agent that is training right now |
| `/mode/spawn-debug` | `spawn-debug` | `modes/SpawnDebugController.tsx`, to look at how rocks appear           |

Any other `/mode/*` path plays the normal game. `ModeGameLoop` mounts one of the three at a time, so
two loops never advance the same game.

`AppModeProvider` owns the mode, and keeps the page's address in step with it. The browser's Back button
changes the mode too. Whatever changes it, `onAppModeChange` calls its listeners in that same event. There
`GameScreenProvider` clears the old game. An effect could not, because Solid lets only an event or a frame
callback change the game.

Observe and spawn debug are tools for developers. In development builds the main menu lists them. A
production build opens them by their address only. Escape in either goes to the main menu.

### Observe mode

Training starts when the mode opens, in browser workers. No saved agent is loaded. The URL can change
the run:

| Parameter    | Values                                                             | Default |
| ------------ | ------------------------------------------------------------------ | ------- |
| `method`     | the algorithm, such as `HyperNEAT`                                 | `NEAT`  |
| `agent`      | `hero`: the best of the newest generation. `best`: the best so far | `hero`  |
| `iterations` | how many generations to train                                      | `500`   |

The fixed settings are in `modes/constants.ts`. An agent plays for ten seconds, or until its game ends,
before a newer one can take over.

## Arena

This is the main game: three rounds on the whole globe, against other ships or [alone](#alone-in-the-arena). `startArena` starts
it. The rules of the arena, its pilots and the numbers that tune it are in
[the engine's docs](../../../packages/hexagonoids-engine/docs/arena.md). The app adds this:

- **Choices.** `menu/ArenaScreen.tsx` has 0 to 10 opponents, and how many rocks there are. The engine takes a number
  of rocks for the whole globe. The three words for it are only here: `ROCKS` in `menu/settings.ts`.
- **Pilots.** `engine/useGameLoop.ts` asks a pilot for the keys of each opponent. The pilots are networks that
  [learn when they lose a ship](#pilots-that-learn), and each new ship gets the newest. Until there is one, the ship
  flies by the engine's fixed rules.
- **Looks.** Opponents fly several kinds of ship, another mix in each game (`ship/lookOf.ts`). No ship has a line in
  front of a pointed stern: that looks like a flame. All ships are in `ship/shipShapes.ts`: the outline that
  counts for hits, the pieces they break into, and where the flame goes.
- **Colours.** Ships, rocks, bullets and the hud share one white material, and the lights colour it. The player's
  ship looks white where the spotlight is strong. The countdown and the menus stay white. No words of the game have a shadow, an edge or
  a box behind them.
- **The board** at the top right has a line for each opponent with its points, always in the same order. It is dimmer while that ship is away. After a round it
  opens into the result, and then it folds up again (`arena/roundFlow.ts` says when). Only while it is open, each line says which world the ship is from.
- **The page and the hud.** The hud is a part of the picture, so `arena/Scoreboard.tsx` and `training/ArenaProgress.tsx` have the same in
  words for screen readers. They also write into `frame.hud` what the state of the game does not say: how far the pilots are, and what
  they have learned.
- **Sound.** Other ships are quiet when they are near, and silent when they are far. See [Sound](#sound).

### After a round

A game in the arena has [three rounds](../../../packages/hexagonoids-engine/docs/arena.md#rounds). No menu opens between them,
and nobody has to press a key. The world goes on, the pilots learn, and what changes is the scoreboard. `arena/roundFlow.ts` is the
plan: a plain function of the engine's state, so a pause stops it too.

| Stage       | How long  | What one sees                                                                              |
| ----------- | --------- | ------------------------------------------------------------------------------------------ |
| `crash`     | 1.5 s     | the ship breaks apart                                                                      |
| `board`     | 8 s       | the scoreboard opens up into the result: the most points first, and what the pilots learned |
| `countdown` | 3 s       | 3, 2, 1, and the new ship, which nothing can hit yet. Not after the third round            |

- **The camera** glides to the pilot with the most points and stays until that one is lost too (`arena/watchPilots.ts`). Then it goes
  to the next best. The new ship comes in near the place under the camera, where no rock comes close during the countdown.
- **In a hurry.** A new press of thrust, fire or Enter, or a tap, ends the board at once, but [not in the first four
  seconds](#screens-and-menus).
- **After the third round** the board has its eight seconds as well, and then [the result of the game](#screens-and-menus) opens. In
  between nothing is different, so the player sees the last round like the others.
- **What the pilots learned** gets its words from `training/progressWords.ts`, like the corner, and only from there. `arena/pilotNews.ts`
  counts it for a round and for the whole game.

### The world of the arena

The row "World" goes through Home and every world that was ever won in the campaign, in the order of their orbits (`openWorlds` in
`GameScreenProvider`). With Home alone it is grey, and the keys go past it.

- **A world stays open for ever.** `campaign/wonWorlds.ts` keeps them apart from the campaign, which can start over. When a world is won for the
  first time, the last board of that game says so.
- **The rules are those of Home,** with envoys of all worlds. The rocks are scaled to the ground. The opponents are not: as many come as the row says, or small worlds would be too easy.
- **The league counts on Home only** (`league/useLeague.ts`). Else the order of the campaign would depend on where the player likes to be.
- **The globe behind the menu is that world,** with its light and its rocks. It changes in one step, without a flight.
- **High scores** have the world of the game. The lists do not show it, and all worlds share them.

### Alone in the arena

With 0 opponents a player has the globe alone, and it [gets fuller while they
live](../../../packages/hexagonoids-engine/docs/rocks.md#alone-with-the-rocks). It is the same game with the same three rounds. Only what
speaks of others is different:

- **The board** is empty in the first round. Then it has the earlier rounds, where the opponents stand in other games. After a round
  it opens, and the new round comes in below them in thicker lines. The line under them has the total and the best game so far
  (`arena/aloneNews.ts`).
- **The camera** has nobody to glide to. After the crash it pulls back, so slowly at first that one does not see it start, until the
  whole globe is in the picture and the rocks drift on (`pullBack` in `frame/zoom.ts`). With the countdown it comes down again to the
  new ship. For people who want less motion it stays where it is.
- **After the third round** a board would say the same as the result. So there is only the globe (the stage `globe`), and when the
  keys work again after four seconds, the result opens over it.
- **The result** has the three rounds and the best game, or what was the best before this one.
- **No pilots.** No worker starts, and the corner has no generations.
- **High scores** are in a list of their own.

## Campaign

The arena, from world to world. `campaign/campaign.ts` has the rules and what is saved, without the page. `GameScreenProvider` starts the games.

- **The order** comes from the league of the arena when a campaign begins, the weakest world first (`orderByLeague`).
- **There is no ramp.** Every world is as hard from the first place on as in the last. What changes from world to world is the world. The player
  chooses the rocks on `campaign/CampaignScreen.tsx`, from Low to Max as in the arena, before any game and also in the middle of a campaign
  (`campaignRocks` in the settings). `pilotsOn` in `campaign.ts` has the number of pilots: 8 to 10, by the size of the world.
- **Who wins a round** is in `campaign/roundPoints.ts`: the player, with more points than all pilots of the world together have made in this round.
  Two of three rounds open the next world. Fewer, and the next three rounds begin at once on the same one.
- **The flight** (`campaign/crossing.ts`) goes up to the map, over to the next world and down with 3, 2, 1. It uses the overseer's map,
  but no key does anything there. The first world begins with it as well. The clock of the moons stands still on the way and never jumps, so
  Brim and Amber have their eclipses here too, whichever round it is.
- **The board** has that sum below the list, with the name of the world. The lines above it have what each pilot has made with
  its four ships, also in earlier rounds. After a round it does not open into a list of all: `frame/versus.ts` draws
  the player next to the world, one line for each round so far.
- **The end** comes after the tenth world, in the screen of any other result. `CampaignWorlds` has all worlds with the points of the player and of
  their pilots. The score is the sum of the ten games that were won, and it has a list of high scores of its own.
- **It counts as soon as the third round is over,** so nobody loses a world by leaving early.
- **The pilots** are always those of the world that the player is on, and learn there as in the arena.

## Overseer

The second game: a world of pilots, and a player whom nobody sees or hits
([how it works](../../../packages/hexagonoids-engine/docs/overseer.md)). It flies with the same keys, camera and pilots as the
arena. This is different:

- **Living worlds.** `overseer/livingWorld.ts` keeps a copy of each one while the player is somewhere else, and goes on from there. They
  last until the page closes. While nobody looks, they stand still. The overseer goes from one to the next on the map, and comes back
  to the last one from the menu. The arena stays on Home. Each world has [its own pilots](#pilots-that-learn), and the workers go
  along with the overseer.
- **Choices** on `menu/OverseerScreen.tsx`: 10, 30 or 60 ships, and rocks from Low to Max. They change the world that is there.
  Its ships leave or come in, and rocks come in or are not replaced. With 60 ships there is more rock for Low and Medium
  (`rocksOfWorld`).
- **No result.** There are no points, lives or high scores. In the pause, "Leave" takes the place of "End game", and leads
  back to the main menu.
- **Pilots** are always those that go on from visit to visit (*Current*). With 30 ships somebody is nearly always away, so they
  learn nearly all the time.

## Screens and menus

The menus are HTML, drawn over the canvas by `menu/GameMenu.tsx`. The rows are real buttons, so the
mouse, touch and screen readers work. The letters come from the game's font, as SVG paths. During play
the menu is not on the page at all.

**One menu.** The main menu is the only one. Nothing is more than one step from it, and no other screen
offers a choice that it already has. During a pause it is the same menu, with Resume and End game in place
of the games. High scores, Settings, the screens of the arena and the overseer, and the result of a game hold only their own
content and lead back to it. If a new screen needs a menu of its own, look for a simpler way first.

**One owner.** `menu/screenState.ts` is a small state machine in plain TypeScript. It knows the phase
(`title`, `playing`, `paused`, `over` when the last ship is lost, or `tool` for a developer tool), the game (`arena` or
`overseer`) and the open sub-screen (`arena`, `overseer`, `high-scores`, `settings` or `initials`). `nextScreen(state, event)` gives the next screen, or the same one if the event
makes no sense there. `GameScreenProvider` holds the state. Its `send(event)` is the only thing that
starts, pauses or ends a game, and it lets go of every key on the way. Another mode always starts from its
own first screen: the title, or the tool.

**Adding a game mode.** The main menu is the list in `menu/menuEntries.ts`. A new mode is one more
entry. It opens a screen of its own with what there is to choose, and Play as the first row.
Add it to `GameType`. For high scores of its own, it also needs a list in `menu/highScores.ts`.
The menu starts on the game that was played last.

**Pause.** While a game is paused, nothing is drawn and nothing calls `engine.tick()`, so `engine.state.now`
stands still. Sparks, explosions and the camera run on that clock, so they stop
and go on with it. Use the game's clock, not `Date.now()`, for a new effect.

The game also pauses by itself when the window loses the focus or the tab is hidden
(`menu/usePauseWhenAway.ts`). It stays paused when the player comes back. Observe and spawn debug do not
pause.

**The end of a game.** A game ends with the last crash, or with End game during a pause. After a crash the
explosion plays out first, and then the board of the last round or the globe. Then `menu/GameResult.tsx` opens, for all games with a
score. It is one column in the middle and nothing else: the score, its place on the list, the rounds
(`arena/GameRounds.tsx`), the initials if the score made the list, Play again and Back. All of the hud goes away. The world goes on
behind it, as dim as in a pause, and stops only while the player is in another window.

**It takes one press to fly again.** Play again is the first row. That goes for a score that makes the list, too: both rows save it with
the letters that are there. Back leads to the screen that started the game, with the score on a line under the title until the
next one. After End game that screen opens at once, unless there are initials to ask for. The score is the points of all
rounds together, also when the game was ended early. Developer tools never count.

**After the last crash** people still press all keys. So for four seconds (`KEY_LOCK_DURATION`) no key, click or tap ends the board,
chooses a row or changes a letter. It is dropped, and a key that is held must be pressed again. The result also does nothing in its
first half second, or the press that ends the board would choose Play again. Only Escape works.
A menu that has just opened ignores that too, for half a second (`QUIET_MS`).

## Input

`menu/useGameKeys.ts` has the only keyboard listeners in the game. For each key it asks `routeKey` in
`menu/routeKey.ts`, a plain function, who gets it:

| Goes to | When                                                                            |
| ------- | ------------------------------------------------------------------------------- |
| ship    | a flight key, while playing                                                     |
| view    | V, while playing and in the developer tools: how far away the camera is         |
| map     | left, right and thrust, while the overseer is on the map of the worlds          |
| menu    | arrows, W A S D, Space and Enter, and letters on the initials screen            |
| back    | Escape: one step back, pause or resume                                          |
| round   | Enter, or a new press of thrust or fire, between two rounds of the arena: go on |
| nobody  | a held key that repeats, or any menu key just after a game                      |
| page    | everything else, shortcuts, and keys for a link or field elsewhere on the page  |

The page also gets every key while the game is scrolled out of view.

`engine/inputBridge.ts` keeps the flight keys in a plain object, not in a Solid signal. The game loop
reads it once per frame, outside Solid's tracking, so a signal would add work and nothing else. A key
that was down when a menu closed does nothing until it is pressed again. So the Space that picks a row
never fires a shot.

## What the browser stores

Five small keys in `localStorage`. The pilots of the arena are in IndexedDB: see [Pilots that learn](#pilots-that-learn).

| Key                      | Holds                                                                         | Size          |
| ------------------------ | ----------------------------------------------------------------------------- | ------------- |
| `hexagonoids:settings`   | sound and music on or off, the choices for the arena and the overseer, and the last game | about 150 bytes |
| `hexagonoids:high-scores` | the last initials used, and the best 10 scores alone, with opponents and of whole campaigns, with their initials, date and world | under 3 KB    |
| `hexagonoids:campaign`   | the order of the worlds, and for each one that is won its points and how many games it took | under 1 KB |
| `hexagonoids:won-worlds` | the worlds that are open in the arena | under 100 bytes |
| `hexagonoids:league`     | the worlds in the order in which they send their next envoy, and for each the points of its last 20 turns in the arena on Home | under 2 KB |

A turn is four ships. Then the points start again. The middle of the 20 turns is what counts (`rowOf` in `league/league.ts`), so that one lucky turn changes
little. Both the league and the pilots go by the ids of the worlds and are plain data, so something else can read them one day.

A list never grows past 10 scores (`HIGH_SCORES_LENGTH` in `menu/highScores.ts`). Damaged data counts
as empty. When the browser blocks storage, the game keeps both in memory until the page closes.

## Sound

`sound/useGameSounds.ts` listens to the game and calls `play`, `hold` and `release` in
`sound/gameAudio.ts`. Nothing else in the game makes a sound. The sounds themselves are in
`sound/Sounds.tsx`, made of parts from `@heygrady/solid-tone`.

- **Loading.** Browsers block sound until the first key press or click. So `LazyAudio` in
  `sound/GameSound.tsx` loads Tone.js and the sounds only then, and not at all while sound and music are off.
- **The thruster** is held as long as the ship's engine burns. A crash, a pause and scrolling the game out
  of view all release it. There are no pictures in a pause or out of view, so an effect does that, not the next one.
- **Other ships** have voices of their own, so ten of them never cut off a sound of the player's. The closer
  they are, the louder, up to 0.4 of the player's own shots (`sound/loudness.ts`). From 28° away nothing is
  heard. All their engines share one quiet sound. A ship that the player shoots down is as loud as the
  player's own. After a round one hears what is near the camera.
- **When audio fails,** the page says so in the console and the game goes on in silence. That covers a
  browser without Web Audio, sounds that do not download and a sound that breaks while it plays.

### Music

`music/GameMusic.tsx` plays one piece of music behind the menus and all games. It loads with the sounds, and is there until the page
closes. So no round and no game starts it again. The settings have a switch for it and one for the sounds, and each works alone.

- **A way of its own.** The sounds go through a limiter on their way to the speakers, which would push them down as soon as music
  went through it too. So the music goes to the speakers by itself, and no sound changes by one bit.
- **Room for the sounds.** `music/MusicRoomNode.ts` listens to how loud the sounds are, and takes up to 5 dB off the music. That happens
  on the audio thread, so it is never late.
- **In a pause** the music goes on, quieter and without its highs. In a hidden tab it stops, and goes on where it was.
- **Moods.** `music/moods.ts` looks at the game once a second. The more rocks and ships are near the camera, the more energy the
  music has. The menus are calm, and each world has a brightness and a space of its own. It takes about 6 s to get busier and 14 s
  to calm down, so nothing jumps.
- **When it fails,** the console says so, and the sounds go on.

## Cells

The hexagons that light up under ships, rocks and bullets are decoration. `frame/cells.ts` finds the H3
cell under each one, lights it, and fades it over two seconds
(`CELL_VISITED_DURATION`). H3 has only steps of about 2.6 in size, so each world takes the step that is nearest to the hexagons of
Home on the screen (`resolutionOf`): 0.62 to 1.42 times as wide. All cells are copies of one triangle, five or six for each cell, so they are drawn in one
go. They reset when the game's clock goes back to zero.

## Text

The score and the screens use the font
[Asteroids Display](https://fontstruct.com/fontstructions/show/1534627/asteroids-display), converted
to `hud/AsteroidsFont.json` with [facetype.js](http://gero3.github.io/facetype.js/).
`frame/lines.ts` turns it into triangles for the hud.
`hud/textPath.ts` turns it into SVG paths for the menus and for observe mode's words, which `VectorText` puts
on the page. The font has no parentheses, slash or
ampersand.

## Telemetry

What happens in a game is recorded in `astro dev`, and in a build that was made for a play test. A normal build has nothing of it, and
`test/render/browser/normalBuild.browser.ts` looks for it there. `yarn telemetry` reads it.

- `telemetry/watchGame.ts` watches ships, rounds, the screen and the pictures. It only reads the engine's state. `GameTelemetry.tsx`
  connects it to the page.
- `telemetry/watchPopulation.ts` runs in the population worker, and `telemetry/recordLesson.ts` on the page.
- All of them call `record`, and nothing else. Where that goes is not their business.

To record something new, first find the question that it answers, then add it to
[the events](../../../packages/hexagonoids-telemetry/docs/events.md).

## Training in the browser

The arena, the overseer's world, observe mode and tic-tac-toe train in web workers. Nothing is trained before, and only tic-tac-toe saves
anything. Each page has a file `train.worker.ts` that says which methods and which game its workers know:

- `src/components/hexagonoids/training/`, for the arena, the overseer's world and observe mode
- `src/components/tictactoe/`, started in `stores/game/actions/training.ts`

Vite makes a bundle of its own for each worker file. It finds them by the text
`new Worker(new URL('./train.worker.ts', import.meta.url), { type: 'module' })`, so write that in one piece.
Nothing about workers or their packages belongs in `astro.config.js`. The `yarn test:browser` command
checks that all three train, in the dev server from a cold start and in the production build, that the arena leaves no
worker behind and goes on after a reload, and that no code of the page ends up in a worker.

### Pilots that learn

The page only plays. `startPopulations()` in `training/startPopulations.ts` starts one more worker, `population.worker.ts`.
It holds the populations, and starts the workers that do the work for all of them: `WORKERS` in that file says how many. A
population is loaded when it learns for the first time, and evolves when the page asks for it. Observe mode has one for each method,
always a new one.

- **A population for each world.** All worlds but Home have one. `worlds/colonies.ts` is the table: what each is good at (hunter, miner or
  generalist) and which ship it flies. There are seven ships for ten worlds, so three are there twice.
- **They come from Home.** Before there were worlds, a browser had three populations, one for each goal. A world without a population of its
  own begins with a copy of the one with its goal, or from nothing if there is none. The three stay as they were, and nothing writes to them
  except the overseer on Home, where they still live (`sourceOf` in `training/savedPopulations.ts`).
- **In the arena, each opponent is the envoy of a world,** whichever world the arena is on. With fewer than ten, those go that have waited
  longest. `sendEnvoys` in `league/league.ts` keeps the line, and `from` of a player says where it is from.
- **In the campaign, and with the overseer on another world,** all pilots are of that world. Eight copies of one network would all do the same, so eight different ones
  fly: the best of the last generation, and then the newest champions (`training/crew.ts` is the one place that chooses).
- **They learn on their own world,** with its radius and its amount of rock, also when they lose a ship somewhere else.
- **Who learns at a moment** is decided in one place, `populationOf` in `training/populations.ts`: the population of the ship that
  was lost. A ship gets the newest pilot of its population each time it comes back.
- **When.** A population evolves only while one of its ships is away: from a crash until the ship is due back, 4 seconds later, and
  at the start of a game until its last ship comes in. `training/learnOnDeath.ts` decides that. It knows nothing of the page,
  and any game that has pilots can use it: give it who belongs to which population, and call `look` after each step.
  - Populations that learn at the same moment share the workers, so each is slower.
  - A generation begins only if it should be done before the ship is back, going by how long the last one took.
  - **Every lost ship is worth a generation.** A computer that needs longer for one owes the rest, ten at most for a population, and goes
    on after the ships are back until it has caught up. They fly with the newest pilot that there is by then.
  - **In a pause nobody learns**, because the game stands still. What a population was doing is dropped, and it goes on with the
    time that was left. It owes nothing any more. In the menus nobody learns either.
  - **Between rounds they go on,** and next to the result of the game, because their world does.
- **They go on from the last visit.** The workers start when the screen of a game opens, and end when the player leaves
  (`training/arenaPilots.ts`). Until a population has a pilot, the rule-based one flies for it.
- **Trials.** What a champion scored in training is mostly luck. Each time that a population learns, the first champion of that time has a
  trial: 32 flights in four new worlds, while the workers evolve the next ones (`training/trial.ts`). It takes the population worker about
  40 ms.
- **Saved.** `population.worker.ts` saves a population each time that it stops to evolve, together with its newest pilot
  and the averages of the last trials, which the page reads by themselves. `training/savedPopulations.ts` keeps all of it in IndexedDB.
  A population is 200 to 250 kB with the browser's own gzip, and there are 13 at most. A browser without storage trains all
  the same, until the player leaves the arena. What this neat-js cannot read is ignored. **Raise `VERSION` in that file**
  when a pilot sees, presses or scores something else, so that nobody goes on with pilots that learned another game.
- **Nothing is ever removed.** "Reset population" in the settings lets all pilots start from nothing, of Home too, and the league as well, on a
  second press. The old ones get other names, with the time in them: `kept-2026-12-26T09:30:00.000Z-pale-3` was `pale-3`. With the old names
  they fly again, but no menu does that. A population that this neat-js refuses is put aside in the same way. A reset keeps about 3 MB. An
  earlier build saved heroes too, and nothing reads those any more.
- **Progress.** `ArenaProgress` shows how many generations the pilots took and how good they are. It counts only the populations
  that somebody flies for. Generations from before a world had its own population count once, not once for each copy. **"AI average"** is what a pilot makes on the scoreboard in a full
  turn of four ships, before its points go back to 0 (`training/fleet.ts`).
  - It comes from the trials, in worlds that did not choose the pilot: for each population the average of the last ten, and then the
    average of the populations.
  - **In the first minute** there are fewer than ten trials. The number appears when each population has had its first one, a few
    seconds into a new game, and until there are ten it is the average of those that there are. So it jumps more at first, and always
    says how good the pilots were a moment ago.
  - The words are in `training/progressWords.ts`.
- **Memory.** A worker that trains holds about 150 MB, nearly all of it room that the browser keeps for new objects. A page cannot
  make that smaller. When the training stops, the browser takes most of it back: in a hidden Chromium a page with six waiting
  workers fell from about 600 to 110 MB within 20 seconds. They end with the arena.

**What it costs.** A bundle shares nothing with the page, so what both use is downloaded twice
([vitejs/vite#16719](https://github.com/vitejs/vite/issues/16719)): at most the
34 kB (gzip) of tic-tac-toe's worker.

**Saved opponents.** Tic-tac-toe keeps its training in IndexedDB, one record for each pair of algorithm and
activation, five at most. `Training` checks a record when it loads it. A damaged one, or one from an
earlier version, is ignored, and the training starts fresh.

**Slow methods.** The page offers all five methods, and a generation of DES-HyperNEAT can take a minute. So the game
never needs the training to play on. The first opponent is untrained and there at once, "Keep Playing" plays the next
match against the same opponent, and a change of the settings stops the workers without waiting for them. Only the
opponent itself, and the exam that rates it, are made on the page's own thread, once after each training.
