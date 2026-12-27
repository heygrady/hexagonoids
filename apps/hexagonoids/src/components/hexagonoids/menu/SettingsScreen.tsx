import { type Component, createSignal } from 'solid-js'

import { clearPilots } from '../training/useArenaPilots'
import { BackRow } from './BackRow'
import { MenuRow, MenuSwitch } from './MenuRow'
import { MenuScreen } from './MenuScreen'
import { useSettings } from './SettingsProvider'

export const SettingsScreen: Component = () => {
  const { settings, change } = useSettings()

  return (
    <MenuScreen title="Settings">
      <div class="game-menu-rows">
        <MenuSwitch
          label="Sound"
          on={settings().sound}
          onChange={(sound) => change({ sound })}
        />
        <ClearRow />
        <BackRow />
      </div>
    </MenuScreen>
  )
}

const CLEAR_LABELS = {
  ready: 'Clear population',
  sure: 'Press again to clear',
  done: 'Population cleared',
}

/** Forgets the pilots of the arena. They may have evolved for hours, so one key alone does not. */
const ClearRow: Component = () => {
  const [step, setStep] = createSignal<keyof typeof CLEAR_LABELS>('ready')
  const choose = () => {
    if (step() === 'sure') void clearPilots()
    setStep(step() === 'ready' ? 'sure' : 'done')
  }

  return (
    <MenuRow
      label={CLEAR_LABELS[step()]}
      onChoose={choose}
      // Somewhere else and back again, it asks again.
      onFocus={() => setStep('ready')}
    />
  )
}
