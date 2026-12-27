/** The cells that are lit on a world while one sees it from another. Someone flew there. They are always the same ones. */

import { Vector3, worldOf, type WorldId } from '@heygrady/hexagonoids-engine'

import { RADIUS } from '../constants'
import { cellAt, resolutionOf } from '../frame/cells'
import { WORLD_ORDER } from './solarSystem'

/** So many ways on Home, and more on a larger world. */
const WAYS = 7
const STEPS = 9
/** The length of a step, as the crow flies. It is a little less than the width of a cell on Home. */
const STEP = 0.6
/** The most that a way turns in a step, in radians. */
const TURN = 0.5

/** Numbers from 0 to 1 that look random, and are the same every time. */
function numbersFrom(seed: number): () => number {
  let state = seed
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0
    return state / 2 ** 32
  }
}

export function trailsOf(id: WorldId): Set<string> {
  const world = worldOf(id)
  const resolution = resolutionOf(world)
  const next = numbersFrom(WORLD_ORDER.indexOf(id) + 1)
  const cells = new Set<string>()
  const ways = Math.max(3, Math.round(WAYS * (world.radius / RADIUS)))
  for (let way = 0; way < ways; way++) {
    const height = next() * 1.8 - 0.9
    const angle = next() * 2 * Math.PI
    const across = Math.sqrt(1 - height ** 2)
    let point = new Vector3(
      Math.cos(angle) * across,
      height,
      Math.sin(angle) * across
    )
    let heading = Vector3.Cross(point, new Vector3(next(), next(), next()))
    for (let step = 0; step < STEPS; step++) {
      cells.add(cellAt(point, resolution))
      const aside = Vector3.Cross(point, heading).normalize()
      heading = heading
        .normalize()
        .addInPlace(aside.scaleInPlace((next() * 2 - 1) * TURN))
        .normalize()
      point = point.addInPlace(heading.scale(STEP / world.radius)).normalize()
    }
  }
  return cells
}
