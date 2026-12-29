import {
  type CollisionType,
  ROCK_LARGE_SIZE,
  ROCK_MEDIUM_SIZE,
  ROCK_SMALL_SIZE,
  type ShipState,
  type SpatialPoint,
  Vector3,
} from '@heygrady/hexagonoids-engine'
import { createEffect, onCleanup } from 'solid-js'

import { useInView } from '../canvas/GameCanvas'
import { DEFAULT_PLAYER_ID, MAX_SPEED } from '../constants'
import { useEngine, useEngineEvent } from '../engine/EngineProvider'
import { onPicture, useFrame } from '../engine/FrameProvider'
import { pointUnderCamera } from '../frame/view'
import {
  hold,
  play,
  playSoftly,
  release,
  setSpatialPan,
  setThrusterCutoff,
  type SoundId,
} from './gameAudio'
import { isEngineNear, spatialAt } from './loudness'
import {
  createJitterRng,
  getActiveMusicKey,
  jitterPitch,
  jitterVelocity,
  pentatonicNoteForCombo,
  respawnNoteForKey,
} from './soundUtils'

const ROCK_BREAKS = {
  [ROCK_LARGE_SIZE]: 'rock-break-large',
  [ROCK_MEDIUM_SIZE]: 'rock-break-medium',
  [ROCK_SMALL_SIZE]: 'rock-break-small',
} as const

const ROCK_BASE_HZ = {
  'rock-break-large': 440,
  'rock-break-medium': 523,
  'rock-break-small': 659,
} as const

const SHOT_BASE_HZ = 600
const OWN_COOLDOWN_MS = 35
const FROM_COOLDOWN_MS = 35
const COMBO_RESET_MS = 1600
const THRUSTER_MIN_HZ = 400
const THRUSTER_MAX_HZ = 1400

const CAMERA_RIGHT = new Vector3(-1, 0, 0)

const isOwn = ({ playerId }: { playerId: string }) =>
  playerId === DEFAULT_PLAYER_ID

const releaseEngines = () => {
  release('thruster')
  release('other-thruster')
}

/** Map a collision type on the player's ship to a differentiated impact sound ID. */
export function impactSoundForCollision(type: CollisionType): SoundId {
  switch (type) {
    case 'ship-rock':
      return 'ship-rock-crash'
    case 'ship-ship':
      return 'ship-ship-clang'
    case 'bullet-ship':
      return 'bullet-ship-pop'
    default:
      return 'ship-destroyed'
  }
}

/**
 * Plays sounds as things happen in the game, while `isOn`. What the player does is loud. What other ships do is quiet, and
 * nothing is heard of ships that are far away.
 */
