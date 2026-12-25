import type { Component } from 'solid-js'

import { BackRow } from './BackRow'
import { MenuSwitch } from './MenuRow'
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
        <BackRow />
      </div>
    </MenuScreen>
  )
}
