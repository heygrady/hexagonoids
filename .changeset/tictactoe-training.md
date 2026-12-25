---
'@heygrady/tictactoe-demo': minor
---

`Training` takes the place of `createTraining`. It trains several populations, each in its own worker, and picks the champion by new matches between their best networks. Networks start with every input linked to every output. A worker file is one call of `serveTraining`. HyperNEAT and its variants can now give a link a weight below 0.
