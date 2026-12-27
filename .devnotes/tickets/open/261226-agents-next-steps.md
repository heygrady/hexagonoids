---
title: What pilots could learn next
status: open
track: agents
created: 2026-12-26
updated: 2026-12-26
---

The pilot training rests since 2026-12-26 ([where it stands](../../projects/04-living-world/README.md#where-the-pilots-stand)). These are
all ideas that are left, the best one first. Each has to win at the same computing time, with two seeds or more, in worlds that no
training saw.

**A flight** is one ship, from the start to its first crash. Today a generation is 800 of them, eight for each of 100 networks, about 18 seconds of
the game each. Hunters and generalists also get 800 close calls of three seconds, which is a sixth on top. A new population of 500 generations
is 400,000 flights. The costs are in flights too, because a faster engine changes what is cheap.

| Idea | What it could bring | What it costs | In flights |
| ---- | ------------------- | ------------- | ---------- |
| **Moments for aiming**, in the form that taught dodging: a rock or a ship is in reach, all networks fly the same moment, and what counts is the share that they hit with few shots | Aim is the largest gap that is left: 30% of their shots hit, and 59% of a rule-based pilot's. Close calls made a fifth more points | Two days | A sixth more for a generation |
| **Visitors** (the owner's idea of worlds that send their best): the best tenth of a young population moves into an old one | Tried twice: within ten generations nothing is left of the old family. So it is a new start with a head start, and as good as the young ones alone. Worth it for old populations that learned without close calls: 26% of these moments end in a crash for them, and 9 to 11% afterwards. Only when the owner chooses it, and the old population is kept | A day, for a button in the settings | 400,000 for the young ones, unless a colony has them already |
| **The gun with heat** (the owner's): a burst, then it tapers off and cools down. The pilot sees its heat, and early hits of a burst may count more | Shooting that one can read on the screen, and no pause that only pilots have. Holding fire must stay worth less than aiming | Engine, sound and inputs, so a clean start for all saved pilots | None more for a generation. 400,000 for each population that starts again |
| **Weights only**: a search such as an evolution strategy polishes the best network | In an old study it made 2.6 times NEAT's points for the same work, and it is made for scores with much luck | A new part for neat-js, about three days | The same. It would rather have 800 networks with one flight than 100 with eight |
| **More rocks in training**, when a person plays High or Max | A third fewer crashes into rocks there. But fewer points at the same computing time, so it is no win yet | [Measured](../../projects/04-living-world/README.md#the-amounts-of-rock). The code is an hour of work | The same number, but each takes two to three times as long |
| **Close calls for ships and shots** | Fewer deaths by ships. Crashes between ships are rare, a third of one a minute | Shots need new inputs, because pilots do not see them | A sixth more, or as much again if the other ships of a moment fly too |
| **A form for the miner**: close calls count only for what it earns above today's miner, or only near rocks | It dies 3.5 times a minute at rocks. With plain close calls it hides | One try, half a day. In long sessions it lives 40 s already | A sixth more |
| **A school** (the owner's): fly to a place, shoot at a rock, then the arena | A faster start. A hunter is decent after 50 to 200 generations already, so there is little to win | Two days | About 80,000 before the arena, and short ones |
| **Settings that evolve too** (the owner's): each network carries its own size of mutation | Steps that get smaller by themselves. A third of the size, by hand, [did not help](../../projects/04-living-world/README.md#why-they-stop-getting-better) | A change in neat-js | The same for a generation, but it needs scores with less luck |
| **The endless arena** (the owner's): no generations, a pilot that dies is replaced by a child of those that live | A world that never stops, and it fits the overseer. The luck of a single life is as large there | A new kind of evolution in neat-js, a week | One for each new pilot |
| **A fair view** (the owner's): pilots see only what a screen shows | Fairness, and pilots that can be surprised. They would get weaker | One number in the encoding, and a clean start | 400,000 for each population |
| **Lessons from the overseer**: moments that the overseer or a person makes | A person's own style becomes a lesson | Two days, after the overseer has been played | A sixth more |
| **Predict the scene** (the owner's): extra outputs that say what comes next | Little, probably: two inputs that say what turning would bring changed nothing | A day, and a clean start | None more |
| **Trim large networks** | Less computing: 2.1 s for a generation with 1,108 links, 0.9 s with 220. With 500 links the hunter keeps about 91% of its points, with 300 about 83%. It does not learn again because of it | `trim.mjs` does it. A day to put it into the app | None |

## When flights are cheap

More flights for each network are being measured: see the end of this ticket.

- **A larger population** is the other use of cheap flights, and nobody tried it. Helpful mutations are rare now, so more children find more of them.
  1,000 networks with eight flights are 8,000 flights for a generation, as many as 100 networks with 80.
- **The two together** would be the honest test: 1,000 networks with 80 flights are 80,000 for a generation, a hundred times today's.
- **To see who is better from flights alone**, half of the difference between two scores has to be real. That takes about 800 flights for each network, a hundred
  times today's. A record of the family gives a good part of that for nothing. It was written and works, and did not make pilots better by itself.

## Measured, and not worth another try

- Eight species in place of one, links and nodes that can go again, fewer networks that fly more, and scores by family: see
  [why they stop getting better](../../projects/04-living-world/README.md#why-they-stop-getting-better).
- Two more inputs, for the danger after a turn to each side.
- Close calls from the population's own deaths: they are that already, from the same generation.
- Starting a flight in danger. Hunger. A stricter limit for the share of shots that hit.
