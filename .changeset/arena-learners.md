---
'@heygrady/hexagonoids-app': minor
'@heygrady/hexagonoids-demo': minor
'@heygrady/hexagonoids-environment': patch
---

The other ships in the arena learn while you play. From the moment the arena opens, three populations train in the background:
hunters, miners and generalists. They evolve from nothing in your own browser. A ship that comes back gets one of the
newest pilots. Until there are any, a rule-based pilot flies.

The training goes on in a pause and between two games, and rests while the page is hidden. In the main menu it ends. The
populations are saved in the browser every few seconds, and go on at the next visit. "Clear population" in the settings starts
over.

The bottom right shows how many generations they have evolved, and how strong they are: at 0 they are as good as the rule-based pilot, and at -1 one standard deviation worse. The training takes half of
the cores, and at most six.

Observe mode trains on the same workers, with other random numbers on each visit. `createTraining` accepts `workers`, so that
several populations can share them.

The hunter gets 30 points in place of 45 for each second in motion. With more, it hunts less the longer it trains.
