// node foresight.mjs [moments]
// Which two numbers would tell a pilot best what its own keys change? In moments two seconds before a crash with a rock, each
// choice is flown for three seconds: coast, thrust, or turn to a side and thrust. Then every formula says beforehand which one
// is safe. Printed is how many ships are lost with the choice of the formula, and with the best one of all.
import { collect, engine, hits, mean } from './moments.mjs'

const count = Number(process.argv[2] ?? 800)
const none = { left: false, right: false, thrust: false, fire: false }
const CHOICES = {
  coast: () => none,
  thrust: () => ({ ...none, thrust: true }),
  'left and thrust': (t) => ({ ...none, thrust: true, left: t < 300 }),
  'right and thrust': (t) => ({ ...none, thrust: true, right: t < 300 }),
}
const flies = (keys) => () => {
  let began
  return { fly: ({ now }) => keys(now - (began ??= now)) }
}
const moments = collect('foresight', count)
const lost = Object.fromEntries(
  Object.entries(CHOICES).map(([name, keys]) => [
    name,
    moments.map((moment, i) => hits(moment, flies(keys), i)),
  ])
)
const percent = (list) => `${(100 * mean(list.map(Number))).toFixed(0)}%`
for (const [name, list] of Object.entries(lost))
  console.log(name.padEnd(36), percent(list), 'lost')
const best = (names) =>
  percent(moments.map((_, i) => names.every((name) => lost[name][i])))
const SETS = [
  ['coast', 'thrust'],
  ['left and thrust', 'right and thrust'],
  ['coast', 'left and thrust', 'right and thrust'],
  Object.keys(CHOICES),
]
console.log('\nthe best one of')
for (const set of SETS) console.log(`  ${set.join(', ')}`.padEnd(52), best(set))

const { ACCELERATION_RATE: PUSH, FRICTION_COEFFICIENT: FRICTION } = engine
const SHIP = engine.SHIP_RADIUS / engine.RADIUS

/** Where a rock is on the flat sheet under a ship, and how both of them move there. */
const sight = (rock, radius, ship, axes) => {
  const across = ({ x, y, z }) => [
    x * axes.rightX + y * axes.rightY + z * axes.rightZ,
    x * axes.forwardX + y * axes.forwardY + z * axes.forwardZ,
  ]
  const moves = ({ x, y, z }, w) =>
    across({
      x: w.y * z - w.z * y,
      y: w.z * x - w.x * z,
      z: w.x * y - w.y * x,
    })
  return {
    place: across(rock),
    moves: moves(rock, rock.angularVelocity),
    own: moves(ship, ship.angularVelocity),
    radius,
  }
}
/** The danger of `sightings.ts`: 0 is none in the next three seconds, and 1 is now. */
const dangerOf = ({ place: [x, y], radius }, [u, v]) => {
  const speed2 = u * u + v * v
  const closing = -(x * u + y * v)
  if (closing <= 0 || speed2 === 0) return 0
  const reach = radius + SHIP + Math.PI / 120
  const passes2 = Math.max(0, x * x + y * y - (closing * closing) / speed2)
  const early = Math.sqrt(Math.max(0, reach * reach - passes2) / speed2)
  const seconds = Math.max(0, closing / speed2 - early)
  const near = Math.min(1, Math.max(0, 2 - Math.sqrt(passes2) / reach))
  return Math.max(0, 1 - seconds / 3) * near
}
/** Where each choice pushes the ship: to the right, and ahead. A turn of 0.3 seconds is 65
 * degrees, and as the ship flies ahead in the meantime, the way goes 55 degrees to the side. */
