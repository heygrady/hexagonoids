# Hexagonoids agents that fly well

**Question:** why do agents never learn to play hexagonoids well, and what would make them?
**Answer so far:** being measured.

## Done means

- Trained agents beat the simple rule-based pilot in whole games.
- They fly in a way that looks natural, so that they can take its place in the arena.

## How skill is measured

By `demo exam` in `packages/hexagonoids-demo`: 100 whole games that no training run has seen, all ships, at most
ten minutes a game. It counts points, and shows time in the air, crashes and how the buttons are used.

The rule-based pilot is the opponent of the arena. It flies as a person might: it reacts late, and it does not
always shoot when it could. It is not on `main` yet, so the command does not show it yet.

200 games each, under the rules of 2026-12-25. "±" is the margin of error.

| Pilot                                                              | Points       | Seconds alive | Games out of time |
| ------------------------------------------------------------------ | ------------ | ------------- | ----------------- |
| Does nothing                                                       | 0            | 121           | 0%                |
| Random buttons                                                     | 3,004 ± 216  | 60            | 0%                |
| Rule-based pilot                                                   | 15,633 ± 970 | 413           | 25%               |
| Turns to the nearest rock and fires, thrusts if it is off to a side | 12,770 ± 862 | 197           | 0%                |
| Turns to the nearest rock and fires, never thrusts                 | 34,914 ± 940 | 549           | 64%               |

The last two see only the 90 numbers that an agent sees. So those are enough for more than twice the points of
the rule-based pilot. They also show that points alone do not make a pilot worth watching: the best one here is a
gun that never moves.

## Phases

| #   | Ticket                                                         | State   |
| --- | -------------------------------------------------------------- | ------- |
| 1   | [the exam](../../tickets/open/261225-agents-hex-exam.md)       | done, except that the rule-based pilot joins when the arena is on `main` |
| 2   | [what limits training](../../tickets/open/261225-agents-hex-limits.md) | running |
