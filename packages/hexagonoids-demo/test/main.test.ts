import { describe, expect, it, vi } from 'vite-plus/test'
import { runMainCli } from '../src/main.js'

describe('runMainCli', () => {
  it('returns 0 for --help', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const code = await runMainCli(['--help'])

    expect(code).toBe(0)
    vi.restoreAllMocks()
  })

  it('returns 0 when no command is given', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const code = await runMainCli([])

    expect(code).toBe(0)
    vi.restoreAllMocks()
  })

  it('returns 1 for unknown command', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const code = await runMainCli(['foobar'])

    expect(code).toBe(1)
    vi.restoreAllMocks()
  })

  it('delegates replay subcommand to replay CLI', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    // replay with no args fails because genome path is missing
    const code = await runMainCli(['replay'])

    expect(code).toBe(1)
    vi.restoreAllMocks()
  })

  it.each([
    ['an unknown option', ['train', '--bogus']],
    ['a number that is none', ['train', '--games', '0']],
    ['an unknown method', ['train', '--method', 'bad']],
    ['an unknown goal', ['train', '--goal', 'bad']],
  ])('returns 1 for %s', async (_name, args) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(await runMainCli(args)).toBe(1)
    vi.restoreAllMocks()
  })
})
