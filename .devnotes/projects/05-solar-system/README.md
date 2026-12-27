# A solar system

The game moves into a real solar system: planets and moons of different sizes, each in its own light. Later each has its own
pilots, and a person travels from one to the next.

This is the first step: **the radius and the light belong to the world.** How it works is in [the engine's
docs](../../../packages/hexagonoids-engine/docs/worlds.md) and in [the app's](../../../apps/hexagonoids/docs/structure.md#from-the-engine-to-the-screen).
The work is in [the ticket](../../tickets/open/261226-game-worlds.md).

**To try it:** `?world=moon` in the address. The names are pluto, moon, io, mercury, titan, mars, venus, earth, neptune, saturn and
jupiter. No menu says so. There are no high scores away from Earth. The pilots of the arena are those that one has.

## What was measured

`lives.mjs` plays the arena without a page. A rule-based pilot sits in the player's seat, in front of the game's own camera. The
others are rule-based too, or six networks that had learned on Earth in the arena. Medium rocks, 6 games of 20 minutes for each row.

**As many ships for each piece of ground as on Earth with 8:**

| Pilots     | World   | Ships | Rocks on the globe | Rocks on screen | A ship on screen | A life of the player, of others |
| ---------- | ------- | ----- | ------------------ | --------------- | ---------------- | ------------------------------- |
| Rule-based | Pluto   | 2     | 11                 | 2.1             | 60%              | 19 s, 14 s                      |
| Rule-based | Moon    | 2     | 16                 | 2.5             | 61%              | 19 s, 16 s                      |
| Rule-based | Earth   | 8     | 64                 | 2.2             | 76%              | 21 s, 24 s                      |
| Rule-based | Jupiter | 26    | 210                | 1.4             | 81%              | 22 s, 24 s                      |
| Networks   | Pluto   | 2     | 12                 | 2.3             | 39%              | 26 s, 17 s                      |
| Networks   | Moon    | 2     | 18                 | 2.7             | 38%              | 36 s, 21 s                      |
| Networks   | Earth   | 8     | 73                 | 2.5             | 49%              | 22 s, 23 s                      |
| Networks   | Jupiter | 26    | 242                | 1.9             | 58%              | 20 s, 20 s                      |

- **The worlds are about as full of rocks as Earth,** 1.4 to 2.7 on the screen in place of 2.2 to 2.5.
- **Networks from Earth can fly on the others.** Their lives last 17 to 21 s there, and 23 s on Earth.
- **Ships do not have to go with the surface.** They come in around the player. With 8 to 10 on Jupiter one is on the screen 37 to 43% of
  the time, and with 26 it is 58%. On the Moon 3 give 46% and 8 give 68%. Earth has 49% with 8. So the number goes with the radius:
  4 on the Moon and 10 on Jupiter, where Earth has 8. The board has no more than 10 lines.

**The computer.** A step of the engine with its pilots takes 0.003 ms on the Moon with 2 ships, 0.009 ms on Earth with 8 and 0.02 ms on Jupiter
with 10. A whole picture in the page takes 0.3 to 0.8 ms of the processor, and 99% take less than 3.1 ms. That is with rule-based pilots
at 1280 by 720, and the work of the graphics card is not in it.

On Earth nothing changed: whole games of every mode, what pilots see and one training are the same to the last bit
([`same.mjs`](../03-hexagonoids-training/same.mjs)).

## Choices

- **Hexagons.** H3 has steps of seven in area, so 2.6 in width. Each world takes the nearest one. Seen on the screen, a hexagon is 1.16 to 1.42
  times as wide as on Earth on Pluto, the Moon and Io, 0.62 to 1.4 times from Mercury to Neptune, and 0.66 to 0.69 times on Saturn
  and Jupiter. A geodesic grid of our own could have any size. Nothing but the picture depends on it.
- **A shot cannot come round.** It flies 74° at most, on Pluto, and never hits its own ship anyway.
- **The colours** are in `worlds/worldLights.ts`, one pair for each world and how bright it is.

## Scripts

- `node shots.mjs <built site> <folder>` takes pictures of each world from the three distances and puts them on sheets. It stubs
  the web workers, so rule-based pilots fly, one core is busy and every run is the same.
- `node lives.mjs [networks]` is the measurement above. Its options are at the top of the file.

## Not done

- The rings of Saturn. The real ones reach from 1.2 to 2.3 times its radius, so the camera would have to see further than it does.
- Play. Its rocks still come in by the angles of Earth, so on a small world they start too near: a rule-based pilot lost 29 ships in
  3 minutes on Pluto, and one on Earth. An arena without opponents is to take its place.
- A population for each world, the map and the campaign.
