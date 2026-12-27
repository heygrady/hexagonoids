---
'@heygrady/hexagonoids-app': minor
'@heygrady/hexagonoids-engine': minor
'@heygrady/hexagonoids-telemetry': minor
---

A new game: the campaign. It goes through ten worlds, the weakest pilots first, and each is full of
them. The player chooses how much rock there is. A round is won with
more points than all pilots of the world together, and two of three rounds open the next world. The camera flies there over the map. The
browser remembers how far you are. At the end stand all ten worlds with the points of both sides, and there is a list of high
scores for whole campaigns.

For code that uses the engine: `startWithCountdown` lets the first round begin with 3, 2, 1, and `startNextGame` plays three more rounds in the
same world.

A new round no longer takes the points and the lost ships of the opponents. Both start again when one loses its fourth ship. `roundPoints` of a
player, and `made` in `state.rounds`, are what it has made in one round.
