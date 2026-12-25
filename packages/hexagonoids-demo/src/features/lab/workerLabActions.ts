import { createMessage } from '@neat-evolution/worker-runtime'

import type { AnalysisOptions, GenomeAnalysis } from './analyzeGenome.js'

export const analyze = createMessage<
  { pathname: string; index: number; options: AnalysisOptions },
  GenomeAnalysis
>('ANALYZE_GENOME')
