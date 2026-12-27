---
title: More lights on the other worlds, and eclipses
status: open
track: game
created: 2026-12-26
updated: 2026-12-26
---

A step to [a solar system](../../projects/05-solar-system/README.md). Home has two pole lights and a lamp over the ship. The other worlds had the
same with other colours. Now most of them have a light of their own kind: one colour, three, bands, a night, shadows of rings and moons.
[Which world has what](../../projects/05-solar-system/README.md#choices), and
[how it works](../../../apps/hexagonoids/docs/structure.md#from-the-engine-to-the-screen).

## Done when

- [x] All colour comes from light. The ground is grey, and ships and rocks are white.
- [x] Home is the same to the last bit.
- [x] Ships, rocks, shots and numbers are easy to see in any light, also in an eclipse and at night on Ultima.
- [x] Eclipses follow from the table of the bodies and the time. One sees the planet move before the sun when it gets dark.
- [x] Nothing jumps when a round, a game or a world begins.
- [x] It costs nothing that one could measure ([numbers](../../projects/05-solar-system/README.md#what-the-sky-costs)).
- [x] No body is missing in the first picture that shows it.
- [ ] The owner has said how often and how long it should be dark.

## Log

- 2026-12-26: built. At first a body of the sky or the map was missing in the first picture after the shapes were made, because Lite only puts new
  shapes into the scene with the next one. The renderer now has them put there at once.
- 2026-12-26: looked at together with the campaign. The clock never jumps between rounds and worlds, and it gets dark on Brim in the middle of a
  round as it should. Three things about the moving moons on the map were wrong. The camera jumped a little on arrival, because it was
  behind a moon that moves: now it goes along. Brim could be half behind Magnus, and its name on Magnus: now the orbits of both moons rise behind
  the planet, and there the name is beside the moon, away from the planet. Above the moon it was on the rings of Halo.
