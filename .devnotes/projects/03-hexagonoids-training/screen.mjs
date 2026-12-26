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
    constants: `${app}constants.ts`,
    camera: `${app}render/camera.ts`,
  },
  logLevel: 'silent',
  platform: 'node',
})
const folder = new URL('out/screen/', import.meta.url).pathname
await bundle.write({ dir: folder, format: 'esm', entryFileNames: '[name].mjs' })
const { createView, follow, lookAt, pointUnderCamera, wouldSeeRock } =
  await import(`${folder}view.mjs`)
const { CAMERA_RADIUS, RADIUS } = await import(`${folder}constants.mjs`)
const { FIELD_OF_VIEW } = await import(`${folder}camera.mjs`)

const [WIDTH, HEIGHT] = [1600, 900]
const SLOPE = Math.tan(FIELD_OF_VIEW / 2)

/** The screen of a person. Call `move` after each step of the game. */
export const createScreen = () => {
  const view = createView(WIDTH, HEIGHT)
  return {
    start: (ship) => lookAt(view, ship),
    move: (ship, milliseconds) =>
      follow(view, { ...view, rotation: view.rotation }, ship, milliseconds),
    /** What the engine asks the page. */
    hooks: {
      isRockOnScreen: (point) => wouldSeeRock(view, point),
      getRegenerationPosition: () => pointUnderCamera(view),
    },
    /** Whether the middle of a thing is on the screen. */
    shows: ({ x, y, z }) => {
      const { rotation: q } = view
      const back = new engine.Quaternion(-q.x, -q.y, -q.z, q.w)
      const at = new engine.Vector3(x, y, z)
        .applyRotationQuaternion(back)
        .scaleInPlace(RADIUS)
      const reach = (CAMERA_RADIUS - at.y) * SLOPE
      return (
        at.y > RADIUS ** 2 / CAMERA_RADIUS &&
        Math.abs(at.x) < (reach * WIDTH) / HEIGHT &&
        Math.abs(at.z) < reach
      )
    },
  }
}
