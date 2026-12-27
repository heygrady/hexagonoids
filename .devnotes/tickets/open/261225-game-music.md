---
title: Music for the game
status: open
track: game
created: 2026-12-25
updated: 2026-12-26
---

A song that never ends, made while one plays. The studio packages compose it from a few text files and play it with synthesizers. The game
only says when it plays, and how. [How it works](../../../apps/hexagonoids/docs/structure.md#music).

## Done when

- [x] It begins with the first key or click, and goes on through menus, rounds and games. Nothing starts it again.
- [x] In a pause it is quieter and duller. In a hidden tab it stops, and goes on later.
- [x] A switch "Music" in the settings, next to "Sound". Each works without the other.
- [x] No sound of the game changes by one bit. The music goes down a little for them instead.
- [ ] The real song plays, and not the two notes of the stand-in in `music/Song.tsx`. **Do not merge before that.**
- [ ] The studio packages are published, and `package.json` asks for them by version.
- [ ] It is measured with music on and off, at 120 pictures a second and with six training workers: late pictures, processor time,
      download.
- [ ] A late note is left out, and not played late.
- [x] Moods: it gets busier with rocks and ships near the player, over many seconds. The menus are calm. Each world has a brightness and a
      space of its own. Nothing ever jumps.
- [ ] The owner has heard it.

## Next

1. **The real song.** `music/Song.tsx` is the only file to change. It gets `playing`, and has to render `<Soundtrack>` from
   `@heygrady/tone-session/soundtrack`, with `rig`, `sheet`, `library`, `seed`, `playing`, `volume` in dB and, later, `moods`. Its rig comes
   from `@heygrady/tone-session/rigs`, and library and sheets from `@heygrady/tone-song/outrun`. It plays into the node around it. It
   has a clock of its own that plans 0.3 s ahead, so the game's `lookAhead` of 0.01 s stays. Take a new seed for each visit.
2. **Packages.** `solid-tone` and `tone-core` must be there only once, for the sounds and for the music. Until they are published, pack
   them all (`yarn pack`), keep the files out of git, and name them with `file:` in the app and in `resolutions` of the root. Then
   `test/music/MusicRoom.test.tsx` and `test/sound/` say if a sound has changed.
3. **Speed.** Play the arena with a recording build. `framesDrawn` in the telemetry has the late pictures of each 10 s.
4. **Moods.** `music/moods.ts` has them, and `Song` gets them. Listen if they are right: the numbers are first guesses.

## Log

- 2026-12-25: filed and parked by the owner. It waited for an app to write music with.
- 2026-12-26: taken up. The game's side works with a stand-in: loading, both switches, pause, hidden tab, and room for the sounds.
- 2026-12-26: moods. The telemetry says for each ten seconds if music played, so a session with both compares itself.
