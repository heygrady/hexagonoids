---
'@heygrady/hexagonoids-app': minor
'@heygrady/hexagonoids-demo': minor
'@heygrady/hexagonoids-environment': patch
---

The other ships in the arena learn while you play. There are three populations: hunters, miners and generalists. They evolve
from nothing in your own browser. A ship that comes back gets the newest pilot. Until there is one, a rule-based pilot flies.

The populations are saved in the browser, and go on at the next visit. "Reset population" in the settings starts over,
and keeps the old ones under other names.

The bottom right shows how many generations they have evolved, and what a pilot makes on average with its four ships. The training
takes half of the cores, and at most six.

Observe mode trains on the same workers, with other random numbers on each visit. `createTraining` accepts `workers`, so that
several populations can share them.
