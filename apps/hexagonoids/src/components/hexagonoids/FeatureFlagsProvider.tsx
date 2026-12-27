import type { JSX } from '@solidjs/web'
import {
  type Accessor,
  type Component,
  createContext,
  createMemo,
  useContext,
} from 'solid-js'

import { APPROVED, type FeatureFlags } from '../../features'

const FeatureFlagsContext = createContext<Accessor<FeatureFlags>>(
  () => APPROVED
)

export interface FeatureFlagsProviderProps {
  flags: FeatureFlags
  children: JSX.Element
}

/** Provides preview feature flags from `/feature/<name>/` (or `APPROVED` on `/`). */
export const FeatureFlagsProvider: Component<FeatureFlagsProviderProps> = (
  props
) => {
  const flags = createMemo(() => props.flags)
  return (
    <FeatureFlagsContext value={flags}>{props.children}</FeatureFlagsContext>
  )
}

export function useFeatureFlags(): Accessor<FeatureFlags> {
  return useContext(FeatureFlagsContext)
}
