# Track: agents

**Purpose:** agents that learn to fly the ship well, and that are worth watching. **Status:** active.

## Scope

What an agent sees and does, how it is scored, how it is trained, and observe mode, where visitors watch
one learn. Tic-tac-toe is here too: it is a smaller demo of the same training. The rules of the game are
on the [game](game.md) track.

Read first: [what an agent sees and does](../../packages/hexagonoids-environment/docs/encoding.md), and
[what it is rewarded for](../../packages/hexagonoids-environment/docs/goals.md).

Code: `packages/hexagonoids-environment`, `packages/hexagonoids-demo`, `packages/tournament-strategy`,
`packages/tictactoe-*`, and in the app `modes/` and `src/components/tictactoe`. The training library is
[neat-js](https://github.com/neat-evolution/neat-js), a separate repo.

## Now

- Hexagonoids agents fly, aim and dodge ([project](../projects/03-hexagonoids-training/README.md)). They see 30 numbers
  that say what is dangerous and where to aim, and train for one of three goals: hunter, miner or generalist. `demo exam`
  measures how well an agent really plays.
- These pilots learn in the visitor's browser when they lose a ship in the arena. Only points of the game pay, and a generation flies
  together, so more generations mean better pilots. Hunter and generalist also get close calls, and hit a third fewer rocks. The owner has to play that
  ([261225-agents-learning-pilots](../tickets/open/261225-agents-learning-pilots.md)).
- Tic-tac-toe is the place to find a method that trains strong agents
  ([project](../projects/02-tictactoe-training/README.md)). It is found and built: after about 100
  generations, the agent on the page usually cannot be beaten.
- Training runs on the released neat-js, in the browser and in Node
  ([261225-agents-neat-js-release](../tickets/closed/261225-agents-neat-js-release.md)). The older
  `feat/lamarkian` branch will not merge. What was worth taking from it is taken
  ([261225-agents-lamarkian-ideas](../tickets/closed/261225-agents-lamarkian-ideas.md)).
- A generation of the arena's pilots takes about 15% less work, and the training commands in Node about 40% less memory
  ([261226-agents-training-waste](../tickets/closed/261226-agents-training-waste.md)).
- Both games use neat-js's new defaults
  ([261225-agents-neat-js-defaults](../tickets/closed/261225-agents-neat-js-defaults.md)).
- The training of the arena's pilots rests. They are about as good as the rule-based pilot on Medium and far behind it on High, and hunters stand still
  after about 500 generations ([where they stand](../projects/04-living-world/README.md#where-the-pilots-stand)).
  Open is how many flights a network needs, so that a generation chooses its best ones ([261226-agents-next-steps](../tickets/open/261226-agents-next-steps.md)).

## Backlog

- What pilots could learn next, the best idea first: a lesson for aiming
  ([261226-agents-next-steps](../tickets/open/261226-agents-next-steps.md)).
- [261225-agents-seed-suffix](../tickets/open/261225-agents-seed-suffix.md)
- Parked: a companion pilot
  ([261225-agents-companion-pilot](../tickets/parked/261225-agents-companion-pilot.md)).
