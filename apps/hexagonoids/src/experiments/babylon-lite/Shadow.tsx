/**
 * EXPERIMENT, to be removed. Stands in for the sounds of today's game. After each picture it works the same
 * moment out again, with the new frame, and notes every difference.
 */

import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh'
import type { EngineHooks, GameState } from '@heygrady/hexagonoids-engine'
import { useGameState } from '@heygrady/hexagonoids-engine/solid'
import { flush, untrack } from 'solid-js'

import {
  CELL_VISITED_OPACITY,
  DEFAULT_PLAYER_ID,
  RADIUS,
} from '../../components/hexagonoids/constants'
import { useEngineHooks } from '../../components/hexagonoids/engine/EngineProvider'
import { createFrame } from '../../components/hexagonoids/frame/frame'
import {
  type NodeRegistry,
  useNodeRegistry,
} from '../../components/hexagonoids/NodeRegistry'
import {
  createLists,
  type Rotation,
} from '../../components/hexagonoids/render/instances'
import { createSegmentPolygons } from '../../components/hexagonoids/ship/createSegmentPolygons'
import {
  SHIP_SHAPES,
  type ShipLook,
} from '../../components/hexagonoids/ship/shipShapes'
import { useScene } from '../../components/solid-babylon/hooks/useScene'

type Scene = ReturnType<typeof useScene>
type Matrix = ArrayLike<number>

export type Shadow = ReturnType<typeof createShadow>

declare global {
  interface Window {
    shadow?: Shadow
  }
}

/** Anything larger is a difference. The numbers of the graphics card are good to about 0.0000005. */
const ROUNDING = 1e-5

/** The name of a list, from the name of the mesh that today's things are copies of. */
const listOf = (source: string): string =>
  source
    .replace('rockMaster_', 'rock-')
    .replace('shipTailMaster', 'flame')
    .replace('bulletMaster', 'bullet')
    .replace(/^shipMaster_/, '')
    .replace(/^segmentMaster_(\w+)_(\d)$/, '$1-$2')

const sourceOf = (mesh: AbstractMesh | undefined): string | undefined =>
  (mesh as InstancedMesh | undefined)?.sourceMesh?.name

const isShown = (mesh: AbstractMesh) => mesh.isEnabled() && mesh.isVisible

/** The largest difference between two matrices, from an element on. */
const apart = (a: Matrix, b: Matrix, first: number) => {
  let most = 0
  for (let i = first; i < 16; i++) {
    most = Math.max(most, Math.abs((a[i] ?? NaN) - (b[i] ?? NaN)))
  }
  return most
}

/** The first of the three elements that say where a matrix puts things. */
const PLACE = 12

/** The lives hang under the camera. Compare them apart from what is on the ground. */
const isOnGround = (m: Matrix) =>
  Math.hypot(m[12] ?? 0, m[13] ?? 0, m[14] ?? 0) < RADIUS + 0.3

const angleBetween = (a: Rotation, b: Rotation) => {
  const sign = Math.sign(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w)
  const chord = Math.hypot(
    a.x - sign * b.x,
    a.y - sign * b.y,
    a.z - sign * b.z,
    a.w - sign * b.w
  )
  return 4 * Math.asin(Math.min(1, chord / 2))
}

