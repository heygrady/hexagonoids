# Track: agents

**Purpose:** agents that learn to fly the ship well, and that are worth watching. **Status:** active.

## Scope

What an agent sees and does, how it is scored, how it is trained, and observe mode, where visitors watch
one learn. Tic-tac-toe is here too: it is a smaller demo of the same training. The rules of the game are
on the [game](game.md) track.

Read first: [what an agent sees, does and scores](../../packages/hexagonoids-environment/docs/encoding.md)
and [scenarios](../../packages/hexagonoids-environment/docs/scenarios.md).

Code: `packages/hexagonoids-environment`, `packages/hexagonoids-demo`, `packages/tournament-strategy`,
`packages/tictactoe-*`, and in the app `modes/` and `src/components/tictactoe`. The training library is
[neat-js](https://github.com/neat-evolution/neat-js), a separate repo.

## Now

- Hexagonoids agents do not learn because their score is wrong. With plain points as the score they pass the
  rule-based pilot, in a study that is not in the game yet
  ([project](../projects/03-hexagonoids-training/README.md)). `demo exam` measures how well an agent really plays.
- Agents in observe mode play no better than random button presses, also now that they are told the right
  directions. The ticket has the numbers and what to look at next
  ([261225-agents-observe-beats-random](../tickets/open/261225-agents-observe-beats-random.md)).
- Agents do not see rocks beyond the range of a bullet
  ([261225-agents-far-rocks-hidden](../tickets/open/261225-agents-far-rocks-hidden.md)).
- Training runs on the released neat-js, in the browser and in Node
  ([261225-agents-neat-js-release](../tickets/closed/261225-agents-neat-js-release.md)). The older
  `feat/lamarkian` branch will not merge. What to take from it is next
  ([261225-agents-lamarkian-ideas](../tickets/open/261225-agents-lamarkian-ideas.md)).
- Both games use neat-js's new defaults on a branch. It goes to `main` with agents that are trained again
  ([261225-agents-neat-js-defaults](../tickets/open/261225-agents-neat-js-defaults.md)).

## Proven, not yet integrated

- Turning a scenario's ship a little before each run works in the code, and no training profile uses it.
  See [scenarios](../../packages/hexagonoids-environment/docs/scenarios.md).

## Backlog

- Train the agents again, under the new rules for rocks
  ([261225-agents-retrain](../tickets/open/261225-agents-retrain.md)).
- [261225-agents-training-tools-drift](../tickets/open/261225-agents-training-tools-drift.md)
- [261225-agents-tournament-ids](../tickets/open/261225-agents-tournament-ids.md)
- Parked: a companion pilot
  ([261225-agents-companion-pilot](../tickets/parked/261225-agents-companion-pilot.md)).
