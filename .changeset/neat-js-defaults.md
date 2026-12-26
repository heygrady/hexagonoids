---
'@heygrady/hexagonoids-demo': minor
'@heygrady/tictactoe-demo': minor
'@heygrady/hexagonoids-app': patch
'@heygrady/hexagonoids-engine': patch
'@heygrady/hexagonoids-environment': patch
'@heygrady/tictactoe-environment': patch
'@heygrady/tictactoe-game': patch
'@heygrady/tournament-strategy': patch
---

Training uses the new defaults of neat-js, which were tested, where it had copies of the old ones. What is still set here is the output activation, and for NEAT in hexagonoids larger link weights, because buttons need a strong output. In tic-tac-toe, the three HyperNEAT methods can now give a link a negative weight, and `allActivations` is gone. Networks of the older version read their inputs differently, so saved genomes are refused with an error, and saved opponents are ignored. Train new ones.