const PUSHES = {
  coast: [0, 0],
  thrust: [0, 1],
  'left and thrust': [-0.82, 0.57],
  'right and thrust': [0.82, 0.57],
}
/** The worst danger if the ship changes its speed at once by what `seconds` of friction and thrust do to it on average. */
const worst = (seen, [right, ahead], seconds) => {
  const keeps = 1 - (FRICTION * seconds) / 2
  const push = (PUSH * seconds) / 2
  return Math.max(
    0,
    ...seen.map((thing) => {
      const { moves, own } = thing
      return dangerOf(thing, [
        moves[0] - own[0] * keeps - push * right,
        moves[1] - own[1] * keeps - push * ahead,
      ])
    })
  )
}
const RADII = [
  engine.ROCK_SMALL_RADIUS,
  engine.ROCK_MEDIUM_RADIUS,
  engine.ROCK_LARGE_RADIUS,
].map((radius) => radius / engine.RADIUS)
const scenes = moments.map(({ copy: { state }, playerId }) => {
  const ship = state.ships.get(state.players.get(playerId).shipId)
  const axes = engine.getShipAxes(ship)
  const seen = [...state.rocks.values()]
    .filter(({ x, y, z }) => x * ship.x + y * ship.y + z * ship.z > 0.87)
    .map((rock) => sight(rock, RADII[rock.size], ship, axes))
  const { x, y, z, angularVelocity: w } = ship
  const v = [w.y * z - w.z * y, w.z * x - w.x * z, w.x * y - w.y * x]
  const { rightX, rightY, rightZ, forwardX, forwardY, forwardZ } = axes
  seen.own = [
    v[0] * rightX + v[1] * rightY + v[2] * rightZ,
    v[0] * forwardX + v[1] * forwardY + v[2] * forwardZ,
  ]
  return seen
})
/** How often the number is higher for a ship that is lost than for one that is not. A half is a guess. */
const knows = (numbers, list) => {
  const yes = numbers.filter((_, i) => list[i])
  const no = numbers.filter((_, i) => !list[i])
  return mean(
    yes.map((a) => mean(no.map((b) => (a > b ? 1 : a === b ? 0.5 : 0))))
  )
}
const judge = (title, says) => {
  const chosen = SETS.map((set) =>
    percent(
      moments.map((_, i) => {
        const name = set.reduce((a, b) => (says[b][i] < says[a][i] ? b : a))
        return lost[name][i]
      })
    )
  )
  console.log(
    title.padEnd(34),
    Object.keys(CHOICES)
      .map((name) => knows(says[name], lost[name]).toFixed(2))
      .join(' '),
    '|',
    chosen.join(' ')
  )
}
const ask = (measure) =>
  Object.fromEntries(
    Object.entries(PUSHES).map(([name, push]) => [
      name,
      scenes.map((seen) => measure(seen, push)),
    ])
  )

console.log(
  '\nhow well a formula knows each choice, and what is lost when it chooses'
)
for (const seconds of [0.5, 1, 1.5])
  judge(
    `a line, speed after ${seconds} s`,
    ask((seen, push) => worst(seen, push, seconds))
  )

/**
 * The same measure along the curve that the ship flies, at some moments. The curve has friction, the top speed, and a push that
 * begins late, because keys ease in. `soft` is how much room around a rock counts, in its reach: with 0 only a crash does.
 */
const along =
  (step, wait, soft, margin) =>
  (seen, [right, ahead]) => {
    const v = seen.own
    let [u, w] = v
    let [x, y] = [0, 0]
    let most = 0
    const slower = Math.exp(-FRICTION * step)
    const pushed = right !== 0 || ahead !== 0
    for (let t = step; t < 2.75; t += step) {
      const push = pushed ? PUSH * Math.min(step, Math.max(0, t - wait)) : 0
      const [a, b] = [u, w]
      u = u * slower + push * right
      w = w * slower + push * ahead
      const speed = Math.hypot(u, w)
      if (speed > engine.MAX_SPEED) {
        u *= engine.MAX_SPEED / speed
        w *= engine.MAX_SPEED / speed
      }
      x += ((a + u) / 2) * step
      y += ((b + w) / 2) * step
      for (const { place, moves, radius } of seen) {
        const far = Math.hypot(
          place[0] + moves[0] * t - x,
          place[1] + moves[1] * t - y
        )
        const reach = radius + SHIP + margin
        const near = soft === 0 ? +(far < reach) : 1 - (far / reach - 1) / soft
        if (near > 0) most = Math.max(most, Math.min(1, near) * (1 - t / 3))
      }
    }
    return most
  }
const DEGREE = Math.PI / 180
for (const step of [0.15, 0.25])
  for (const [wait, soft, margin] of [
    [0.2, 0, 0.5],
    [0.2, 0, 1.5],
    [0.2, 1, 0.5],
    [0.2, 0.5, 0.5],
    [0.2, 0.5, 1.5],
    [0.3, 0.5, 0.5],
  ])
    judge(
      `a curve, each ${step} s, ${wait}, ${soft}, ${margin}°`,
      ask(along(step, wait, soft, margin * DEGREE))
    )
