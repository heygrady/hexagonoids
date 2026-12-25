import type { AbstractEngineOptions } from '@babylonjs/core/Engines/abstractEngine'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { SceneOptions } from '@babylonjs/core/scene'
import {
  type CollisionType,
  type EntityRef,
  isOpponent,
  pointAround,
  ROCK_LARGE_SIZE,
  ROCK_MEDIUM_SIZE,
  ROCK_RANGE,
  returnLostRocks,
  spawnRock,
  spawnWave,
} from '@heygrady/hexagonoids-engine'
import { useGameState } from '@heygrady/hexagonoids-engine/solid'
import type { JSX } from '@solidjs/web'
import type { Component } from 'solid-js'
import { createSignal, Match, Show, Switch } from 'solid-js'
import { onBeforeRender } from '../solid-babylon/hooks/onBeforeRender'
import { useScene } from '../solid-babylon/hooks/useScene'
import { type ReadyCallback, SceneCanvas } from '../solid-babylon/SceneCanvas'
import { spawnSparks } from './bullet/spawnSparks'
import { Bullets } from './Bullets'
import { Cells } from './Cells'
import { createVerifyCollision } from './collision/createVerifyCollision'
import {
  DEFAULT_PLAYER_ID,
  EXPLOSION_LARGE_LIFETIME,
  EXPLOSION_LARGE_SPEED,
  EXPLOSION_MEDIUM_LIFETIME,
  EXPLOSION_MEDIUM_SPEED,
  EXPLOSION_SMALL_LIFETIME,
  EXPLOSION_SMALL_SPEED,
} from './constants'
import { Culling } from './Culling'
import {
  EngineProvider,
  useEngineEvent,
  useEngineHooks,
} from './engine/EngineProvider'
import { InputBridgeProvider, useInputs } from './engine/InputBridgeProvider'
import { useGameLoop } from './engine/useGameLoop'
import { EntityVisualSync } from './EntityVisualSync'
import { Globe } from './Globe'
import { Lights } from './Lights'
import { GameMenu } from './menu/GameMenu'
import { GameScreenProvider, useGameScreen } from './menu/GameScreenProvider'
import { SettingsProvider } from './menu/SettingsProvider'
import { AppModeProvider, useAppMode } from './modes/AppModeProvider'
import { ObserveController } from './modes/ObserveController'
import { ObserveOverlay } from './modes/ObserveOverlay'
import { SpawnDebugController } from './modes/SpawnDebugController'
import { CameraLighting } from './NewLights'
import { NodeRegistryProvider, useNodeRegistry } from './NodeRegistry'
import { createIsRockOnScreen } from './rock/createIsRockOnScreen'
import { Rocks } from './Rocks'
import { Score } from './Score'
import { spawnExplosion } from './ship/spawnExplosion'
import { ShipCamera } from './ShipCamera'
import { Ships } from './Ships'
import { GameSound } from './sound'
import type { AppMode } from './types'
import { UI } from './UI'

const PLAYER_ID = DEFAULT_PLAYER_ID

/** How many rocks drift past behind the title. About half of them are on screen. */
const TITLE_ROCKS = 8
/** How often to look for title rocks that have drifted away, in milliseconds. */
const TITLE_CHECK_PERIOD = 500

export interface HexagonoidsCanvasProps extends JSX.CanvasHTMLAttributes<HTMLCanvasElement> {
  enableWebGPU?: boolean
  debug?: boolean
  initialAppMode?: AppMode
}

/**
 * Sets up the engine game loop and input bridge.
 * Must be rendered inside both EngineProvider and SceneContext.
 * Registered before entity components so the tick runs first.
 */
