import {
  ROCK_LARGE_SIZE,
  ROCK_MEDIUM_SIZE,
  ROCK_SMALL_SIZE,
  type ShipState,
  type SpatialPoint,
} from '@heygrady/hexagonoids-engine'
import { useGameState } from '@heygrady/hexagonoids-engine/solid'
import { createEffect, onCleanup } from 'solid-js'
import { onBeforeRender } from '../../solid-babylon/hooks/onBeforeRender'
import { useSceneStore } from '../../solid-babylon/hooks/useScene'
import { DEFAULT_PLAYER_ID } from '../constants'
import { useEngineEvent } from '../engine/EngineProvider'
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
 * Plays sounds as things happen in the game. What the player does is loud. What other ships do is quiet, and
 * nothing is heard of ships that are far away.
 */
export function useGameSounds(paused: () => boolean): void {
  const engine = useGameState()
  /** Where the player's ship is, or was until it crashed. */
  let ear: SpatialPoint | undefined

  const playFrom = (id: SoundId, place: SpatialPoint) => {
    const loudness = ear === undefined ? 0 : loudnessAt(ear, place)
    if (loudness > 0) playSoftly(id, loudness)
  }

  useEngineEvent('onCollision', (a, b, type) => {
    const { bullets, rocks, ships } = engine.state
    const bullet = bullets.get(a.id)
    if (type === 'bullet-rock') {
      const rock = rocks.get(b.id)
      if (rock == null || bullet == null) return
      const id = ROCK_BREAKS[rock.size]
      if (isOwn(bullet)) play(id)
      else playFrom(id, rock)
      return
    }

    for (const { id } of [a, b]) {
      const ship = ships.get(id)
      if (ship == null) continue
      if (isOwn(ship)) play('ship-destroyed')
      // A ship that the player shot down is worth a bang.
      else if (bullet != null && isOwn(bullet)) play('other-ship-destroyed')
      else playFrom('other-ship-destroyed', ship)
    }
  })

  // Shots and thrust have no engine event. Read them from the state on every
  // frame, the way EntityVisualSync reads the flame.
  const lastShots = new WeakMap<ShipState, number>()
  onBeforeRender(() => {
    const { players, ships } = engine.state
    const shipId = players.get(DEFAULT_PLAYER_ID)?.shipId
    const ownShip = shipId == null ? undefined : ships.get(shipId)
    if (ownShip !== undefined) ear = { ...ownShip }

    let isThrusting = false
    let isOtherThrusting = false
    for (const ship of ships.values()) {
      const { firedAt } = ship
      const hasFired = firedAt !== null && lastShots.get(ship) !== firedAt
      if (hasFired) lastShots.set(ship, firedAt)
      const thrusts = players.get(ship.playerId)?.thrustPressedAt != null

      if (isOwn(ship)) {
        if (hasFired) play('shot')
        isThrusting = thrusts
      } else if (ear !== undefined) {
        if (hasFired) playFrom('other-shot', ship)
        isOtherThrusting ||= thrusts && isEngineNear(ear, ship)
      }
    }

    if (isThrusting && !paused()) hold('thruster')
    else release('thruster')
    if (isOtherThrusting && !paused()) hold('other-thruster')
    else release('other-thruster')
  })

  // A hidden tab draws no frames, so a pause cannot wait for the next one.
  createEffect(
    () => paused(),
    (isPaused) => {
      if (isPaused) releaseEngines()
    }
  )

  // The game also stops when it is scrolled out of view, and then draws no frames.
  const [$scene] = useSceneStore()
  onCleanup(
    $scene.listen(({ running }) => {
      if (!running) releaseEngines()
    })
  )
  onCleanup(releaseEngines)
}
