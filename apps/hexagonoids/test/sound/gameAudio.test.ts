import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const loadAudio = () =>
  import('../../src/components/hexagonoids/sound/gameAudio')

const createPlayer = () => ({
  play: vi.fn(),
  hold: vi.fn(),
  release: vi.fn(),
  mute: vi.fn(),
})

beforeEach(() => {
  vi.restoreAllMocks()
  vi.resetModules()
})

describe('gameAudio', () => {
  it('does nothing while no sound is connected', async () => {
    const { play, hold, release, mute } = await loadAudio()
    expect(() => {
      play('shot')
      hold('thruster')
      release('thruster')
      mute(true)
    }).not.toThrow()
  })

  it('tells a player that connects late whether the sound is off', async () => {
    const { connectPlayer, mute } = await loadAudio()
    const player = createPlayer()
    mute(true)
    connectPlayer(player)
    expect(player.mute).toHaveBeenLastCalledWith(true)
  })

  it('goes on after a sound fails, and warns once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { connectPlayer, play, hold } = await loadAudio()
    const player = createPlayer()
    player.mute.mockImplementation(() => {
      throw new Error('No Web Audio')
    })
    player.play.mockImplementation(() => {
      throw new Error('No Web Audio')
    })
    connectPlayer(player)
    play('shot')
    play('shot')
    hold('thruster')

    expect(warn).toHaveBeenCalledOnce()
    // The others still get their chance.
    expect(player.hold).toHaveBeenCalledOnce()
  })
})
