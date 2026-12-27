# A solar system

The game moves into a solar system of its own: planets and moons of different sizes, each in its own light. Later each has its own
pilots, and a person travels from one to the next.

1. **The radius and the light belong to the world.** How it works is in [the engine's
   docs](../../../packages/hexagonoids-engine/docs/worlds.md) and in [the app's](../../../apps/hexagonoids/docs/structure.md#from-the-engine-to-the-screen).
   The work is in [its ticket](../../tickets/open/261226-game-worlds.md).
2. **A map of the worlds,** on which the overseer flies from one to the next. How it works is in the app's docs too, and the work is in
   [its ticket](../../tickets/open/261226-game-solar-map.md).
3. **A population for each world.** How it works is in [the app's docs](../../../apps/hexagonoids/docs/structure.md#pilots-that-learn),
   and the work is in [its ticket](../../tickets/open/261226-game-world-populations.md).
4. **The other worlds in the sky** of each one. The work is in [its ticket](../../tickets/open/261226-game-sky.md).
5. **The campaign,** from world to world. The work is in [its ticket](../../tickets/open/261226-game-campaign.md).

**To try the map:** start the overseer and press V three times. Left and right go from world to world, thrust goes down, and V goes back.

**To try a world in the arena:** `?world=pale` in the address. The names are ultima, pale, brim, cinder, amber, rust, haze, home, deep, halo and
magnus. No menu says so. There are no high scores away from Home. All opponents are pilots of that world.

## What was measured

`lives.mjs` plays the arena without a page. A rule-based pilot sits in the player's seat, in front of the game's own camera. The
others are rule-based too, or six networks that had learned on Home in the arena. Medium rocks, 6 games of 20 minutes for each row.

**As many ships for each piece of ground as on Home with 8:**

| Pilots     | World   | Ships | Rocks on the globe | Rocks on screen | A ship on screen | A life of the player, of others |
| ---------- | ------- | ----- | ------------------ | --------------- | ---------------- | ------------------------------- |
| Rule-based | Ultima  | 2     | 11                 | 2.1             | 60%              | 19 s, 14 s                      |
| Rule-based | Pale    | 2     | 16                 | 2.5             | 61%              | 19 s, 16 s                      |
| Rule-based | Home    | 8     | 64                 | 2.2             | 76%              | 21 s, 24 s                      |
| Rule-based | Magnus  | 26    | 210                | 1.4             | 81%              | 22 s, 24 s                      |
| Networks   | Ultima  | 2     | 12                 | 2.3             | 39%              | 26 s, 17 s                      |
| Networks   | Pale    | 2     | 18                 | 2.7             | 38%              | 36 s, 21 s                      |
| Networks   | Home    | 8     | 73                 | 2.5             | 49%              | 22 s, 23 s                      |
| Networks   | Magnus  | 26    | 242                | 1.9             | 58%              | 20 s, 20 s                      |

- **The worlds are about as full of rocks as Home,** 1.4 to 2.7 on the screen in place of 2.2 to 2.5.
- **Networks from Home can fly on the others.** Their lives last 17 to 21 s there, and 23 s on Home.
- **Ships do not have to go with the surface.** They come in around the player. With 8 to 10 on Magnus one is on the screen 37 to 43% of
  the time, and with 26 it is 58%. On Pale 3 give 46% and 8 give 68%. Home has 49% with 8. So the number goes with the radius:
  4 on Pale and 10 on Magnus, where Home has 8. The board has no more than 10 lines.

**Alone,** without opponents, every world gets fuller as fast for its size ([the numbers](../../../packages/hexagonoids-engine/docs/rocks.md#alone-with-the-rocks)).

**The computer.** A step of the engine with its pilots takes 0.003 ms on Pale with 2 ships, 0.009 ms on Home with 8 and 0.02 ms on Magnus
with 10. A whole picture in the page takes 0.3 to 0.8 ms of the processor, and 99% take less than 3.1 ms. That is with rule-based pilots
at 1280 by 720, and the work of the graphics card is not in it.

On Home nothing changed: whole games of every mode, what pilots see and one training are the same to the last bit
([`same.mjs`](../03-hexagonoids-training/same.mjs)).

## What the map costs

`fly.mjs` flies the map in Chromium, one picture after the other. At 1728 by 1080 with two pixels for each, on a busy machine:

| Where                      | The page, median | 99%    | With the graphics card, median | 99%    |
| -------------------------- | ---------------- | ------ | ------------------------------ | ------ |
| The whole globe, 30 ships  | 0.6 ms           | 1.3 ms | 2.6 ms                         | 4.7 ms |
| The flight to the map      | 0.7 ms           | 1.5 ms | 2.1 ms                         | 4.6 ms |
| From world to world        | 0.5 ms           | 0.9 ms | 2.0 ms                         | 4.9 ms |
| Down to a new world        | 0.3 ms           | 0.6 ms | 1.6 ms                         | 3.3 ms |

A screen with 120 pictures a second leaves 8.3 ms for each. The longest single picture took 7.6 ms. The rings of Halo are 5 of the 16 circles that are
drawn in one go, so they cost nothing that one could measure.

## What the populations showed

Points in a turn of four ships, for two populations of about 310 generations that had learned on Home.

| Question                                          | Hunters              | Generalists          |
| ------------------------------------------------- | -------------------- | -------------------- |
| On Home                                           | 3,020 ± 115          | 3,059                |
| A copy on Ultima, at once                         | 3,247                | 2,615                |
| A copy on Magnus, at once                         | 3,154                | 2,949                |
| After 120 generations on Ultima (generalists 80)  | 2,872, on Home 2,678 | 2,799, on Home 2,738 |
| After 120 generations on Magnus (generalists 80)  | 2,695, on Home 2,797 | 3,030, on Home 3,124 |
| Eight pilots: the best of the last generation     | 2,892 ± 147          | 2,636 ± 134          |
| Eight pilots: the last eight champions            | 2,951 ± 161          | 2,666 ± 141          |

- **A copy flies well on any world at once,** and those from a small world can fly on Home. 120 generations on another world changed less
  than two trainings of the same length differ.
- **Which eight pilots fly makes no difference.** Any two of them press other keys in at least 17 to 24% of all moments.
- **The computer.** One world of training takes 95 ms on Home, 43 on Ultima, 52 on Pale and 206 on Magnus.
- **Each population learns about 2.7 times slower than before,** with 8 opponents: they share the lost ships that three had before.
- **A browser** with eight new populations held 54 MB on the page, and saved 220 to 250 kB for each.

## What the sky costs

The same way, on Halo and Magnus with the whole globe in view and as many rocks as the overseer has there. Three runs each, with the sky and
without it, on a very busy machine:

| Where  | The page, median | With the sky  | With the graphics card, median | With the sky  |
| ------ | ---------------- | ------------- | ------------------------------ | ------------- |
| Magnus | 0.8 to 0.9 ms    | 0.9 to 1.2 ms | 3.3 to 4.1 ms                  | 3.8 to 4.9 ms |
| Halo   | 0.6 to 0.9 ms    | 0.7 to 1.0 ms | 1.6 to 4.5 ms                  | 2.0 to 5.9 ms |

So it takes about 0.1 ms of the processor and 0.4 to 1.4 ms with the graphics card, out of 8.3. The slowest pictures say little,
because other work ran on the machine: 1 in 100 took more than 5 to 20 ms with the sky, and more than 7 to 12 ms without it.

## Choices

- **Hexagons.** H3 has steps of seven in area, so 2.6 in width. Each world takes the nearest one. Seen on the screen, a hexagon is 1.16 to 1.42
  times as wide as on Home on Ultima, Pale and Brim, 0.62 to 1.4 times from Cinder to Deep, and 0.66 to 0.69 times on Halo
  and Magnus. A geodesic grid of our own could have any size. Nothing but the picture depends on it.
- **A shot cannot come round.** It flies 74° at most, on Ultima, and never hits its own ship anyway.
- **The map is not to scale.** The sizes of the worlds are those of the game. The sun is only a little larger than Deep, and Ultima
  only 9 times as far from it as Cinder. In a true picture one would see nothing but dots.
- **The worlds hang on one side of the sun,** so that the next one to the left and to the right is always on the screen, at least a part of it.
- **The map is lit from the side of the sun,** and 2.4 times as bright as in the game. From above the camera, as in the game, the worlds
  look flat, and as bright as in the game they look dull next to the sun.
- **A world is two lights.** The lamps are those of Home, in the same places, with the same balance between them. Ground, ships and rocks are grey
  and white everywhere. The two colours of a world are strong, 56 to 140 degrees apart and never opposite, so that a third clear one
  appears where they meet, as violet does on Home. They are in `worlds/worldLights.ts`. Pale and Ultima are icy, so they are paler.
- **In the sky the bodies are half see-through,** and look 0.6 times as large as from their distance on the map. Larger or less see-through ones
  looked like walls, and one could not see where a dark globe ends in front of a dark giant. Their lamp is nearer to the camera than on the
  map, or most of them would show their night side.
- **No stars.** A small one looks like a shot. Something is in the sky from about half of all places with the whole globe in view.
- **One tweak: how strong all lamps are.** It is 1 on most. Halo and Deep have 1.15 and Magnus 1.2, because with the whole globe in view the
  lamp is further from the ground of a giant. Rust has 1.15, because blue and red are dark to the eye. Pale and Ultima have 0.95.

## Scripts

- `node apps/hexagonoids/scripts/looks.mjs <folder>` takes pictures of a game on each world, over the north, the middle and the south, near and
  zoomed out, and puts them on one sheet. It needs no build, takes a minute, and can try other lights from a file.
- `node fly.mjs <built site> <folder>` flies the map as the overseer and takes a picture after each key, or all the way with `--every`.
- `node lives.mjs [networks]` is the measurement above. Its options are at the top of the file.

## Not done

- The choice between two tables for the pilots of the campaign. It waits for recorded games of people.
