// The camera of the game, without a picture: `frame/view.ts` of the app, on a screen of 1600 by 900.
import { rolldown } from 'rolldown'

import { engine } from './pilots.mjs'

const app = new URL(
  '../../../apps/hexagonoids/src/components/hexagonoids/',
  import.meta.url
).pathname
const bundle = await rolldown({
  input: {
    view: `${app}frame/view.ts`,
  },
  logLevel: 'silent',
  platform: 'node',
})
const folder = new URL('out/screen/', import.meta.url).pathname
await bundle.write({ dir: folder, format: 'esm', entryFileNames: '[name].mjs' })
const {
  createSeenTest,
  createView,
  follow,
  leanAhead,
  lookAt,
  pointUnderCamera,
  wouldSeeRock,
} = await import(`${folder}view.mjs`)

/** The screen of a person. Call `move` after each step of the game. */
export const createScreen = (world = engine.EARTH) => {
  const view = createView(world, 1600, 900)
  let isSeen = createSeenTest(view)
  return {
    start: (ship) => {
      lookAt(view, ship)
      isSeen = createSeenTest(view)
    },
    move: (ship, milliseconds) => {
      follow(view, { ...view, rotation: view.rotation }, ship, milliseconds)
      leanAhead(view, ship, milliseconds)
      isSeen = createSeenTest(view)
    },
    /** What the engine asks the page. */
    hooks: {
      isRockOnScreen: (point) => wouldSeeRock(view, point),
      getRegenerationPosition: () => pointUnderCamera(view),
    },
    /** Whether the middle of a thing is on the screen now. */
    shows: (thing) => isSeen(thing),
  }
}
