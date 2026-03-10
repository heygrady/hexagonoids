import { spawn } from 'node:child_process'
import {
  cpus,
  totalmem,
} from 'node:os'
import {
  mkdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { performance } from 'node:perf_hooks'

const __dirname = dirname(fileURLToPath(import.meta.url))
const packageRoot = resolve(__dirname, '..')
const defaultRepoRoot = resolve(packageRoot, '..', '..')

function parseArgs(argv) {
  const separatorIndex = argv.indexOf('--')
  const ownArgs =
    separatorIndex >= 0 ? argv.slice(0, separatorIndex) : [...argv]
  const trainArgs = separatorIndex >= 0 ? argv.slice(separatorIndex + 1) : []

  const options = {
    currentRepo: defaultRepoRoot,
    baselineRepo: '',
    outputDir: resolve(
      packageRoot,
      '.artifacts/performance-comparison/hexagonoids-linked/latest'
    ),
    runs: 5,
    seedPrefix: 'hex-eval-ab',
    method: '',
    skipBuild: false,
    memorySampleMs: 250,
    currentLabel: 'Current',
    baselineLabel: 'Baseline',
    trainArgs,
  }

  for (let i = 0; i < ownArgs.length; i++) {
    const arg = ownArgs[i]
    const next = ownArgs[i + 1]
    if (arg === '--current-repo' && next) {
      options.currentRepo = resolve(next)
      i += 1
    } else if (arg === '--baseline-repo' && next) {
      options.baselineRepo = resolve(next)
      i += 1
    } else if (arg === '--output-dir' && next) {
      options.outputDir = resolve(next)
      i += 1
    } else if (arg === '--runs' && next) {
      options.runs = Number(next)
      i += 1
    } else if (arg === '--seed-prefix' && next) {
      options.seedPrefix = next
      i += 1
    } else if (arg === '--method' && next) {
      options.method = next
      i += 1
    } else if (arg === '--memory-sample-ms' && next) {
      options.memorySampleMs = Number(next)
      i += 1
    } else if (arg === '--skip-build') {
      options.skipBuild = true
    } else if (arg === '--current-label' && next) {
      options.currentLabel = next
      i += 1
    } else if (arg === '--baseline-label' && next) {
      options.baselineLabel = next
      i += 1
    }
  }

  if (!options.baselineRepo) {
    throw new Error('Missing required --baseline-repo')
  }
  if (!Number.isInteger(options.runs) || options.runs <= 0) {
    throw new Error('--runs must be a positive integer')
  }
  if (!Number.isFinite(options.memorySampleMs) || options.memorySampleMs <= 0) {
    throw new Error('--memory-sample-ms must be > 0')
  }

  return options
}

function formatSeed(seedPrefix, runIndex) {
  return `${seedPrefix}-${String(runIndex + 1).padStart(3, '0')}`
}

function mean(values) {
  if (values.length === 0) return null
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function median(values) {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  if (sorted.length % 2 === 0) {
    return (sorted[middle - 1] + sorted[middle]) / 2
  }
  return sorted[middle]
}

function trimmedMean(values, trimRatio = 0.1) {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const trimCount = Math.floor(sorted.length * trimRatio)
  const trimmed = sorted.slice(trimCount, sorted.length - trimCount)
  return mean(trimmed.length > 0 ? trimmed : sorted)
}

function percentDelta(currentValue, baselineValue, smallerIsBetter = true) {
  if (
    currentValue == null ||
    baselineValue == null ||
    baselineValue === 0 ||
    !Number.isFinite(currentValue) ||
    !Number.isFinite(baselineValue)
  ) {
    return null
  }

  const raw = smallerIsBetter
    ? ((baselineValue - currentValue) / baselineValue) * 100
    : ((currentValue - baselineValue) / baselineValue) * 100
  return raw
}

function formatNumber(value, digits = 3) {
  return value == null ? 'n/a' : value.toFixed(digits)
}

function formatPercent(value) {
  return value == null ? 'n/a' : `${value >= 0 ? '+' : ''}${value.toFixed(3)}%`
}

async function runCommand(command, args, options) {
  return await new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(command, args, options)
    let stdout = ''
    let stderr = ''
    child.stdout?.on('data', (chunk) => {
      stdout += chunk.toString()
    })
    child.stderr?.on('data', (chunk) => {
      stderr += chunk.toString()
    })
    child.on('error', rejectPromise)
    child.on('close', (code) => {
      resolvePromise({
        code: code ?? 1,
        stdout,
        stderr,
      })
    })
  })
}

