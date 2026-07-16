import {
  type ResolvedTrainingProfile,
  resolveRegisteredProfile,
} from '@heygrady/hexagonoids-demo'

export function getObserveProfile(
  name?: string
): ResolvedTrainingProfile | undefined {
  return resolveRegisteredProfile(name)
}
