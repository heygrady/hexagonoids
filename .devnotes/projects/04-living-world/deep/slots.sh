#!/bin/sh
# slots.sh <file>: trains what the file says, two at a time. Each line is what `train.mjs` wants: <variant> <goal> <seed> <until>.
cd "$(dirname "$0")" || exit 1
while read -r variant goal seed until; do
  while [ "$(ps -ax -o command | grep 'node train.mjs' | grep -vc 'grep\|sh -c\|zsh')" -ge 2 ]; do sleep 3; done
  NODE_OPTIONS=--max-semi-space-size=4 nice -n 15 node train.mjs "$variant" "$goal" "$seed" "$until" </dev/null &
  sleep 5
done < "$1"
wait