async function sampleRssKb(pid) {
  const result = await runCommand('ps', ['-o', 'rss=', '-p', String(pid)], {
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  if (result.code !== 0) return null
  const parsed = Number(result.stdout.trim())
  return Number.isFinite(parsed) ? parsed : null
}

async function buildRepo(repoRoot) {
  const result = await runCommand(
    'yarn',
    ['turbo', 'run', 'build', '--filter=@heygrady/hexagonoids-demo...'],
    {
      cwd: repoRoot,
      env: {
        ...process.env,
        NODE_OPTIONS: '--preserve-symlinks',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  )
  if (result.code !== 0) {
    throw new Error(
      `Build failed for ${repoRoot}\n${result.stdout}\n${result.stderr}`
    )
  }
}

function parseMetric(output, label) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = output.match(new RegExp(`^${escaped}:\\s+(-?\\d+(?:\\.\\d+)?)$`, 'm'))
  return match ? Number(match[1]) : null
}

function parsePathMetric(output, label) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = output.match(new RegExp(`^${escaped}:\\s+(.+)$`, 'm'))
  return match?.[1]?.trim() ?? null
}

async function parseGenerationCount(generationsLogPath) {
  if (!generationsLogPath) return null
  try {
    const content = await readFile(generationsLogPath, 'utf8')
    const lines = content
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
    if (lines.length === 0) return 0
    const last = JSON.parse(lines[lines.length - 1])
    return typeof last.generation === 'number' ? last.generation + 1 : lines.length
  } catch {
    return null
  }
}

async function runTrainPair({
  label,
  repoRoot,
  method,
  seed,
  runDir,
  memorySampleMs,
  trainArgs,
}) {
  await rm(runDir, { recursive: true, force: true })
  await mkdir(runDir, { recursive: true })

  const args = [
    'workspace',
    '@heygrady/hexagonoids-demo',
    'demo',
    'train',
    ...trainArgs,
    '--baseSeed',
    seed,
    '--outputDir',
    runDir,
  ]
  if (method) {
    args.push('--method', method)
  }

  const startedAt = performance.now()
  const child = spawn('yarn', args, {
    cwd: repoRoot,
    env: {
      ...process.env,
      NODE_OPTIONS: '--preserve-symlinks',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  let stdout = ''
  let stderr = ''
  let peakRssKb = 0
  const heartbeatStartedAt = Date.now()

  child.stdout?.on('data', (chunk) => {
    const text = chunk.toString()
    stdout += text
    process.stdout.write(
      text
        .split(/(?<=\n)/)
        .filter(Boolean)
        .map((line) => `[${label}] ${line}`)
        .join('')
    )
  })
  child.stderr?.on('data', (chunk) => {
    const text = chunk.toString()
    stderr += text
    process.stderr.write(
      text
        .split(/(?<=\n)/)
        .filter(Boolean)
        .map((line) => `[${label}] ${line}`)
        .join('')
    )
  })

  const interval = setInterval(async () => {
    const rssKb = await sampleRssKb(child.pid)
    if (rssKb != null && rssKb > peakRssKb) {
      peakRssKb = rssKb
    }
  }, memorySampleMs)

  const heartbeat = setInterval(() => {
    const elapsedSeconds = Math.round((Date.now() - heartbeatStartedAt) / 1000)
    const peakRssMb =
      peakRssKb > 0 ? ` peakRSS=${(peakRssKb / 1024).toFixed(1)}MB` : ''
    console.log(`[${label}] still running... ${elapsedSeconds}s${peakRssMb}`)
  }, 5000)

  const exitCode = await new Promise((resolvePromise, rejectPromise) => {
    child.on('error', rejectPromise)
    child.on('close', (code) => resolvePromise(code ?? 1))
  })

  clearInterval(interval)
  clearInterval(heartbeat)
  const finalRssKb = await sampleRssKb(child.pid)
  if (finalRssKb != null && finalRssKb > peakRssKb) {
    peakRssKb = finalRssKb
  }

  const elapsedMs = performance.now() - startedAt
  const combinedOutput = `${stdout}\n${stderr}`

  await writeFile(join(runDir, 'stdout.log'), stdout, 'utf8')
  await writeFile(join(runDir, 'stderr.log'), stderr, 'utf8')

  if (exitCode !== 0) {
    throw new Error(
      `${label} failed in ${repoRoot}\n${combinedOutput}`
    )
  }

  const generationsLogPath = parsePathMetric(combinedOutput, 'Generations Log')
  const result = {
    label,
    repoRoot,
    seed,
    runDir,
    elapsedMs,
    peakRssMb: peakRssKb / 1024,
    bestFitness: parseMetric(combinedOutput, 'Best Fitness'),
    populationMean: parseMetric(combinedOutput, 'Population Mean'),
    populationMedian: parseMetric(combinedOutput, 'Population Median'),
    bestFilePath: parsePathMetric(combinedOutput, 'Best File'),
    generationsLogPath,
    generationCount: await parseGenerationCount(generationsLogPath),
  }

  await writeFile(
    join(runDir, 'result.json'),
    `${JSON.stringify(result, null, 2)}\n`,
    'utf8'
  )

  return result
}

function summarizeMetric(rows, key) {
  const values = rows
    .map((row) => row[key])
    .filter((value) => typeof value === 'number' && Number.isFinite(value))
  return {
    mean: mean(values),
    median: median(values),
    trimmedMean: trimmedMean(values),
  }
}

function createMethodSummary(currentRows, baselineRows) {
  const currentElapsed = summarizeMetric(currentRows, 'elapsedMs')
  const baselineElapsed = summarizeMetric(baselineRows, 'elapsedMs')
  const currentPeakRss = summarizeMetric(currentRows, 'peakRssMb')
  const baselinePeakRss = summarizeMetric(baselineRows, 'peakRssMb')
  const currentBestFitness = summarizeMetric(currentRows, 'bestFitness')
  const baselineBestFitness = summarizeMetric(baselineRows, 'bestFitness')
  const currentGenerationCount = summarizeMetric(currentRows, 'generationCount')
  const baselineGenerationCount = summarizeMetric(
    baselineRows,
    'generationCount'
  )

  return {
    elapsedMs: {
      current: currentElapsed,
      baseline: baselineElapsed,
      deltas: {
        mean: percentDelta(currentElapsed.mean, baselineElapsed.mean, true),
        median: percentDelta(
          currentElapsed.median,
          baselineElapsed.median,
          true
        ),
        trimmedMean: percentDelta(
          currentElapsed.trimmedMean,
          baselineElapsed.trimmedMean,
          true
        ),
      },
    },
    peakRssMb: {
      current: currentPeakRss,
      baseline: baselinePeakRss,
      deltas: {
        mean: percentDelta(currentPeakRss.mean, baselinePeakRss.mean, true),
        median: percentDelta(
          currentPeakRss.median,
          baselinePeakRss.median,
          true
        ),
        trimmedMean: percentDelta(
          currentPeakRss.trimmedMean,
          baselinePeakRss.trimmedMean,
          true
        ),
      },
    },
    bestFitness: {
      current: currentBestFitness,
      baseline: baselineBestFitness,
      deltas: {
        mean: percentDelta(
          currentBestFitness.mean,
          baselineBestFitness.mean,
          false
        ),
        median: percentDelta(
          currentBestFitness.median,
          baselineBestFitness.median,
          false
        ),
        trimmedMean: percentDelta(
          currentBestFitness.trimmedMean,
          baselineBestFitness.trimmedMean,
          false
        ),
      },
    },
    generationCount: {
      current: currentGenerationCount,
      baseline: baselineGenerationCount,
      deltas: {
        mean: percentDelta(
          currentGenerationCount.mean,
          baselineGenerationCount.mean,
          false
        ),
        median: percentDelta(
          currentGenerationCount.median,
          baselineGenerationCount.median,
          false
        ),
        trimmedMean: percentDelta(
          currentGenerationCount.trimmedMean,
          baselineGenerationCount.trimmedMean,
          false
        ),
      },
    },
  }
}

function renderMarkdown({
  options,
  currentRows,
  baselineRows,
  summary,
}) {
  const lines = [
    '# Hexagonoids Linked Worktree Compare',
    '',
    `Date: ${new Date().toISOString()}`,
    '',
    '## Config',
    '',
    `- Current repo: \`${options.currentRepo}\``,
    `- Baseline repo: \`${options.baselineRepo}\``,
    `- Runs: ${options.runs}`,
    `- Seed prefix: \`${options.seedPrefix}\``,
    `- Method override: ${options.method ? `\`${options.method}\`` : 'none'}`,
    `- Train args: ${options.trainArgs.length > 0 ? `\`${options.trainArgs.join(' ')}\`` : 'none'}`,
    '',
    '## Summary',
    '',
    `| Metric | ${options.currentLabel} mean | ${options.baselineLabel} mean | Mean delta | Median delta | Trimmed mean delta |`,
    '| --- | ---: | ---: | ---: | ---: | ---: |',
    `| Elapsed ms | ${formatNumber(summary.elapsedMs.current.mean)} | ${formatNumber(summary.elapsedMs.baseline.mean)} | ${formatPercent(summary.elapsedMs.deltas.mean)} | ${formatPercent(summary.elapsedMs.deltas.median)} | ${formatPercent(summary.elapsedMs.deltas.trimmedMean)} |`,
    `| Peak RSS MB | ${formatNumber(summary.peakRssMb.current.mean)} | ${formatNumber(summary.peakRssMb.baseline.mean)} | ${formatPercent(summary.peakRssMb.deltas.mean)} | ${formatPercent(summary.peakRssMb.deltas.median)} | ${formatPercent(summary.peakRssMb.deltas.trimmedMean)} |`,
    `| Best fitness | ${formatNumber(summary.bestFitness.current.mean)} | ${formatNumber(summary.bestFitness.baseline.mean)} | ${formatPercent(summary.bestFitness.deltas.mean)} | ${formatPercent(summary.bestFitness.deltas.median)} | ${formatPercent(summary.bestFitness.deltas.trimmedMean)} |`,
    `| Generation count | ${formatNumber(summary.generationCount.current.mean)} | ${formatNumber(summary.generationCount.baseline.mean)} | ${formatPercent(summary.generationCount.deltas.mean)} | ${formatPercent(summary.generationCount.deltas.median)} | ${formatPercent(summary.generationCount.deltas.trimmedMean)} |`,
    '',
    '## Paired Runs',
    '',
    `| Run | Seed | ${options.currentLabel} elapsed ms | ${options.baselineLabel} elapsed ms | Elapsed delta | ${options.currentLabel} peak RSS MB | ${options.baselineLabel} peak RSS MB |`,
    '| --- | --- | ---: | ---: | ---: | ---: | ---: |',
  ]

  for (let i = 0; i < currentRows.length; i++) {
    const current = currentRows[i]
    const baseline = baselineRows[i]
    lines.push(
      `| ${i + 1} | \`${current.seed}\` | ${formatNumber(current.elapsedMs)} | ${formatNumber(baseline.elapsedMs)} | ${formatPercent(percentDelta(current.elapsedMs, baseline.elapsedMs, true))} | ${formatNumber(current.peakRssMb)} | ${formatNumber(baseline.peakRssMb)} |`
    )
  }

  return `${lines.join('\n')}\n`
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  await mkdir(options.outputDir, { recursive: true })

  if (!options.skipBuild) {
    console.log('Building current repo...')
    await buildRepo(options.currentRepo)
    console.log('Building baseline repo...')
    await buildRepo(options.baselineRepo)
  }

  const currentRows = []
  const baselineRows = []

  for (let i = 0; i < options.runs; i++) {
    const seed = formatSeed(options.seedPrefix, i)
    const runName = `run-${String(i + 1).padStart(3, '0')}`
    const baselineRunDir = join(options.outputDir, 'baseline', runName)
    const currentRunDir = join(options.outputDir, 'current', runName)

    console.log(
      `[${i + 1}/${options.runs}] baseline seed=${seed} current=${options.baselineRepo}`
    )
    const baseline = await runTrainPair({
      label: options.baselineLabel,
      repoRoot: options.baselineRepo,
      method: options.method,
      seed,
      runDir: baselineRunDir,
      memorySampleMs: options.memorySampleMs,
      trainArgs: options.trainArgs,
    })

    console.log(
      `[${i + 1}/${options.runs}] current seed=${seed} current=${options.currentRepo}`
    )
    const current = await runTrainPair({
      label: options.currentLabel,
      repoRoot: options.currentRepo,
      method: options.method,
      seed,
      runDir: currentRunDir,
      memorySampleMs: options.memorySampleMs,
      trainArgs: options.trainArgs,
    })

    baselineRows.push(baseline)
    currentRows.push(current)
  }

  const summary = createMethodSummary(currentRows, baselineRows)
  const report = {
    options: {
      ...options,
      cpuCount: cpus().length,
      totalMemoryMb: totalmem() / (1024 * 1024),
    },
    currentRows,
    baselineRows,
    summary,
  }

  await writeFile(
    join(options.outputDir, 'latest.json'),
    `${JSON.stringify(report, null, 2)}\n`,
    'utf8'
  )
  await writeFile(
    join(options.outputDir, 'latest.md'),
    renderMarkdown({
      options,
      currentRows,
      baselineRows,
      summary,
    }),
    'utf8'
  )

  console.log(`Report written: ${join(options.outputDir, 'latest.md')}`)
}

main().catch((error) => {
  console.error('compare-linked-worktrees failed:', error)
  process.exit(1)
})
