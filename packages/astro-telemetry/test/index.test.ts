import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'

import telemetry from '../src/index.js'

beforeEach(() => vi.stubEnv('LOCAL_TELEMETRY', undefined))
afterEach(() => {
  vi.unstubAllEnvs()
})

/** What the integration does to a site. */
function setUp(command: 'dev' | 'build' | 'preview' | 'sync') {
  const updateConfig = vi.fn()
  const injectScript = vi.fn()
  const use = vi.fn()
  const { hooks } = telemetry()
  const site = {
    command,
    config: { root: new URL('../', import.meta.url) },
    updateConfig,
    injectScript,
  }
  void hooks['astro:config:setup']?.(site as never)
  void hooks['astro:server:setup']?.({
    server: { middlewares: { use } },
  } as never)
  const { define } = updateConfig.mock.calls[0]?.[0].vite ?? {}
  return {
    flag: define['import.meta.env.TELEMETRY'] as unknown,
    script: injectScript.mock.calls[0] as unknown[] | undefined,
    receives: use.mock.calls.length > 0,
  }
}

it.each(['build', 'preview', 'sync'] as const)(
  'adds nothing to a normal %s',
  (command) => {
    expect(setUp(command)).toEqual({
      flag: 'false',
      script: undefined,
      receives: false,
    })
  }
)

it('records in a build for a play test', () => {
  vi.stubEnv('LOCAL_TELEMETRY', '1')
  const { flag, script } = setUp('build')
  expect(flag).toBe('true')
  expect(script?.[0]).toBe('before-hydration')
  expect(script?.[1]).toMatch(
    /^import \{ startTelemetry \} from '.+'\nstartTelemetry\(\{"endpoint":"","facts":\{.+\},"recordsAutomation":false\}\)$/
  )
  expect(script?.[1]).toContain('"service.name":"@heygrady/astro-telemetry"')
  expect(script?.[1]).toMatch(
    /"vcs.ref.head.revision":"([0-9a-f]+\+?|unknown)"/
  )
})

it('records the browsers of tests only when it is told to', () => {
  vi.stubEnv('LOCAL_TELEMETRY_DIR', '/nowhere/telemetry')
  expect(setUp('dev').script?.[1]).toContain('"recordsAutomation":false')
  vi.stubEnv('LOCAL_TELEMETRY', 'all')
  for (const command of ['dev', 'build'] as const) {
    expect(setUp(command).script?.[1]).toContain('"recordsAutomation":true')
  }
})

it('records in the dev server, unless the variable says no', () => {
  // The receiver tidies this folder, which is not there.
  vi.stubEnv('LOCAL_TELEMETRY_DIR', '/nowhere/telemetry')
  expect(setUp('dev')).toMatchObject({ flag: 'true', receives: true })
  vi.stubEnv('LOCAL_TELEMETRY', '0')
  expect(setUp('dev')).toEqual({
    flag: 'false',
    script: undefined,
    receives: false,
  })
})
