import {
  ROCK_LARGE_SIZE,
  ROCK_MEDIUM_SIZE,
  ROCK_SMALL_SIZE,
} from '@heygrady/hexagonoids-engine'
import { useGameState } from '@heygrady/hexagonoids-engine/solid'
import { createEffect, onCleanup } from 'solid-js'
import { onBeforeRender } from '../../solid-babylon/hooks/onBeforeRender'
import { useSceneStore } from '../../solid-babylon/hooks/useScene'
import { DEFAULT_PLAYER_ID } from '../constants'
import { useEngineEvent } from '../engine/EngineProvider'
import { hold, play, release } from './gameAudio'

const ROCK_BREAKS = {
  [ROCK_LARGE_SIZE]: 'rock-break-large',
  [ROCK_MEDIUM_SIZE]: 'rock-break-medium',
  [ROCK_SMALL_SIZE]: 'rock-break-small',
} as const

/** Plays sounds as things happen in the game. */
export function useGameSounds(paused: () => boolean): void {
  const engine = useGameState()

  useEngineEvent('onCollision', (_a, b, type) => {
    if (type !== 'bullet-rock') return
    const rock = engine.state.rocks.get(b.id)
    if (rock != null) play(ROCK_BREAKS[rock.size])
  })
  useEngineEvent('onPlayerDied', () => play('ship-destroyed'))

  // Shots and thrust have no engine event. Read them from the state on every
  // frame, the way EntityVisualSync reads the flame.
  let lastFiredAt: number | null = null
  onBeforeRender(() => {
    const { players, ships } = engine.state
    const player = players.get(DEFAULT_PLAYER_ID)
    const ship = player?.shipId != null ? ships.get(player.shipId) : undefined

    const firedAt = ship?.firedAt ?? null
    if (firedAt !== lastFiredAt && firedAt !== null) play('shot')
    lastFiredAt = firedAt

    const thrusting = ship != null && player?.thrustPressedAt != null
    if (thrusting && !paused()) hold('thruster')
    else release('thruster')
  })

  // A hidden tab draws no frames, so a pause cannot wait for the next one.
  createEffect(
    () => paused(),
    (isPaused) => {
      if (isPaused) release('thruster')
    }
  )

  // The game also stops when it is scrolled out of view, and then draws no frames.
  const [$scene] = useSceneStore()
  onCleanup(
    $scene.listen(({ running }) => {
      if (!running) release('thruster')
    })
  )
  onCleanup(() => release('thruster'))
}
