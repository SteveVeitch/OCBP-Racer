/**
 * Headless physics scenario harness runner.
 *
 *   npm run harness                       # run all scenarios, write _bmad-output/physics-harness/results/latest.json
 *   npm run harness -- --only a,b,c       # subset by scenario id
 *   npm run harness -- --baseline         # also write results/baseline.json (golden)
 *   npm run harness -- --seed 1234        # custom seed (default 1337)
 *   npm run harness -- --json out.json    # custom output path
 *
 * Exit code: 0 = all scenarios pass, 1 = any fail (or determinism mismatch).
 */
import * as fs from 'node:fs'
import * as path from 'node:path'
import { execFileSync } from 'node:child_process'
import RAPIER from '@dimforge/rapier3d-compat'
import { scenarios } from './scenarios/index'
import { runScenarioDeterministic, markRapierInitialized, type ScenarioResult } from './harness'

const DEFAULT_SEED = 1337
const RESULTS_DIR = path.join(process.cwd(), '_bmad-output', 'physics-harness', 'results')
const DEFAULT_JSON = path.join(RESULTS_DIR, 'latest.json')
const BASELINE_JSON = path.join(RESULTS_DIR, 'baseline.json')
const HISTORY_JSONL = path.join(RESULTS_DIR, 'history.jsonl')

interface CliOptions {
  only: string[]
  json: string
  baseline: boolean
  seed: number
  quiet: boolean
}

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    only: [],
    json: DEFAULT_JSON,
    baseline: false,
    seed: DEFAULT_SEED,
    quiet: false
  }
  for (const arg of argv) {
    if (arg.startsWith('--only=')) {
      console.error("Unsupported form '--only=a,b'; use '--only a,b'")
      process.exit(2)
    }
  }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    switch (arg) {
      case '--only': {
        const raw = argv[++i]
        if (raw === undefined || raw.trim() === '') {
          console.error('--only requires a comma-separated list of scenario ids')
          process.exit(2)
        }
        opts.only = [...new Set(raw.split(',').map(s => s.trim()).filter(Boolean))]
        break
      }
      case '--json':
        opts.json = argv[++i] ?? DEFAULT_JSON
        break
      case '--baseline':
        opts.baseline = true
        break
      case '--seed': {
        const raw = argv[++i]
        const n = Number(raw)
        if (raw === undefined || !Number.isInteger(n) || n < 0) {
          console.error(`Invalid --seed: '${raw}' (must be a non-negative integer)`)
          process.exit(2)
        }
        opts.seed = n >>> 0
        break
      }
      case '--quiet':
        opts.quiet = true
        break
    }
  }
  return opts
}

function getCommitSha(): string {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  } catch {
    return 'unknown'
  }
}

function formatJson(value: unknown): string {
  return JSON.stringify(value, null, 2)
}

function roundActuals(actuals: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [k, v] of Object.entries(actuals)) {
    out[k] = Number.isFinite(v) ? Math.round(v * 1000) / 1000 : v
  }
  return out
}

function resultToRecord(r: ScenarioResult): Record<string, unknown> {
  return {
    scenario: r.scenario,
    track: r.track,
    pass: r.pass,
    duration: r.durationS,
    steps: r.steps,
    metrics: roundActuals(r.actuals),
    thresholds: r.thresholds,
    failures: r.failures
  }
}

interface Report {
  harness: string
  seed: number
  total: number
  passed: number
  failed: number
  summary: { total: number; passed: number; failed: number; failedIds: string[] }
  results: Record<string, unknown>[]
}

function buildReport(seed: number, results: ScenarioResult[]): Report {
  const failedIds = results.filter(r => !r.pass).map(r => r.scenario)
  return {
    harness: 'physics-harness',
    seed,
    total: results.length,
    passed: results.filter(r => r.pass).length,
    failed: results.filter(r => !r.pass).length,
    summary: {
      total: results.length,
      passed: results.filter(r => r.pass).length,
      failed: results.filter(r => !r.pass).length,
      failedIds
    },
    results: results.map(resultToRecord)
  }
}

