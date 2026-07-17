import type { SerializedGenome } from '../../registries/algorithmRegistry.js'

export const SERIALIZED_ORGANISM_KIND = 'SerializedOrganism' as const
export const SERIALIZED_ORGANISM_VERSION = 1 as const

export interface SerializedPolicySchema {
  actionLayout: 'grouped-categorical' | 'paired-binary' | 'legacy-binary'
  actionOutputCount: number
  actionFactorSizes?: number[] | undefined
  valueOutputIndex?: number | undefined
}

type SerializedOrganismState = {
  generation?: number | undefined
  fitness?: number | undefined
  adjustedFitness?: number | undefined
}

export type SerializedOrganism = {
  __kind: typeof SERIALIZED_ORGANISM_KIND
  version: typeof SERIALIZED_ORGANISM_VERSION
  genome: SerializedGenome
  organismState?: SerializedOrganismState
  policySchema?: SerializedPolicySchema | undefined
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return value != null && typeof value === 'object'
}

const isPositiveInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0

const isPolicySchema = (value: unknown): value is SerializedPolicySchema => {
  if (!isRecord(value)) return false
  if (
    value.actionLayout !== 'grouped-categorical' &&
    value.actionLayout !== 'paired-binary' &&
    value.actionLayout !== 'legacy-binary'
  ) {
    return false
  }
  if (!isPositiveInteger(value.actionOutputCount)) return false
  if (
    value.valueOutputIndex != null &&
    (typeof value.valueOutputIndex !== 'number' ||
      !Number.isInteger(value.valueOutputIndex) ||
      value.valueOutputIndex < value.actionOutputCount)
  ) {
    return false
  }
  if (value.actionFactorSizes != null) {
    if (!Array.isArray(value.actionFactorSizes)) return false
    if (!value.actionFactorSizes.every(isPositiveInteger)) return false
    if (
      value.actionFactorSizes.reduce((sum, size) => sum + size, 0) !==
      value.actionOutputCount
    ) {
      return false
    }
  }
  if (
    value.actionLayout === 'grouped-categorical' &&
    (value.actionOutputCount !== 7 ||
      value.actionFactorSizes?.length !== 3 ||
      value.actionFactorSizes[0] !== 2 ||
      value.actionFactorSizes[1] !== 2 ||
      value.actionFactorSizes[2] !== 3)
  ) {
    return false
  }
  if (
    value.actionLayout === 'paired-binary' &&
    (value.actionOutputCount !== 8 ||
      value.actionFactorSizes?.length !== 4 ||
      value.actionFactorSizes.some((size) => size !== 2))
  ) {
    return false
  }
  if (
    value.actionLayout === 'legacy-binary' &&
    (value.actionOutputCount !== 4 || value.actionFactorSizes != null)
  ) {
    return false
  }
  return true
}

function activationGroupMatches(
  value: unknown,
  size: number,
  activation: string
): boolean {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    value[0] === size &&
    value[1] === activation
  )
}

/**
 * Read an explicit legacy output-activation layout when older artifacts do not
 * yet carry policySchema. Unknown layouts remain unknown rather than relying on
 * output count heuristics.
 */
export function resolveSerializedPolicySchema(
  value: SerializedOrganism
): SerializedPolicySchema | undefined {
  if (value.policySchema != null) return value.policySchema
  const genomeOptions = value.genome.genomeOptions
  if (!isRecord(genomeOptions)) return undefined
  const outputActivation = genomeOptions.outputActivation
  if (!Array.isArray(outputActivation)) return undefined

  if (
    outputActivation.length === 4 &&
    activationGroupMatches(outputActivation[0], 2, 'Softmax') &&
    activationGroupMatches(outputActivation[1], 2, 'Softmax') &&
    activationGroupMatches(outputActivation[2], 3, 'Softmax') &&
    activationGroupMatches(outputActivation[3], 1, 'Linear')
  ) {
    return {
      actionLayout: 'grouped-categorical',
      actionOutputCount: 7,
      actionFactorSizes: [2, 2, 3],
      valueOutputIndex: 7,
    }
  }

  if (
    outputActivation.length === 5 &&
    outputActivation
      .slice(0, 4)
      .every((group) => activationGroupMatches(group, 2, 'Softmax')) &&
    activationGroupMatches(outputActivation[4], 1, 'Linear')
  ) {
    return {
      actionLayout: 'paired-binary',
      actionOutputCount: 8,
      actionFactorSizes: [2, 2, 2, 2],
      valueOutputIndex: 8,
    }
  }

  return undefined
}

export const isSerializedOrganism = (
  value: unknown
): value is SerializedOrganism => {
  if (!isRecord(value)) {
    return false
  }
  if (value.__kind !== SERIALIZED_ORGANISM_KIND) {
    return false
  }
  if (value.version !== SERIALIZED_ORGANISM_VERSION) {
    return false
  }
  const genome = value.genome
  if (!isRecord(genome)) {
    return false
  }
  if (!isRecord(genome.config) || !isRecord(genome.state)) {
    return false
  }
  if (!('factoryOptions' in genome)) {
    return false
  }
  if (value.policySchema != null && !isPolicySchema(value.policySchema)) {
    return false
  }
  return true
}

export const assertSerializedOrganism: (
  value: unknown,
  pathname: string
) => asserts value is SerializedOrganism = (value, pathname) => {
  if (!isRecord(value)) {
    throw new Error(
      `Genome file "${pathname}" must contain a JSON object at the root.`
    )
  }
  if (value.__kind !== SERIALIZED_ORGANISM_KIND) {
    throw new Error(
      `Genome file "${pathname}" is missing required "__kind" marker.`
    )
  }
  if (value.version !== SERIALIZED_ORGANISM_VERSION) {
    throw new Error(`Genome file "${pathname}" has unsupported version.`)
  }
  const genome = value.genome
  if (!isRecord(genome)) {
    throw new Error(
      `Genome file "${pathname}" is missing required "genome" object.`
    )
  }
  if (!isRecord(genome.config)) {
    throw new Error(
      `Genome file "${pathname}" is missing required "genome.config" object.`
    )
  }
  if (!isRecord(genome.state)) {
    throw new Error(
      `Genome file "${pathname}" is missing required "genome.state" object.`
    )
  }
  if (!('factoryOptions' in genome)) {
    throw new Error(
      `Genome file "${pathname}" is missing required "genome.factoryOptions".`
    )
  }
  if (value.policySchema != null && !isPolicySchema(value.policySchema)) {
    throw new Error(
      `Genome file "${pathname}" has an invalid "policySchema" object.`
    )
  }
}

export const ensureSerializedOrganismMarker = (
  value: unknown,
  policySchema?: SerializedPolicySchema
): unknown => {
  if (!isRecord(value)) {
    return value
  }
  return {
    ...value,
    __kind: SERIALIZED_ORGANISM_KIND,
    version: SERIALIZED_ORGANISM_VERSION,
    ...(policySchema != null && { policySchema }),
  }
}
