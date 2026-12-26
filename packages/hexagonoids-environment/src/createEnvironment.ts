import type { EnvironmentFactory } from '@neat-evolution/environment'

import {
  HexagonoidsEnvironment,
  type HexagonoidsEnvironmentConfig,
} from './HexagonoidsEnvironment.js'

export const createEnvironment: EnvironmentFactory<
  Partial<HexagonoidsEnvironmentConfig> | undefined
> = (options) => new HexagonoidsEnvironment(options)
