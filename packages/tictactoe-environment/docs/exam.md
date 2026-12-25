# The exam

The exam says how good a tic-tac-toe player is, exactly. It does not play sample games. It follows every
reply that an opponent could make, from both sides, and adds up the chances. The same player always gets
the same numbers.

**Use it to measure, never as the score for training.** It knows the perfect answer to every position.
Hexagonoids has no such answer, so a method that needs one teaches us nothing we can use there. A study
may train with it once, to see how far training could get with a perfect score.

```typescript
import { neatAI } from '@heygrady/tictactoe-game'
import { takeExam } from '@heygrady/tictactoe-environment'

const result = takeExam((board, player, options) =>
  neatAI(board, player, { ...options, executor })
)
console.log(result.lossToRandom, result.lossToPerfect)
```

## What the numbers say

| Number                 | What it is                                                                    | Random mover | Perfect player |
| ---------------------- | ----------------------------------------------------------------------------- | ------------ | -------------- |
| `lossToRandom`         | the chance to lose to an opponent that takes any free square                  | 43.7%        | 0%             |
| `lossToRandomAsFirst`  | the same, when the player starts                                              | 28.8%        | 0%             |
| `lossToRandomAsSecond` | the same, when the opponent starts                                            | 58.5%        | 0%             |
| `scoreAgainstRandom`   | what it gets from such an opponent: a win counts 1 and a draw 0.5             | 0.5          | 0.94           |
| `lossToPerfect`        | the chance to lose to an opponent that never makes a mistake                  | 87.3%        | 0%             |
| `positions`            | the positions, on the player's turn, that some opponent can bring about       |              |                |
| `blunders`             | those of them where the player may turn a win into a draw, or a draw into a loss |              | 0              |

`lossToRandom` is 0 only if no opponent at all can win. So a player with 0% there is unbeatable.

The built-in players, for comparison:

| Player        | `lossToRandom` | `lossToPerfect` |
| ------------- | -------------- | --------------- |
| `minimaxAI`   | 0%             | 0%              |
| `heuristicAI` | 0.3%           | 3.6%            |
| `simpleAI`    | 2.9%           | 53.0%           |
| `sleeperAI`   | 11.0%          | 57.6%           |
| `randomAI`    | 14.7%          | 69.4%           |

The two losses are different skills, so look at both. A perfect opponent goes straight for the weak spot,
and a random one mostly wanders past it. `simpleAI` shows it: 2.9% to one and 53% to the other.

## How it works

The code is in `src/exam/`:

| File               | What it does                                                                   |
| ------------------ | ------------------------------------------------------------------------------ |
| `toPolicy.ts`      | works out the chance of each move of any player                                |
| `positionValue.ts` | what a position is worth with perfect play                                     |
| `movers.ts`        | the two opponents: `randomMover` and `perfectMover`                            |
| `playEveryGame.ts` | the chance of each result between any two players, from any board              |
| `takeExam.ts`      | puts them together                                                             |

- A player that breaks ties at random, or that plays at random, is asked for its move once for every
  answer that its random numbers could give. So a network that likes three squares equally counts as
  taking each a third of the time.
- `randomMover` takes any free square. The game's `randomAI` does not: it takes a win when it sees one,
  and blocks half the time.
- `perfectMover` takes any move that keeps the best result, each with the same chance. The game's
  `minimaxAI` opens only in a corner, so it shows a player fewer openings.

The tests check the exam against the known chances for two random movers, and against 20,000 real games
for each of four players.