export function useGameSounds(
  paused: () => boolean,
  isOn: () => boolean
): void {
  const engine = useEngine()
  const { map, view } = useFrame()
  /**
   * Where the player's ship is, or was until it crashed. After a round of the arena it is where the camera is, on its way to
   * the best pilot. On the map of the worlds there is nobody to hear anything.
   */
  let ear: SpatialPoint | undefined
  let rightAxis: SpatialPoint = { x: -1, y: 0, z: 0 }

  const jitterRng = createJitterRng(0x5eed1234)
  const lastOwnAt = new Map<SoundId, number>()
  const lastFromAt = new Map<SoundId, number>()
  let comboStep = 0
  let lastScoreAt = -Infinity

  const clockNow = (): number => engine.state.now

  const playOwn = (
    id: SoundId,
    options?: { note?: number; velocity?: number }
  ) => {
    if (!isOn()) return
    const now = clockNow()
    const prev = lastOwnAt.get(id) ?? -Infinity
    if (now - prev < OWN_COOLDOWN_MS) return
    lastOwnAt.set(id, now)
    play(id, options)
  }

  const playFrom = (
    id: SoundId,
    place: SpatialPoint,
    spatialChannel?: 'other-shot' | 'rock-break',
    baseHz?: number,
    pitchSpread = 0
  ) => {
    if (!isOn() || ear === undefined) return
    const spatial = spatialAt(ear, rightAxis, place)
    if (spatial.gain <= 0) return
    const now = clockNow()
    const prev = lastFromAt.get(id) ?? -Infinity
    if (now - prev < FROM_COOLDOWN_MS) return
    lastFromAt.set(id, now)
    if (spatialChannel !== undefined) {
      setSpatialPan(spatialChannel, spatial.pan)
    }
    const note =
      baseHz !== undefined && pitchSpread > 0
        ? jitterPitch(baseHz, pitchSpread, jitterRng)
        : undefined
    playSoftly(id, spatial.gain, note !== undefined ? { note } : undefined)
  }

  useEngineEvent('onCollision', (a, b, type) => {
    if (map.isOpen) return
    const { bullets, rocks, ships } = engine.state
    const bullet = bullets.get(a.id)
    if (type === 'bullet-rock') {
      const rock = rocks.get(b.id)
      if (rock == null || bullet == null) return
      const id = ROCK_BREAKS[rock.size]
      const baseHz = ROCK_BASE_HZ[id]
      if (isOwn(bullet)) {
        if (ear !== undefined) {
          setSpatialPan('rock-break', spatialAt(ear, rightAxis, rock).pan)
        }
        playOwn(id, {
          note: jitterPitch(baseHz, 0.06, jitterRng),
          velocity: jitterVelocity(1, jitterRng),
        })
      } else {
        playFrom(id, rock, 'rock-break', baseHz, 0.06)
      }
      return
    }

    const impactId = impactSoundForCollision(type)
    for (const { id } of [a, b]) {
      const ship = ships.get(id)
      if (ship == null) continue
      if (isOwn(ship)) {
        playOwn(impactId)
      } else if (bullet != null && isOwn(bullet)) {
        // A ship that the player shot down is worth a distinct plasma pop.
        playOwn('bullet-ship-pop')
      } else {
        playFrom('other-ship-destroyed', ship)
      }
    }
  })

  useEngineEvent('onPlayerRegenerated', (playerId) => {
    if (map.isOpen || !isOwn({ playerId }) || !isOn()) return
    play('player-respawn', { note: respawnNoteForKey(getActiveMusicKey()) })
  })

  useEngineEvent('onScoreChanged', (playerId, _score, delta) => {
    if (map.isOpen || !isOwn({ playerId }) || delta <= 0 || !isOn()) return
    const now = clockNow()
    if (now - lastScoreAt <= COMBO_RESET_MS) {
      comboStep = Math.min(9, comboStep + 1)
    } else {
      comboStep = 0
    }
    lastScoreAt = now
    const hz = pentatonicNoteForCombo(getActiveMusicKey(), comboStep)
    play('combo-chime', { note: hz, velocity: 0.72 })
  })

  // Shots and thrust have no engine event. Read them from the state before each picture, so that they are
  // heard when they are seen.
  const lastShots = new WeakMap<ShipState, number>()
  let lastNow = 0
  let lastWorld = engine.state.world
  let wasThrusting = false
  let wasOtherThrusting = false

  const stopEngines = () => {
    if (wasThrusting) {
      wasThrusting = false
      release('thruster')
    }
    if (wasOtherThrusting) {
      wasOtherThrusting = false
      release('other-thruster')
    }
    releaseEngines()
  }

  onPicture(() => {
    const { endedAt, mode, now, players, ships, world } = engine.state
    // The clock goes back when the overseer returns to a world, or comes to another one. The shots in the air are old then.
    const isBack = now < lastNow || world !== lastWorld
    if (isBack) {
      lastOwnAt.clear()
      lastFromAt.clear()
      comboStep = 0
      lastScoreAt = -Infinity
    }
    lastNow = now
    lastWorld = world

    const camRight = CAMERA_RIGHT.applyRotationQuaternion(view.rotation)
    rightAxis = { x: camRight.x, y: camRight.y, z: camRight.z }

    const shipId = players.get(DEFAULT_PLAYER_ID)?.shipId
    const ownShip = shipId == null ? undefined : ships.get(shipId)
    if (map.isOpen) ear = undefined
    else if (ownShip !== undefined) ear = { ...ownShip }
    else if (mode === 'overseer' || (endedAt !== null && mode === 'arena')) {
      ear = pointUnderCamera(view)
    }

    let isThrusting = false
    let isOtherThrusting = false
    for (const ship of ships.values()) {
      const { firedAt } = ship
      const hasFired = firedAt !== null && lastShots.get(ship) !== firedAt
      if (hasFired) lastShots.set(ship, firedAt)
      const isShot = hasFired && !isBack
      const thrusts = players.get(ship.playerId)?.thrustPressedAt != null

      if (isOwn(ship)) {
        if (isShot) {
          playOwn('shot', {
            note: jitterPitch(SHOT_BASE_HZ, 0.04, jitterRng),
            velocity: jitterVelocity(1, jitterRng),
          })
        }
        isThrusting = thrusts
      } else if (ear !== undefined) {
        if (isShot) {
          playFrom('other-shot', ship, 'other-shot', SHOT_BASE_HZ, 0.04)
        }
        isOtherThrusting ||= thrusts && isEngineNear(ear, ship)
      }
    }

    const wantThrust = isThrusting && isOn()
    if (wantThrust !== wasThrusting) {
      wasThrusting = wantThrust
      if (wantThrust) {
        playOwn('thruster-ignite')
        hold('thruster')
      } else {
        release('thruster')
      }
    }
    if (wantThrust && ownShip !== undefined) {
      const topSpeed = Math.max(1e-4, MAX_SPEED * world.stretch)
      const speedRatio = Math.min(
        1,
        ownShip.angularVelocity.length() / topSpeed
      )
      setThrusterCutoff(
        THRUSTER_MIN_HZ + speedRatio * (THRUSTER_MAX_HZ - THRUSTER_MIN_HZ)
      )
    }

    const wantOtherThrust = isOtherThrusting && isOn()
    if (wantOtherThrust !== wasOtherThrusting) {
      wasOtherThrusting = wantOtherThrust
      if (wantOtherThrust) hold('other-thruster')
      else release('other-thruster')
    }
  })

  // There are no pictures in a pause or out of view, so nothing above lets go of the engines then.
  const inView = useInView()
  createEffect(
    () => paused() || !inView() || !isOn(),
    (isSilent) => {
      if (isSilent) stopEngines()
    }
  )
  onCleanup(stopEngines)
}
