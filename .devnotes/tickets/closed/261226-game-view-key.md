---
title: A key that shows more of the globe
status: closed
track: game
created: 2026-12-26
updated: 2026-12-26
---

The screen shows 3% of the globe. To see what the pilots of the arena do, one has to see more. V steps through three
distances, because many games use that key for the view:

| Step    | Distance from the middle of the globe | What is in the picture                         |
| ------- | ------------------------------------- | ---------------------------------------------- |
| normal  | 7.4                                   | 12° up and down from the middle                |
| further | 9.5                                   | 25° up and down                                |
| globe   | 13.3, more in a tall window           | all of the globe up to the horizon, 68° away   |

How it works is in [how the game is put together](../../../apps/hexagonoids/docs/structure.md#from-the-engine-to-the-screen).

## Choices

- **The rules always go by the normal view.** The engine asks what is on screen before a rock or an opponent comes in.
  With the whole globe in view, nothing could. So from further away one sees them appear.
- **It works in flight and in the tools**, not in a menu or a pause. There V is a letter, or nothing.
- **It stays as it is** when a game ends, so the next one starts with the same view.
- **No screen speaks of it.**
- **Lit cells float a little at the horizon.** They lie on the ground that ships fly over, and the ball under them is 4%
  smaller. It has always been so. One could only see it in a very wide window.

## Done when

- [x] V steps through the three distances, with a smooth move between them.
- [x] A test plays the same game from each, with the same keys and seed, and nothing in it differs.
- [x] What is drawn, the lit cells, the light, the score and the lives are right at each distance.
- [x] The normal picture is as it was, to the last pixel.

## Log

- 2026-12-26: filed and built. Done.
