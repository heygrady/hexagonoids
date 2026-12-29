import { type Component, createSignal } from 'solid-js'

import { resetPilots } from '../training/useArenaPilots'
import { BackRow } from './BackRow'
import { MenuNumber, MenuRow, MenuSwitch } from './MenuRow'
import { MenuScreen } from './MenuScreen'
import { FEWEST_VOLUME, MOST_VOLUME } from './settings'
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
        <MenuNumber
          label="Sound volume"
          value={settings().soundVolume}
          lowest={FEWEST_VOLUME}
          highest={MOST_VOLUME}
          onChange={(soundVolume) => change({ soundVolume })}
        />
        <MenuSwitch
          label="Music"
          on={settings().music}
          onChange={(music) => change({ music })}
        />
        <MenuNumber
          label="Music volume"
          value={settings().musicVolume}
          lowest={FEWEST_VOLUME}
          highest={MOST_VOLUME}
          onChange={(musicVolume) => change({ musicVolume })}
        />
        <MenuSwitch
          label="Metered fire"
          on={settings().meteredFire}
          onChange={(meteredFire) => change({ meteredFire })}
        />
        <ResetRow />
        <BackRow />
      </div>
    </MenuScreen>
  )
}

const RESET_LABELS = {
  ready: 'Reset population',
  sure: 'Press again to reset',
  done: 'Population reset',
}

/** All pilots start from nothing. They may have evolved for hours, so one key alone does not do that. */
const ResetRow: Component = () => {
  const [step, setStep] = createSignal<keyof typeof RESET_LABELS>('ready')
  const choose = () => {
    if (step() === 'sure') void resetPilots()
    setStep(step() === 'ready' ? 'sure' : 'done')
  }

  return (
    <MenuRow
      label={RESET_LABELS[step()]}
      onChoose={choose}
      // Somewhere else and back again, it asks again.
      onFocus={() => setStep('ready')}
    />
  )
}
