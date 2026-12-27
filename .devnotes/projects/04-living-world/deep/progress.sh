#!/bin/sh
# How far each run in out/ is: name, generation, minutes of computing, the champion's points in training.
cd "$(dirname "$0")/../out" || exit 1
for f in *-*-*.jsonl; do
  tail -n 1 "$f" | node -e '
    const { seconds = 0, champion } = JSON.parse(require("node:fs").readFileSync(0, "utf8"))
    console.log(process.argv[1].padEnd(28), `g${champion.generation}`.padStart(6), `${(seconds / 60).toFixed(1)} min`.padStart(10), champion.fitness.toFixed(0).padStart(7))
  ' "$f"
done
