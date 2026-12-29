import type { Component } from 'solid-js'

import { BackRow } from './BackRow'
import { useGameScreen } from './GameScreenProvider'
import { MenuNumber, MenuRow, MenuSwitch } from './MenuRow'
import { MenuScreen } from './MenuScreen'
import { FEWEST_VOLUME, MOST_VOLUME } from './settings'
import { useSettings } from './SettingsProvider'

export const SettingsScreen: Component = () => {
  const { screen, send } = useGameScreen()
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
        <MenuRow
          label="Population"
          focusFirst={screen().from === 'population'}
          onChoose={() => send({ type: 'open', sub: 'population' })}
        />
        <BackRow />
      </div>
    </MenuScreen>
  )
}