function createShadow(
  engine: { readonly state: GameState },
  hooks: EngineHooks,
  registry: NodeRegistry,
  scene: Scene
) {
  const babylon = scene.getEngine()
  // Babylon takes random numbers to name a mesh. Make them all before the game needs the same numbers.
  for (const look of Object.keys(SHIP_SHAPES) as ShipLook[]) {
    for (const piece of createSegmentPolygons(scene, 'none', look)) {
      piece.dispose()
    }
  }
  const lists = createLists()
  const frame = createFrame(
    engine,
    babylon.getRenderWidth(true),
    babylon.getRenderHeight(true),
    (id) => {
      const name = sourceOf(registry.get(`rock:${id}`)?.visualNode)
      if (name === undefined) throw new Error(`Today's game has no ${id} yet`)
      return Number(name.at(-1))
    }
  )
  const report = {
    pictures: 0,
    games: 0,
    /** Rocks, ships, flames, bullets and pieces that both show, and how far the numbers are apart. */
    things: 0,
    furthest: 0,
    /** Cells that both show, and how far their opacity is apart. */
    cells: 0,
    opacity: 0,
    /** Radians that the camera is off after one picture. */
    camera: 0,
    crashChecks: { asked: 0, yes: 0 },
    rockChecks: { asked: 0, yes: 0 },
    returns: 0,
    /** What got another answer, or is in one of the two only. */
    differences: [] as string[],
    /** The same, in the picture in which a page or a game starts. */
    atStart: [] as string[],
  }
  let isStart = true
  const note = (what: string) => {
    const list = isStart ? report.atStart : report.differences
    if (list.length < 100) list.push(`${report.pictures}: ${what}`)
  }

  const { getRegenerationPosition, isRockOnScreen } = hooks
  const { onCollision, verifyCollision } = hooks
  hooks.verifyCollision = (a, b, type) => {
    const today = verifyCollision?.(a, b, type) ?? true
    if (type === 'bullet-rock') return today
    report.crashChecks.asked++
    if (today) report.crashChecks.yes++
    if (frame.hooks.verifyCollision(a, b, type) !== today) {
      note(`${a.id} and ${b.id}: ${today ? 'crash' : 'miss'} today`)
    }
    return today
  }
  hooks.isRockOnScreen = (point) => {
    const today = isRockOnScreen?.(point) ?? false
    report.rockChecks.asked++
    if (today) report.rockChecks.yes++
    if (frame.hooks.isRockOnScreen(point) !== today) {
      note(`a rock would be ${today ? '' : 'not '}seen today`)
    }
    return today
  }
  hooks.getRegenerationPosition = (playerId) => {
    const today = getRegenerationPosition?.(playerId)
    const own = frame.hooks.getRegenerationPosition(playerId)
    if (today !== undefined && own !== undefined) {
      report.returns++
      const off = Math.hypot(today.x - own.x, today.y - own.y, today.z - own.z)
      if (off > ROUNDING) note(`${playerId} comes back ${off} away`)
    } else if (today !== own) note(`${playerId} comes back elsewhere`)
    return today
  }
  // Both throw the dice for the same things in the same order. Let the second one get the same numbers.
  hooks.onCollision = (...collision) => {
    const random = Math.random
    const numbers: number[] = []
    Math.random = () => {
      const number = random()
      numbers.push(number)
      return number
    }
    onCollision?.(...collision)
    Math.random = () => numbers.shift() ?? NaN
    frame.hooks.onCollision(...collision)
    Math.random = random
    if (numbers.length > 0) note(`${numbers.length} random numbers left over`)
  }

  const compareThings = () => {
    const today = new Map<string, Matrix[]>()
    let lives = 0
    for (const mesh of scene.meshes) {
      const source = sourceOf(mesh)
      if (source === undefined || !isShown(mesh)) continue
      const matrix = mesh.getWorldMatrix().asArray()
      if (!isOnGround(matrix)) {
        lives++
        continue
      }
      const name = listOf(source)
      today.set(name, [...(today.get(name) ?? []), matrix])
    }

    for (const { name, matrices, count } of lists.white) {
      if (name.startsWith('digit')) continue
      if (count * 16 === matrices.length) note(`the list ${name} is full`)
      const own = Array.from({ length: count }, (_, i) =>
        matrices.subarray(i * 16, i * 16 + 16)
      )
      const onGround = own.filter(isOnGround)
      lives -= own.length - onGround.length
      const expected = today.get(name) ?? []
      today.delete(name)
      if (expected.length !== onGround.length) {
        note(`${name}: ${expected.length} today, and ${onGround.length} here`)
        continue
      }
      report.things += expected.length
      for (const matrix of expected) {
        // Today's bullets are another mesh, which lies another way round. Compare only the places.
        const first = name === 'bullet' ? PLACE : 0
        const nearest = Math.min(
          ...onGround.map((m) => apart(m, matrix, first))
        )
        report.furthest = Math.max(report.furthest, nearest)
      }
    }
    for (const name of today.keys()) note(`${name} is missing`)
    if (lives !== 0) note(`${lives} lives too few`)
  }

  const compareCells = () => {
    const today = scene.meshes
      .filter((mesh) => mesh.name === 'customPolyhedron' && isShown(mesh))
      .filter((mesh) => mesh.material?.name.startsWith('cellMaterial'))
      .map((mesh) => ({
        middle: mesh.getAbsolutePosition(),
        opacity: (mesh.material?.alpha ?? NaN) / CELL_VISITED_OPACITY,
      }))
    // A cell is five or six triangles, and each starts in its middle.
    const own = new Map<string, { middle: Vector3; opacity: number }>()
    const { cells } = lists
    for (let i = 0; i < cells.count; i++) {
      const at = i * 16 + PLACE
      const [x = 0, y = 0, z = 0] = cells.matrices.subarray(at, at + 3)
      const opacity = cells.colors[i * 4 + 3] ?? NaN
      own.set([x, y, z].join(), { middle: new Vector3(x, y, z), opacity })
    }
    if (today.length !== own.size) {
      note(`${today.length} cells today, and ${own.size} here`)
      return
    }
    report.cells += own.size
    for (const { middle, opacity } of own.values()) {
      const twin = today.find(
        (cell) => Vector3.Distance(cell.middle, middle) < 0.001
      )
      if (twin === undefined) note('a cell is somewhere else')
      else {
        const off = Math.abs(twin.opacity - opacity)
        report.opacity = Math.max(report.opacity, off)
      }
    }
  }

  /** Every mode moves the camera to the ship when it has made a new player. */
  let lastPlayer: unknown
  const findNewGame = () => {
    const player = engine.state.players.get(DEFAULT_PLAYER_ID)
    if (player === undefined || player === lastPlayer) return
    frame.startGame()
    lastPlayer = player
    report.games++
    isStart = true
  }
  // First of all, because the tick asks what the camera sees.
  scene.onBeforeRenderObservable.add(findNewGame, undefined, true)
  scene.onAfterRenderObservable.add(() => {
    const origin = scene.getTransformNodeByName('shipCameraOrigin')
    const camera = origin?.rotationQuaternion
    if (camera == null) return
    findNewGame()
    // Observe mode uses the ids again. Let today's game put its new rocks in place of the old ones.
    if (isStart) flush()
    frame.fill(lists)
    report.pictures++

    const off = angleBetween(frame.view.rotation, camera)
    report.camera = Math.max(report.camera, off)
    // Go on from today's camera, so that each picture is a comparison of its own.
    const { x, y, z, w } = camera
    Object.assign(frame.view.rotation, { x, y, z, w })

    const spot = scene.getLightByName('spotlight')
    const [red, green, blue] = frame.spot.color
    if (
      spot === null ||
      Math.abs(spot.diffuse.r - red) > ROUNDING ||
      Math.abs(spot.diffuse.g - green) > ROUNDING ||
      Math.abs(spot.diffuse.b - blue) > ROUNDING ||
      Math.abs(spot.intensity - frame.spot.intensity) > ROUNDING
    ) {
      note('the light has another colour')
    }
    compareThings()
    compareCells()
    isStart = false
  })

  return { frame, lists, report }
}

export function GameSound() {
  const [engine, hooks] = [useGameState(), useEngineHooks()]
  const [registry, scene] = [useNodeRegistry(), useScene()]
  window.shadow = untrack(() => createShadow(engine, hooks, registry, scene))
  return null
}
