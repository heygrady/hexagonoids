import type { JSX } from '@solidjs/web'
import {
  type Accessor,
  createContext,
  createSignal,
  useContext,
} from 'solid-js'

import { type GameSettings, loadSettings, saveSettings } from './settings'

export interface SettingsContextValue {
  settings: Accessor<GameSettings>
  change: (changes: Partial<GameSettings>) => void
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

export const useSettings = (): SettingsContextValue => {
  const settings = useContext(SettingsContext)
  if (settings == null) {
    throw new Error('useSettings: must be inside SettingsProvider')
  }
  return settings
}

export function SettingsProvider(props: { children: JSX.Element }) {
  const [settings, setSettings] = createSignal(loadSettings())
  const value: SettingsContextValue = {
    settings,
    change: (changes) => {
      const next = { ...settings(), ...changes }
      setSettings(next)
      saveSettings(next)
    },
  }

  return <SettingsContext value={value}>{props.children}</SettingsContext>
}
