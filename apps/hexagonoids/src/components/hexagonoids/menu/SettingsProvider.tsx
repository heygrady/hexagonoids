import {
  type Accessor,
  createContext,
  createSignal,
  type JSX,
  useContext,
} from 'solid-js'

import { loadSettings, saveSettings } from './settings'

export interface SettingsContextValue {
  soundOn: Accessor<boolean>
  setSoundOn: (on: boolean) => void
}

const SettingsContext = createContext<SettingsContextValue>()

export const useSettings = (): SettingsContextValue => {
  const settings = useContext(SettingsContext)
  if (settings == null) {
    throw new Error('useSettings: must be inside SettingsProvider')
  }
  return settings
}

export function SettingsProvider(props: { children: JSX.Element }) {
  const [soundOn, setSoundOn] = createSignal(loadSettings().sound)
  const value: SettingsContextValue = {
    soundOn,
    setSoundOn: (on) => {
      setSoundOn(on)
      saveSettings({ sound: on })
    },
  }

  return (
    <SettingsContext.Provider value={value}>
      {props.children}
    </SettingsContext.Provider>
  )
}
