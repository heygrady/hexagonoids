import {
  type AnalysisOptions,
  analyzeGenome,
  applyScoringMethods,
} from './analyzeGenome.js'
import type { GenomeBehavior, ScoringMethod } from './types.js'

export interface AnalyzeGenomesOptions extends AnalysisOptions {
  genomePaths: string[]
  scoringMethods?: Record<string, ScoringMethod> | undefined
  onProgress?: (completed: number, total: number) => void
}

/** Analyzes saved genomes one after the other, in this thread. */
export function analyzeGenomes({
  genomePaths,
  scoringMethods,
  onProgress,
  ...options
}: AnalyzeGenomesOptions): GenomeBehavior[] {
  return genomePaths.map((pathname, index) => {
    const analysis = analyzeGenome(pathname, index, options)
    onProgress?.(index + 1, genomePaths.length)
    return applyScoringMethods(analysis, scoringMethods)
  })
}