function printResults(results: ScenarioResult[]): void {
  for (const r of results) {
    const status = r.pass ? 'PASS' : 'FAIL'
    const actuals = Object.entries(roundActuals(r.actuals))
      .map(([k, v]) => `${k}=${v}`)
      .join(', ')
    console.log(`[${status}] ${r.scenario} (${r.track}, ${r.durationS}s) — ${actuals}`)
    for (const f of r.failures) {
      console.log(`        ${f.metric}: actual ${f.actual} (expected ${f.threshold})`)
    }
  }
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2))
  // Note: `init` is the documented zero-arg API. The "using deprecated
  // parameters for the initialization function" warning printed by
  // @dimforge/rapier3d-compat is an upstream artifact — the compat wrapper
  // passes its own inlined Uint8Array into the generated init, which trips the
  // warning regardless of how this public init is called. It is not a
  // deprecation of this call site, so we do not silence it.
  await RAPIER.init()
  markRapierInitialized()

  const knownIds = new Set(scenarios.map(s => s.id))
  const unknown = opts.only.filter(id => !knownIds.has(id))
  if (unknown.length > 0) {
    console.error(`Unknown scenario id(s): ${unknown.join(', ')} (known: ${[...knownIds].join(', ')})`)
    process.exit(2)
  }

  const selected = opts.only.length > 0
    ? scenarios.filter(s => opts.only.includes(s.id))
    : scenarios
  if (selected.length === 0) {
    console.error(`No scenarios matched: ${opts.only.join(',')}`)
    process.exit(2)
  }

  // Determinism self-check: run each scenario twice, unrounded actuals must match.
  let allPass = true
  const results: ScenarioResult[] = []
  for (const scenario of selected) {
    const first = runScenarioDeterministic(scenario, opts.seed)
    const second = runScenarioDeterministic(scenario, opts.seed)
    if (JSON.stringify(first.actuals) !== JSON.stringify(second.actuals)) {
      allPass = false
      console.error(`DETERMINISM MISMATCH in ${scenario.id}`)
    }
    if (!first.pass) allPass = false
    results.push(first)
  }

  if (!opts.quiet) printResults(results)

  fs.mkdirSync(path.dirname(opts.json), { recursive: true })
  fs.mkdirSync(RESULTS_DIR, { recursive: true })

  const report = buildReport(opts.seed, results)
  const json = formatJson(report)
  fs.writeFileSync(opts.json, json + '\n', 'utf8')

  fs.appendFileSync(
    HISTORY_JSONL,
    JSON.stringify({
      ts: new Date().toISOString(),
      commit: getCommitSha(),
      seed: opts.seed,
      passed: report.passed,
      failed: report.failed,
      results: results.map(resultToRecord)
    }) + '\n',
    'utf8'
  )

  if (opts.baseline) {
    fs.writeFileSync(BASELINE_JSON, json + '\n', 'utf8')
  }

  // Cross-invocation determinism gate: only meaningful for a full-run,
  // default-seed invocation (a subset/custom-seed report is expected to differ).
  const isFullDefault = opts.only.length === 0 && opts.seed === DEFAULT_SEED
  if (isFullDefault && fs.existsSync(BASELINE_JSON)) {
    const baseline = fs.readFileSync(BASELINE_JSON, 'utf8')
    const current = json + '\n'
    if (baseline === current) {
      console.log('determinism: latest.json is byte-identical to baseline.json')
    } else {
      allPass = false
      console.error('determinism: latest.json DIFFERS from baseline.json')
    }
  }

  console.log(`wrote ${opts.json}`)
  if (opts.baseline) console.log(`wrote ${BASELINE_JSON}`)
  console.log(`${report.passed}/${report.total} scenarios passed`)
  process.exit(allPass ? 0 : 1)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
