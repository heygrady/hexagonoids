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

- Agents in observe mode play no better than random button presses, also now that they are told the right
  directions. The ticket has the numbers and what to look at next
  ([261225-agents-observe-beats-random](../tickets/open/261225-agents-observe-beats-random.md)).
- Tic-tac-toe is the place to find a method that trains strong agents
  ([project](../projects/02-tictactoe-training/README.md)). It is found and built: after about 100
  generations, the agent on the page usually cannot be beaten. Next: the same for hexagonoids.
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
- [261225-agents-time-des-hyperneat](../tickets/open/261225-agents-time-des-hyperneat.md)
- [261225-agents-seed-suffix](../tickets/open/261225-agents-seed-suffix.md)
- Parked: a companion pilot
  ([261225-agents-companion-pilot](../tickets/parked/261225-agents-companion-pilot.md)).
