# The events of the game

The definitions are in [`src/events.ts`](../src/events.ts), with a comment for each field. An event that answers no question does not belong
here. All names begin with `hexagonoids.`.

| Event        | When                                                          | Which question it answers                                       |
| ------------ | ------------------------------------------------------------- | --------------------------------------------------------------- |
| `game`       | a game or a world begins                                      | what was played, on which world and with which settings, and how far the pilots were |
| `generation` | each of the first 50 of a population, then every tenth        | do the pilots get better, and how fast?                         |
| `trial`      | a champion has flown in games that had no part in its training | the same, in points that can be compared                       |
| `lesson`     | a population has learned while its ships were away            | does the computer keep up with the deaths?                      |
| `champion`   | every 50 generations; the network is the attachment           | what does such a pilot do in a test?                            |
| `death`      | a ship is lost                                                | what do they die of, what did they do before, and did the player see it? |
| `round`      | a round of the arena is over                                  | how long does it last, and who has the most points?             |
| `campaign`   | the three rounds on a world of a campaign are over            | is it too easy or too hard there, and how many tries does it take? |
| `turn`       | the envoy of a world has lost its last ship in the arena on Home | are the worlds balanced?                                    |
| `world`      | every ten seconds of play                                     | too many rocks or too few, and is anybody there?                |
| `frames`     | every ten seconds of play                                     | does it run smoothly?                                           |

`exception` is for errors that nothing has caught. The general package records it.

## Reading them

- **Trials, not training.** `best` and `average` of a `generation` are what training paid, and training changes from generation to generation. Only
  `trial` can be compared: the points of a pilot in games that had no part in its training. There is one for each lesson. It is one pilot in four
  worlds, and off by 350 to 550 points (the standard deviation), so look at several. The first builds repeated the last trial in each `generation`, and the report leaves
  that out.
- **Owed.** Each lost ship is worth a generation. A lesson with more `owed` than `generations` means that the computer is behind. At the start
  of a game nothing is owed, but the pilots learn until their ships have come in.
- **A life** goes from when a ship comes in until it is lost. `points`, `shots` and the hits are of that life only.
- **A game of the campaign** has three numbers for each round: the points of the player, of the best pilot, and of all pilots together. The last
  one decides who wins. With all three one can see what another rule would do.
- **A turn** is four ships of an envoy, also from several rounds or games. The league of the game counts the same: it orders the worlds by the
  middle one of the last 20.
- **`from`** is the world of a population. The three of Home have none, and go by their goal.
- **Seen** means that the middle of it is in the picture, with the camera as it is at that moment. Rocks and ships of `world` are counted four
  times a second.
- **Near** means within 16 degrees of the player's ship. The simulations of the study count like that, so compare only `near` with them.
- **Versions.** `death` and `world` say `version: 2`. Those without a number counted much that was outside of the picture, and the report
  leaves out what they say about that. Whoever changes the meaning of a field raises the number.
- **Dropped** pictures are guessed: a picture that took twice the median counts as one left out.

## Flying a champion

The attachment is the champion as `@neat-evolution/evolution-session` gives it:

```js
const champion = JSON.parse(readFileSync(file, 'utf8'))
const network = championExecutor(NEATAlgorithm, champion)
```

## Size and cost

An hour in the arena with 10 opponents is about 1.8 MB of events, and an hour with 30 ships of the overseer 2.3 MB. On the disk that is at
most 1 MB while it runs, and about 100 kB when it is compressed. A champion takes 7 kB at generation 50, and more later.

Looking at the game takes 0.3 µs for a picture, and 4 to 9 µs for each fifteenth, when it counts what is on the screen. That is the same with 10
opponents and with 30 ships. Measured in Node, on an M4 Pro. The page sends every five seconds.
