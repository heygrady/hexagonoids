---
'@heygrady/hexagonoids-environment': minor
'@heygrady/hexagonoids-demo': minor
---

Add optional `opponents` (Hall-of-Fame) support to `scoreTogether` and `scoreTogetherBatch` in `@heygrady/hexagonoids-environment`, automatically snapshot and persist gen 20 & gen 60 Hall-of-Fame opponents in `createWorldSchedule`/`createTraining`, add `pruneChampionLinks` one-shot dead-link trimming and automatic Rayon `scoreTogetherBatch` acceleration in `polishChampion`/`polishChampionAsync`, and transition browser training cleanly from pure `CPPN` (with HoF) to long, uninterrupted `SNES` polishing at generation 60.
