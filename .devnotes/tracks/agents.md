# Track: agents

**Purpose:** agents that learn to fly the ship well, and that are worth watching. **Status:** active.

## Scope

What an agent sees and does, how it is scored, how it is trained, and observe mode, where visitors watch
one learn. Tic-tac-toe is here too: it is a smaller demo of the same training. The rules of the game are
on the [game](game.md) track.

Read first: [what an agent sees, does and scores](../../packages/hexagonoids-environment/docs/encoding.md).

Code: `packages/hexagonoids-environment`, `packages/hexagonoids-demo`, `packages/tournament-strategy`,
`packages/tictactoe-*`, and in the app `modes/` and `src/components/tictactoe`. The training library is
[neat-js](https://github.com/neat-evolution/neat-js), a separate repo.

## Now

- Hexagonoids agents learn from one number, the points until their first crash, and it works
  ([project](../projects/03-hexagonoids-training/README.md)). `demo exam` measures how well an agent really plays.
- Next: opponents in the arena that learn while a person plays, from nothing, in the visitor's browser
  ([261225-agents-learning-pilots](../tickets/open/261225-agents-learning-pilots.md)).
- Agents do not see rocks beyond the range of a bullet
  ([261225-agents-far-rocks-hidden](../tickets/open/261225-agents-far-rocks-hidden.md)).
- Training runs on the released neat-js, in the browser and in Node
  ([261225-agents-neat-js-release](../tickets/closed/261225-agents-neat-js-release.md)). The older
  `feat/lamarkian` branch will not merge. What to take from it is next
  ([261225-agents-lamarkian-ideas](../tickets/open/261225-agents-lamarkian-ideas.md)).
- Both games use neat-js's new defaults on a branch. It goes to `main` with agents that are trained again
  ([261225-agents-neat-js-defaults](../tickets/open/261225-agents-neat-js-defaults.md)).

## Backlog

- [261225-agents-tournament-ids](../tickets/open/261225-agents-tournament-ids.md)
- Parked: a companion pilot
  ([261225-agents-companion-pilot](../tickets/parked/261225-agents-companion-pilot.md)).
