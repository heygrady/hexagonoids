# Scenarios

A scenario is a saved moment from a game: the ship, the rocks and the bullets. Playing from many saved
moments trains an agent faster than full games do, because each one starts just before something
matters. This page is about playing them. How the saved set is built is in
[the demo's docs](../../hexagonoids-demo/docs/scenario-bank.md).

The code is in `src/scenarios/`:

| File                  | What it does                                               |
| --------------------- | ---------------------------------------------------------- |
| `captureSnapshot.ts`  | saves a moment                                             |
| `restoreSnapshot.ts`  | makes a game from a saved moment                           |
| `codec.ts`            | packs the set into a small file, and unpacks it            |
| `stratifiedSample.ts` | picks a fair mix for one agent                             |
| `simulateScenario.ts` | plays one, and returns the numbers for the score           |

A saved ship keeps its own frame (`orientation`) next to its `yaw`, because neither one alone says where
it points. See [which way is forward](encoding.md#which-way-is-forward).

The code reads only sets of the form `compact-v7`, and refuses older ones: build the set again. Before
that form, rocks were spread over the whole globe. Now [they stay near the ship](../../hexagonoids-engine/docs/rocks.md),
so a moment from the old rules would send some thirty rocks at it at once.

## Picking a fair mix

An agent plays only some of the set (`scenariosPerOrganism`). A plain random pick would give it mostly
the common situations, so `stratifiedSample` works like this:

1. **Group by layout.** Look at which of the eight directions around the ship hold a rock. Two layouts
   that differ only by turning the ship count as the same one. That gives 36 groups, called necklace
   classes in the code.
2. **Give each group an equal share.** What is left over goes to groups in a random order.
3. **Within a group, take the rare failures first.** Each scenario records which test agents failed it.
4. **Fill any gaps** at random from what is left.

The random choices use the seed, so the same seed gives the same mix. The number of rocks, and whether
the moment led to a crash or a kill, do not affect the pick.

## Changing the start a little

An agent that sees the same start every time can learn the start instead of the skill. Two settings turn
the ship a little, or change its speed a little, before play begins:

| Setting               | What                                                   | Default |
| --------------------- | ------------------------------------------------------ | ------- |
| `scenarioJitterYaw`   | the largest turn, in radians, either way               | 0 (off) |
| `scenarioJitterSpeed` | the largest change of speed, as a fraction, up or down | 0 (off) |

Only the ship changes. The rocks keep their paths, so the scenario stays about as hard. The design aimed
at 0.05 (about 3°) and 0.02 (2%).

**Nothing turns this on yet.** The settings work in the environment's config, but no profile and no
command-line option sets them.

Three other ideas were turned down. Playing a few ticks before the agent starts uses up a short run.
Changing the rocks' speeds changes how hard the scenario is. Adding noise to the inputs does not change
the game the agent plays.
