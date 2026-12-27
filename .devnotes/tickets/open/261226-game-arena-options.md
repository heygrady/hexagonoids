---
title: The arena has options, a scoreboard and rounds, and its pilots learn when they die
status: open
track: game
created: 2026-12-26
updated: 2026-12-26
---

The first track of [a living world](../../projects/04-living-world/README.md#1-the-arena-options-and-learning-on-death). How it
works is in [how the game is put together](../../../apps/hexagonoids/docs/structure.md#pilots-that-learn).

## Decisions

- **Opponents go around the goals:** hunter, miner, generalist, hunter. So one opponent alone is a hunter, and only hunters learn then.
- **A pause teaches nothing.** The game stands still, so the four seconds do too. Otherwise one long pause would be the best
  training there is.
- **A generation begins only if it should be done before the ship is back,** but there is always one after each death.
- **The corner counts only pilots that fly.** With one opponent it shows the generations of the hunters. The lights colour it like the rest of
  the hud. Only the countdown is white.
- **The board is a part of the picture,** and not of the page. So the lights colour it like the score, and it needs no dark edge. It
  stands at the top right, as far from the edge and as high as the score at the left. Lines that are away have 75% of the
  brightness of the others: with 55% they were hard to read on a lit cell.
- **Four seconds without keys after the last crash.** One second was too short: people still press thrust and fire, and that skipped
  the result. The same lock holds for the rows and letters after the last round, and after a game of Play.
- **Fresh keeps its last numbers on the screen** after a game, until the next one starts.
- **Everybody has as many ships as the player:** the one that flies and three more. An opponent's points go back to 0 at the
  crash of its last one, and that is all that it loses.
- **Nothing ends a round but the player's last ship,** and a game always has three rounds. Who has won a round is one small function,
  `winnerOf` in the engine. With equal points it is the player.
- **No menu between the rounds.** The rounds happen to the scoreboard, and the world never stops.
- **The first round starts without a countdown,** because one has just pressed Play.
- **The end of a game has one thing to say.** At first the result stood beside the last board, in five blocks of text and two colours. Now
  the third round ends like the others. Then the board and all of the hud go away, and one white column has the score, the rounds, a line on
  the AI, and what to do next. Play ends with the same column.
- **Half a second of nothing** when the result opens, because the press that ends the board must not start a game as well.
- **The whole hud is drawn in one way,** also the score and the ships below it. So it can fade as one.
- **One press flies again,** also after a new high score. The initials from the last time are filled in, and both rows save them.

## Done when

- [x] The arena's screen has 1 to 10 opponents, three words for the rocks, and Current, Heroes and Fresh.
- [x] A population learns only while one of its ships is away.
- [x] Heroes are picked by new games, and not by their training score.
- [x] It is measured [how many generations fit into a death](../../projects/04-living-world/README.md#what-was-measured), and how fast
      pilots get better like this.
- [x] The same with the new goals, in a recorded session.
- [x] The scores of all opponents are on the screen, and a game has three rounds.
- [ ] The owner has played it.

## Log

- 2026-12-26: filed. The options and learning on death are built.
- 2026-12-26: Current, Heroes and Fresh are gone again. The game always flies with the populations that go on
  ([261226-game-arena-worlds](261226-game-arena-worlds.md)).
- 2026-12-26: the scoreboard, lives for opponents and the three rounds are built. A first plan had a target of 10,000 points and a menu
  after each round. The owner wanted neither: it is a game of survival, and nobody should have to confirm things.
- 2026-12-26: dropped the two measurements that were left, of how long rounds last and of whether heroes are better than the newest pilots.
  [Recorded sessions](../closed/261226-repo-telemetry.md) say how long a round takes and what each pilot makes, also in a game with Heroes.
- 2026-12-26: every lost ship is worth a generation now. A slow computer owes them, ten at most for a population, and goes on after the ships are
  back.
- 2026-12-26: the board moved into the picture, to the top right. High went from 48 to 80 large rocks.
- 2026-12-26: the end of a game is one column over a dim world, for the arena and for Play. The lights colour the corner. Before the score was
  drawn in the new way, the same paused picture was compared pixel by pixel, on a desktop and on a phone: no difference.
- 2026-12-26: a new round takes no points from the opponents any more, and no lost ships. Both start again with the fourth lost ship, whatever
  round it is.
