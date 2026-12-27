---
title: Play sessions on this computer leave a record
status: closed
track: repo
created: 2026-12-26
updated: 2026-12-26
---

Whoever plays the game to try it out sees things that nobody can look up later: whether the pilots got better, what they died of,
whether anybody was near, and whether it ran smoothly. Measuring that by itself takes long runs. Now each session leaves a record.

- [@heygrady/telemetry](../../../packages/telemetry/README.md) is for any project: a contract to record events, a sender for pages, and a receiver
  for Node.
- [@heygrady/astro-telemetry](../../../packages/astro-telemetry/README.md) connects both to an Astro site with one line.
- [@heygrady/hexagonoids-telemetry](../../../packages/hexagonoids-telemetry/README.md) has the events of the game and the report.

## Decisions

- **OpenTelemetry logs,** with the official SDK, so that other tools can read the files, and a service could take the events later. A trial in a browser
  came first: 44 kB of code, 2.5 ms to start and 2 µs for an event.
- **Only on this computer.** Nothing is sent anywhere else, and a normal build has none of it.
- **Workers give their events to the page.** A second SDK in a worker costs as much again, and has no moment to send when the page closes.
- **Full parts of a session are compressed while it runs.** OTLP is long: a death takes about 1 kB. Compressed, an hour is about 100 kB.
- **Not now:** a package for Solid, a Vite plugin, metrics and traces, and anything for one vendor.

## Done when

- [x] `astro dev` and a finished build record generations, lessons, deaths, rounds, rocks and frames.
- [x] A champion that was kept runs as a network again.
- [x] `yarn telemetry` answers the questions on one page.
- [x] It is measured what it costs and how large it gets.
- [x] A real session has been read, and the questions that it left open are known.

## Log

- 2026-12-26: filed, and built.
- 2026-12-26: read the first real session. It counted far too much as seen, because it asked the rule that keeps new rocks out of view. Now it goes by
  the window and the camera, and counts what is within 16° of the ship besides, as the simulations do.
- 2026-12-26: a trial of a pilot is an event of its own. Before, each generation repeated the last one, and the report took means of the same trial.
- 2026-12-26: closed. Done.
- 2026-12-26: a browser that a program drives, or that has no window, records nothing any more. Pictures for a change to the game had
  put 13 sessions among the real ones. `LOCAL_TELEMETRY=all` records those browsers too.
