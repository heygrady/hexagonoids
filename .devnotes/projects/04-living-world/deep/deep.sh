#!/bin/sh
# deep.sh <queue file> <processes>: trains the runs of a queue. A run that another process is still at waits for it.
cd "$(dirname "$0")" || exit 1
xargs -P "$2" -L 1 sh -c 'while pgrep -f "node train.mjs $0 $1 $2 " >/dev/null; do sleep 5; done; exec env NODE_OPTIONS=--max-semi-space-size=4 nice -n 15 node train.mjs "$0" "$1" "$2" "$3"' < "$1"
