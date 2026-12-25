# Devnotes

How work on this repo is tracked: plain Markdown files, next to the code, that people and coding agents
both read.

```text
board.md                 all open work at a glance, one table for each track
tracks/<track>.md        an area of work: what it owns, what is happening now, what comes next
tickets/open/<id>.md     one file for each piece of work
tickets/parked/<id>.md   put off on purpose, with what would bring it back
tickets/closed/<id>.md   finished or cancelled; moved here, never deleted
projects/<NN>-<slug>/    research and larger pieces of work: a README, scripts and small data
log/<YYYY-MM-DD>.md      short notes for each day
history/                 old plans and reports that explain why the code is as it is
```

A folder appears when there is something to put in it. Notes about how the code works do not go here.
They go in the package's own `docs/`, or in `docs/` at the root if they are about the whole repo.

## Tracks

| Track                        | What                                                                    |
| ---------------------------- | ----------------------------------------------------------------------- |
| [`game`](tracks/game.md)     | the game people play: rules, drawing, sound, controls                   |
| [`agents`](tracks/agents.md) | training: what agents see and how they score, observe mode, tic-tac-toe |
| [`repo`](tracks/repo.md)     | tools, releases, hosting, file upkeep and these notes                   |

## Tickets

The id is `YYMMDD-<track>-<slug>`, with the day it was filed: `261225-repo-favicon`. A ticket is one
Markdown file:

```markdown
---
title: One line
status: open | parked | closed
track: game | agents | repo
created: YYYY-MM-DD
updated: YYYY-MM-DD
---

Why this exists, and what is known.

## Done when

- [ ] Something that can be checked.

## Log

- YYYY-MM-DD: what happened.
```

- Look for an open or parked ticket on the subject before you file a new one.
- A parked ticket has a `Reopen:` line that says what brings it back.
- A closed ticket says how it ended in its last log line: done, cancelled and why, or replaced by
  another ticket.
- When a ticket opens, closes or is parked, change the board and the track in the same commit.
- A decision goes in the ticket's log, with the date. One that many tickets depend on goes in the track.

The repo is public. Write clean notes: no raw chats, private details or paths from your own machine.