function EngineGameLoop() {
  const engine = useGameState()
  const scene = useScene()
  const hooks = useEngineHooks()
  const registry = useNodeRegistry()

  function getPointUnderCamera() {
    const cameraPosition = scene.getTransformNodeByName('shipCameraPosition')
    if (cameraPosition == null) return undefined
    cameraPosition.computeWorldMatrix(true)
    const pos = cameraPosition.getAbsolutePosition()
    if (pos.lengthSquared() === 0) return undefined
    const point = pos.normalizeToNew()
    return { x: point.x, y: point.y, z: point.z }
  }
  // A new ship starts where the player looks. Opponents come in from further away.
  hooks.getRegenerationPosition = (playerId) =>
    playerId === PLAYER_ID ? getPointUnderCamera() : undefined

  hooks.verifyCollision = createVerifyCollision(() => engine.state, registry)

  const isRockOnScreen = createIsRockOnScreen(scene)
  hooks.isRockOnScreen = isRockOnScreen

  // --- Collision effects hook ---
  // Spawns visual-only explosion/spark effects; does not affect game state.
  const gameTime = () => engine.state.now
  function explodeShip(id: string) {
    const ship = engine.state.ships.get(id)
    if (ship == null) return
    const o = ship.orientation
    const orientation = new Quaternion(o.x, o.y, o.z, o.w)
    const globe = scene.getMeshByName('globe')
    const player = engine.state.players.get(ship.playerId)
    const look =
      player !== undefined && isOpponent(player) ? 'opponent' : 'player'
    spawnExplosion(scene, orientation, ship.yaw, globe, gameTime, look)
  }
  function onCollision(a: EntityRef, b: EntityRef, type: CollisionType): void {
    if (type === 'bullet-rock') {
      // Sparks at the rock position
      const rock = engine.state.rocks.get(b.id)
      if (rock == null) return

      const o = rock.orientation
      const orientation = new Quaternion(o.x, o.y, o.z, o.w)

      const speed =
        rock.size === ROCK_LARGE_SIZE
          ? EXPLOSION_LARGE_SPEED
          : rock.size === ROCK_MEDIUM_SIZE
            ? EXPLOSION_MEDIUM_SPEED
            : EXPLOSION_SMALL_SPEED
      const lifetime =
        rock.size === ROCK_LARGE_SIZE
          ? EXPLOSION_LARGE_LIFETIME
          : rock.size === ROCK_MEDIUM_SIZE
            ? EXPLOSION_MEDIUM_LIFETIME
            : EXPLOSION_SMALL_LIFETIME

      const globe = scene.getMeshByName('globe')
      spawnSparks(scene, orientation, speed, lifetime, globe, gameTime)
    } else {
      // Ship segments + sparks at the position of each ship that is lost
      if (a.type === 'ship') explodeShip(a.id)
      if (b.type === 'ship') explodeShip(b.id)
    }
  }
  useEngineEvent('onCollision', onCollision)

  // Behind the title: rocks that nobody shoots. As in a game, the ones that drift away come back.
  let titleCheckedAt = Number.NEGATIVE_INFINITY
  onBeforeRender(() => {
    const { state } = engine
    if (state.players.size > 0) return
    // The clock can also go back: observe mode sets it.
    const waited = state.now - titleCheckedAt
    if (waited >= 0 && waited < TITLE_CHECK_PERIOD) return
    titleCheckedAt = state.now

    // There is no ship, so they gather around the place that the camera looks at.
    const point = getPointUnderCamera()
    if (point === undefined) return
    const centre = { ...point, angularVelocity: Vector3.Zero() }
    engine.mutate((s) => {
      if (s.rocks.size === 0) {
        // The page has just opened, so they may start in view.
        for (let i = 0; i < TITLE_ROCKS; i++) {
          const bearing = engine.rng.gen() * Math.PI * 2
          const distance = engine.rng.gen() * ROCK_RANGE
          const start = pointAround(centre, bearing, distance)
          spawnRock(s, start, ROCK_LARGE_SIZE, engine.rng)
        }
      }
      // A game can leave more behind, above all in the arena.
      for (const rock of s.rocks.values()) {
        if (s.rocks.size <= TITLE_ROCKS) break
        if (!isRockOnScreen(rock)) s.rocks.delete(rock.id)
      }
      const missing = TITLE_ROCKS - s.rocks.size
      if (missing > 0) {
        spawnWave(s, centre, missing, engine.rng, isRockOnScreen)
      }
      returnLostRocks(s, [centre], engine.rng, isRockOnScreen)
    })
  })

  return null
}

/**
 * Play-mode game loop. Registers the normal tick via useGameLoop.
 * Only rendered when appMode is 'play'.
 */
function PlayModeGameLoop() {
  const inputs = useInputs()
  const { paused } = useGameScreen()
  useGameLoop(inputs, PLAYER_ID, paused)
  return null
}

/**
 * Switches between game loop implementations based on the current app mode.
 * Play mode uses the normal game loop; other modes use their own controller.
 */
function ModeGameLoop() {
  const { appMode } = useAppMode()

  return (
    <Switch>
      <Match when={appMode() === 'play'}>
        <PlayModeGameLoop />
      </Match>
      <Match when={appMode() === 'observe'}>
        <ObserveController />
      </Match>
      <Match when={appMode() === 'spawn-debug'}>
        <SpawnDebugController />
      </Match>
    </Switch>
  )
}

export const HexagonoidsCanvas: Component<HexagonoidsCanvasProps> = (props) => {
  const antialias = true
  const adaptToDeviceRatio = true

  const engineOptions: AbstractEngineOptions = {}
  const sceneOptions: SceneOptions = {}

  // Wait for scene to be ready
  const [ready, setReady] = createSignal<boolean>(false)
  const onReady: ReadyCallback = (scene) => {
    console.log('game ready')
    scene.clearColor = Color4.FromInts(15, 23, 41, 0.4)
    scene.skipPointerMovePicking = true
    setReady(true)
  }

  return (
    <SceneCanvas
      antialias={antialias}
      engineOptions={engineOptions}
      adaptToDeviceRatio={adaptToDeviceRatio}
      sceneOptions={sceneOptions}
      onReady={onReady}
      enableWebGPU={props.enableWebGPU}
      {...props}
    >
      <EngineProvider>
        <AppModeProvider initialAppMode={props.initialAppMode}>
          <Show when={ready()}>
            <Globe>
              <InputBridgeProvider>
                <SettingsProvider>
                  <GameScreenProvider>
                    <NodeRegistryProvider>
                      <EngineGameLoop />
                      <ModeGameLoop />
                      <Ships />
                      <Bullets />
                      <Rocks />
                      <EntityVisualSync />
                      <Cells />
                      <Lights />
                      <ShipCamera debug={props.debug}>
                        <CameraLighting>
                          <Culling />
                          <UI>
                            <ObserveOverlay />
                            <Score />
                          </UI>
                        </CameraLighting>
                      </ShipCamera>
                      <GameSound />
                      <GameMenu />
                    </NodeRegistryProvider>
                  </GameScreenProvider>
                </SettingsProvider>
              </InputBridgeProvider>
            </Globe>
          </Show>
        </AppModeProvider>
      </EngineProvider>
    </SceneCanvas>
  )
}
