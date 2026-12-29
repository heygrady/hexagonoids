import { type Component, createSignal } from 'solid-js'

import { generationsByCrew, resetPilots } from '../training/useArenaPilots'
import { BackRow } from './BackRow'
import { MenuRow, MenuSwitch, MenuWord } from './MenuRow'
import { MenuScreen } from './MenuScreen'
import { PILOT_SOURCES } from './settings'
import { useSettings } from './SettingsProvider'

export const PopulationScreen: Component = () => {
  const { settings, change } = useSettings()

  return (
    <MenuScreen title="Population">
      <div class="game-menu-rows">
        <MenuSwitch
          label="Evolution"
          on={settings().evolution}
          onChange={(evolution) => change({ evolution })}
        />
        <MenuWord
          label="Pilots"
          words={PILOT_SOURCES}
          value={settings().pilots}
          onChange={(pilots) => change({ pilots })}
        />
        <ResetRow />
        <BackRow />
      </div>
    </MenuScreen>
  )
}

const totalGenerations = (): number =>
  Object.values(generationsByCrew()).reduce((sum, n) => sum + n, 0)

/** All pilots start from nothing. They may have evolved for hours, so one key alone does not do that. */
const ResetRow: Component = () => {
  const [step, setStep] = createSignal<'ready' | 'sure' | 'done'>('ready')
  const choose = () => {
    if (step() === 'sure') void resetPilots()
    setStep(step() === 'ready' ? 'sure' : 'done')
  }
  const label = () => {
    const s = step()
    if (s === 'sure') return 'Press again to reset'
    if (s === 'done') return 'Population reset'
    const total = totalGenerations()
    if (total === 1) return 'Reset population (1 generation)'
    if (total > 1) return `Reset population (${total} generations)`
    return 'Reset population'
  }

  return (
    <MenuRow
      label={label()}
      onChoose={choose}
      // Somewhere else and back again, it asks again.
      onFocus={() => setStep('ready')}
    />
  )
}
