# Board

Open work, one row for each ticket. The details are in the ticket. The tracks are in [`tracks/`](tracks/).

**Now:** sound effects, on the `feat/sound-effects` branch.

**Running:** nothing.

**Waiting on the owner:** what a complete game needs, and where the training gym fits
([261225-game-complete-game](tickets/open/261225-game-complete-game.md)); three physics changes to play
and judge ([261225-game-physics-feel](tickets/open/261225-game-physics-feel.md)).

## game

| Ticket                                                                 | Summary                                                 |
| ---------------------------------------------------------------------- | ------------------------------------------------------- |
| [261225-game-sound-effects](tickets/open/261225-game-sound-effects.md) | Sounds for flying, shooting, rocks breaking and crashes |
| [261225-game-complete-game](tickets/open/261225-game-complete-game.md) | Decide what a complete game needs                       |
| [261225-game-physics-feel](tickets/open/261225-game-physics-feel.md)   | Three physics changes that a player can see or feel     |
([261225-game-complete-game](tickets/open/261225-game-complete-game.md)). Three choices for
[the move to Babylon Lite](projects/01-babylon-lite/README.md#open-decisions).

## game

| Ticket                                                                     | Summary                                                   |
| -------------------------------------------------------------------------- | --------------------------------------------------------- |
| [261225-game-sound-effects](tickets/open/261225-game-sound-effects.md)     | Sounds for flying, shooting, rocks breaking and crashes   |
| [261225-game-complete-game](tickets/open/261225-game-complete-game.md)     | Decide what a complete game needs                         |
| [261225-game-engine-maths](tickets/open/261225-game-engine-maths.md)       | Lite, phase 2: the engine's own maths, without Babylon.js |
| [261225-game-lite-renderer](tickets/open/261225-game-lite-renderer.md)     | Lite, phase 3: the renderer. Built; its CI job has to run |
| [261225-game-observe-text](tickets/open/261225-game-observe-text.md)       | Lite, phase 4b: observe mode's words on the page          |
| [261225-game-plain-frame](tickets/open/261225-game-plain-frame.md)         | Lite, phase 5: each frame as plain data, not used yet     |
| [261225-game-lite-switch](tickets/open/261225-game-lite-switch.md)         | Lite, phase 6: draw the game with Babylon Lite            |
| [261225-game-no-engine-store](tickets/open/261225-game-no-engine-store.md) | Lite, phase 7: take the game out of the Solid store       |

## agents

| Ticket                                                                                   | Summary                                                       |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| [261225-agents-observe-beats-random](tickets/open/261225-agents-observe-beats-random.md) | Agents in observe mode play no better than random             |
| [261225-agents-far-rocks-hidden](tickets/open/261225-agents-far-rocks-hidden.md)         | Agents do not see rocks beyond the range of a bullet          |
| [261225-agents-neat-js-release](tickets/open/261225-agents-neat-js-release.md)           | Move to the coming neat-js release                            |
| [261225-agents-training-benchmarks](tickets/open/261225-agents-training-benchmarks.md)   | Three training benchmarks fail                                |
| [261225-agents-training-tools-drift](tickets/open/261225-agents-training-tools-drift.md) | Help text, scripts and comments that no longer match the code |
| [261225-agents-tournament-ids](tickets/open/261225-agents-tournament-ids.md)             | Tournament ids can clash with more than 64 species            |

## repo

| Ticket                                                                           | Summary                                          |
| -------------------------------------------------------------------------------- | ------------------------------------------------ |
| [261225-repo-favicon](tickets/open/261225-repo-favicon.md)                       | `/favicon.ico` is missing                        |
| [261225-repo-old-mode-redirects](tickets/open/261225-repo-old-mode-redirects.md) | Remove two redirects that nobody needs           |
| [261225-repo-unused-files](tickets/open/261225-repo-unused-files.md)             | Lite, phase 4a: app files that nothing imports   |
| [261225-repo-oversized-files](tickets/open/261225-repo-oversized-files.md)       | Split the longest files                          |
| [261225-repo-babylon-cleanup](tickets/open/261225-repo-babylon-cleanup.md)       | Lite, phase 8: remove the last of Babylon.js     |

## Parked

| Ticket                                                                           | Comes back when                           |
| -------------------------------------------------------------------------------- | ----------------------------------------- |
| [261225-game-music](tickets/parked/261225-game-music.md)                         | loop editing works in the music app       |
| [261225-agents-companion-pilot](tickets/parked/261225-agents-companion-pilot.md) | there is a better measure of natural play |
