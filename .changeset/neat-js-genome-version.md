---
'@heygrady/hexagonoids-app': patch
'@heygrady/hexagonoids-demo': minor
'@heygrady/tictactoe-demo': minor
'@heygrady/hexagonoids-engine': patch
'@heygrady/hexagonoids-environment': patch
'@heygrady/tictactoe-environment': patch
'@heygrady/tictactoe-game': patch
'@heygrady/tournament-strategy': patch
---

Both games use evolution-session 0.5. Networks that an earlier version saved are refused, because they no longer mean the same. In tic-tac-toe a saved opponent starts again. Training takes less time, above all with DES-HyperNEAT and ES-HyperNEAT.
