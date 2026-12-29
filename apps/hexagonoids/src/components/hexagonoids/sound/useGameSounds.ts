import {
  ROCK_LARGE_SIZE,
  ROCK_MEDIUM_SIZE,
  ROCK_SMALL_SIZE,
  type ShipState,
  type SpatialPoint,
} from '@heygrady/hexagonoids-engine'
import { createEffect, onCleanup } from 'solid-js'

import { useInView } from '../canvas/GameCanvas'
import { DEFAULT_PLAYER_ID } from '../constants'
import { useEngine, useEngineEvent } from '../engine/EngineProvider'
import { onPicture, useFrame } from '../engine/FrameProvider'
import { pointUnderCamera } from '../frame/view'
import { hold, play, playSoftly, release, type SoundId } from './gameAudio'
import { isEngineNear, loudnessAt } from './loudness'

const ROCK_BREAKS = {
  [ROCK_LARGE_SIZE]: 'rock-break-large',
  [ROCK_MEDIUM_SIZE]: 'rock-break-medium',
  [ROCK_SMALL_SIZE]: 'rock-break-small',
} as const

const isOwn = ({ playerId }: { playerId: string }) =>
  playerId === DEFAULT_PLAYER_ID

const releaseEngines = () => {
  release('thruster')
  release('other-thruster')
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

  const playOwn = (id: SoundId) => {
    if (isOn()) play(id)
  }
  const FROM_COOLDOWN_MS = 35
  const lastFromAt = new Map<SoundId, number>()
  const playFrom = (id: SoundId, place: SpatialPoint) => {
    const loudness = ear === undefined ? 0 : loudnessAt(ear, place)
    if (!isOn() || loudness <= 0) return
    const now = performance.now()
    const prev = lastFromAt.get(id) ?? -Infinity
    if (now - prev < FROM_COOLDOWN_MS) return
    lastFromAt.set(id, now)
    playSoftly(id, loudness)
  }

  useEngineEvent('onCollision', (a, b, type) => {
    if (map.isOpen) return
    const { bullets, rocks, ships } = engine.state
    const bullet = bullets.get(a.id)
    if (type === 'bullet-rock') {
      const rock = rocks.get(b.id)
      if (rock == null || bullet == null) return
      const id = ROCK_BREAKS[rock.size]
      if (isOwn(bullet)) playOwn(id)
      else playFrom(id, rock)
      return
    }

    for (const { id } of [a, b]) {
      const ship = ships.get(id)
      if (ship == null) continue
      if (isOwn(ship)) playOwn('ship-destroyed')
      // A ship that the player shot down is worth a bang.
      else if (bullet != null && isOwn(bullet)) {
        playOwn('other-ship-destroyed')
      } else playFrom('other-ship-destroyed', ship)
    }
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
    lastNow = now
    lastWorld = world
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
        if (isShot) playOwn('shot')
        isThrusting = thrusts
      } else if (ear !== undefined) {
        if (isShot) playFrom('other-shot', ship)
        isOtherThrusting ||= thrusts && isEngineNear(ear, ship)
      }
    }

    const wantThrust = isThrusting && isOn()
    if (wantThrust !== wasThrusting) {
      wasThrusting = wantThrust
      if (wantThrust) hold('thruster')
      else release('thruster')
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
