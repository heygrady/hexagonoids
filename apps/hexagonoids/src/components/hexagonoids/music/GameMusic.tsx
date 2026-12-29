import type { WorldId } from '@heygrady/hexagonoids-engine'
import { Destination } from '@heygrady/solid-tone/components'
import { useUpstream } from '@heygrady/solid-tone/primitives'
import type { MusicCue } from '@heygrady/tone-session'
import {
  type StingerKind,
  StingerPlayer,
} from '@heygrady/tone-session/stingers'
import {
  type Component,
  createEffect,
  createMemo,
  createSignal,
  Errored,
  lazy,
  Loading,
  onCleanup,
  Show,
  untrack,
} from 'solid-js'

import { useGameScreen } from '../menu/GameScreenProvider'
import type { Phase, SubScreen } from '../menu/screenState'
import { musicVolumeDb } from '../menu/settings'
import { useSettings } from '../menu/SettingsProvider'
import { play } from '../sound/gameAudio'
import { respawnNoteForKey, setActiveMusicKey } from '../sound/soundUtils'
import { MusicRoom } from './MusicRoom'
import { useMusicDirector } from './useMoods'

const Song = lazy(() => import('./Song'))

const STINGER_TRIM_DB = -4
const STINGER_COOLDOWNS = {
  victory: 2500,
  levelUp: 2500,
  pickup: 2500,
  danger: 2500,
  death: 2500,
}

const isDangerCue = (cue: MusicCue | undefined): boolean =>
  cue === 'peak' || cue === 'tension'

/** Whether the tab is in front. */
function createTabInFront() {
  const [isInFront, setInFront] = createSignal(!document.hidden)
  const look = () => setInFront(!document.hidden)
  document.addEventListener('visibilitychange', look)
  onCleanup(() => document.removeEventListener('visibilitychange', look))
  return isInFront
}

/** Bridges game phase, cue, and world transitions into `@heygrady/tone-session/stingers`. */
const GameStingers: Component<{
  playing: boolean
  activeKey: string
  cue: MusicCue
  worldId: WorldId
  tempo: number
  volume: number
}> = (props) => {
  const { screen } = useGameScreen()
  const [trigger, setTrigger] = createSignal<
    { readonly kind: StingerKind; readonly id: number } | undefined
  >(undefined)
  let nextId = 0

  const fire = (kind: StingerKind) => {
    const canPlay = untrack(
      () => props.playing && Number.isFinite(props.volume)
    )
    if (!canPlay) return
    nextId += 1
    setTrigger({ kind, id: nextId })
  }

  let prevPhase: Phase | undefined
  createEffect(
    () => screen().phase,
    (phase) => {
      const before = prevPhase
      prevPhase = phase
      if (before === undefined || before === phase) return
      if (phase === 'playing' && (before === 'title' || before === 'over')) {
        fire('levelUp')
      } else if (phase === 'over') {
        fire('death')
      }
    }
  )

  let prevSub: SubScreen | null | undefined
  createEffect(
    () => screen().sub,
    (sub) => {
      const before = prevSub
      prevSub = sub
      if (before === undefined || before === sub) return
      if (sub === 'initials') {
        fire('victory')
      }
    }
  )

  let prevCue: MusicCue | undefined
  createEffect(
    () => props.cue,
    (cue) => {
      const before = prevCue
      prevCue = cue
      if (before === undefined || before === cue) return
      if (
        isDangerCue(cue) &&
        !isDangerCue(before) &&
        untrack(() => screen().phase === 'playing')
      ) {
        fire('danger')
      }
    }
  )

  let prevWorld: WorldId | undefined
  createEffect(
    () => props.worldId,
    (worldId) => {
      const before = prevWorld
      prevWorld = worldId
      if (before === undefined || before === worldId) return
      const canPlay = untrack(
        () => props.playing && Number.isFinite(props.volume)
      )
      if (!canPlay) return
      play('world-warp', {
        note: respawnNoteForKey(untrack(() => props.activeKey)),
      })
    }
  )

  const stingerVolume = () =>
    props.playing && Number.isFinite(props.volume)
      ? props.volume + STINGER_TRIM_DB
      : -Infinity

  return (
    <StingerPlayer
      musicalKey={props.activeKey}
      trigger={trigger()}
      volume={stingerVolume()}
      cooldowns={STINGER_COOLDOWNS}
      beatQuantize={true}
      tempo={props.tempo}
    />
  )
}

/**
 * One piece of music behind the menus and all games. It loads when it is wanted for the first time, and from then on it only stops
 * and goes on. So a new round or a new game changes nothing about it.
 *
 * It has a way of its own to the speakers. The sounds of the game go through a limiter, which would push them down whenever
 * music goes through it as well.
 */
export const GameMusic: Component = () => {
  const { paused } = useGameScreen()
  const { settings } = useSettings()
  const director = useMusicDirector()
  const isInFront = createTabInFront()
  const isPlaying = () =>
    settings().music && settings().musicVolume > 0 && isInFront()
  const isLoaded = createMemo((before?: boolean) => before || isPlaying())
  const sounds = useUpstream()
  const [activeKey, setActiveKey] = createSignal('A minor')
  const [activeTempo, setActiveTempo] = createSignal(120)

  createEffect(() => activeKey(), setActiveMusicKey)

  return (
    <Errored fallback={(error) => <Failed error={error()} />}>
      <Show when={isLoaded()}>
        <Destination>
          <MusicRoom sounds={sounds} paused={paused()}>
            <Loading>
              <Song
                playing={isPlaying()}
                moods={director.moods()}
                cue={director.cue()}
                track={director.track()}
                transitionStyle={director.transitionStyle()}
                seed={director.seed}
                volume={musicVolumeDb(settings().musicVolume)}
                onKeyChange={setActiveKey}
                onTempoChange={setActiveTempo}
              />
            </Loading>
            <GameStingers
              playing={isPlaying()}
              activeKey={activeKey()}
              cue={director.cue()}
              worldId={director.worldId()}
              tempo={activeTempo()}
              volume={musicVolumeDb(settings().musicVolume)}
            />
          </MusicRoom>
        </Destination>
      </Show>
    </Errored>
  )
}

/** The sounds of the game go on without it. */
const Failed: Component<{ error: unknown }> = (props) => {
  createEffect(
    () => props.error,
    (error) => console.warn('Playing without music:', error)
  )
  return null
}
