// node dodge.mjs [--moments 400] <run>@<generation> ...
// The newest ten champions up to that generation share the moments.
// How well do pilots get out of the way of rocks? All of them get the same exam: moments two seconds before a pilot of the
// runs `game-*` hit a rock. Printed is who hits one within three seconds, next to a rule-based pilot and a ship that nobody flies.
import { collect, hits, networks, rule } from './moments.mjs'

const words = process.argv.slice(2)
const i = words.indexOf('--moments')
const count = i < 0 ? 400 : Number(words.splice(i, 2)[1])

const nothing = { left: false, right: false, thrust: false, fire: false }
/** Presses the same keys all the time. */
const holds = (keys) => () => ({ fly: () => ({ ...nothing, ...keys }) })
const moments = collect('dodge', count)
for (const [name, pilots] of [
  ['no key', [holds({})]],
  ['holds thrust', [holds({ thrust: true })]],
  ['holds thrust and right', [holds({ thrust: true, right: true })]],
  ['rule-based', [rule]],
  ...(await Promise.all(
    words.map(async (word) => [word, await networks(word)])
  )),
]) {
  const part = moments.filter((moment, i) =>
    hits(moment, pilots[i % pilots.length], i)
  ).length
  console.log(
    name.padEnd(28),
    `${((100 * part) / moments.length).toFixed(0)}% hit a rock`
  )
}
