import { isWorldId, WORLDS, worldOf } from '@heygrady/hexagonoids-engine'
import { WasmSimulation } from '@heygrady/hexagonoids-environment'
import { createMusicDirector } from '@heygrady/tone-session'
import { describe, expect, it } from 'vite-plus/test'

import {
  AIRS,
  aimMoods,
  aimTrack,
  GLIDE_TEMPO_BARS,
  type Moods,
  moveMoods,
  perilAround,
  planetSeedSalt,
  START_TEMPO_BARS,
  stationForTrack,
  SYNTHWAVE_STATIONS,
  transitionStyleForContext,
} from '../../src/components/hexagonoids/music/moods'
import { crowdToIntensity } from '../../src/components/hexagonoids/music/useMoods'

const HERE = { x: 0, y: 1, z: 0 }
const FAR = { x: 0, y: -1, z: 0 }

function world() {
  const sim = WasmSimulation.create({ seed: 'moods' })
  sim.handle.clearEntities()
  sim.syncState()
  const { state, rng } = sim
  return {
    sim,
    state,
    rng,
    addRocks: (count: number, place = HERE) => {
      for (let i = 0; i < count; i++) sim.spawnRockAt(place, 2)
    },
    addPlayer: (
      id: string,
      opts: { opponent?: boolean; lives?: number; alive?: boolean } = {}
    ) => {
      const opponent = opts.opponent ?? false
      const lives = opts.lives ?? 3
      const alive = opts.alive ?? true
      state.players.set(id, {
        id,
        opponent,
        from: state.world.id,
        alive,
        score: 0,
        roundPoints: 0,
        lives,
        burst: 1,
        burstShots: 0,
        fireWait: 150,
        burstFuel: 'both',
        shipId: null,
        startedAt: 0,
        diedAt: alive ? null : 100,
        regeneratedAt: null,
        leftPressedAt: null,
        rightPressedAt: null,
        thrustPressedAt: null,
      })
    },
  }
}

describe('moods and planet atmosphere', () => {
  it('gets busier with what is near, gently lifts brightness, and ignores what is far away', () => {
    const { state, addRocks } = world()
    const baseAir = AIRS[state.world.id]
    const alone = aimMoods(state, HERE)
    addRocks(20, FAR)
    expect(aimMoods(state, HERE).energy).toBe(alone.energy)
    expect(aimMoods(state, HERE).brightness).toBe(alone.brightness)

    addRocks(3)
    const some = aimMoods(state, HERE)
    addRocks(12)
    const many = aimMoods(state, HERE)

    expect(some.energy).toBeGreaterThan(alone.energy + 0.1)
    expect(many.energy).toBeGreaterThan(some.energy + 0.1)
    expect(some.brightness).toBeGreaterThan(baseAir.brightness)
    expect(many.brightness).toBeGreaterThan(some.brightness)
    expect(many.space).toBe(baseAir.space)

    addRocks(200)
    const maxed = aimMoods(state, HERE)
    expect(maxed.energy).toBeLessThanOrEqual(1)
    expect(maxed.brightness).toBeLessThanOrEqual(1)
  })

  it('is calmest with exact planet AIRS while nobody plays', () => {
    const { state, addRocks } = world()
    const alone = aimMoods(state, HERE).energy
    addRocks(20)
    const idle = aimMoods(state, undefined)
    expect(idle.energy).toBeLessThan(alone)
    expect(idle.brightness).toBe(AIRS[state.world.id].brightness)
    expect(idle.space).toBe(AIRS[state.world.id].space)
  })

  it('gives all 11 planets strictly synthwave stations and unique musical fingerprints', () => {
    const { state } = world()
    const allowedStations = new Set<string>(SYNTHWAVE_STATIONS)
    const allWorldIds = Object.keys(WORLDS).filter(isWorldId)
    expect(allWorldIds).toHaveLength(11)

    const fingerprints = new Set<string>()
    const airs = new Set<string>()
    const salts = new Set<number>()

    for (const id of allWorldIds) {
      Object.assign(state, { world: worldOf(id) })
      const track = aimTrack('playing', id)
      const station = stationForTrack(track)
      const { brightness, space } = aimMoods(state, undefined)
      const salt = planetSeedSalt(id)

      expect(allowedStations.has(station)).toBe(true)
      expect(station).not.toBe('french-disco')
      expect(station).not.toBe('space-prog')
      expect(track.seedSalt).toBe(salt)

      airs.add(`${brightness}:${space}`)
      salts.add(salt)
      fingerprints.add(`${station}|${brightness}|${space}|${salt}`)
    }

    expect(airs.size).toBe(11)
    expect(salts.size).toBe(11)
    expect(fingerprints.size).toBe(11)
  })

  it('maps menu, map/setup, and all 11 planets to their calibrated synthwave stations and AIRS', () => {
    expect(stationForTrack(aimTrack('menu', 'home'))).toBe('deep-space')
    expect(stationForTrack(aimTrack('map', 'home'))).toBe('synthwave-fm')
    expect(stationForTrack(aimTrack('setup', 'brim'))).toBe('synthwave-fm')

    const expected: Readonly<
      Record<
        keyof typeof WORLDS,
        { station: string; brightness: number; space: number }
      >
    > = {
      home: { station: 'synthwave-fm', brightness: 0.62, space: 0.52 },
      pale: { station: 'nightdrive-radio', brightness: 0.5, space: 0.84 },
      amber: { station: 'nightdrive-radio', brightness: 0.68, space: 0.6 },
      haze: { station: 'tron-grid', brightness: 0.6, space: 0.72 },
      rust: { station: 'outrun-arcade', brightness: 0.64, space: 0.36 },
      magnus: { station: 'outrun-arcade', brightness: 0.76, space: 0.88 },
      cinder: { station: 'solar-flare', brightness: 0.88, space: 0.28 },
      halo: { station: 'solar-flare', brightness: 0.74, space: 0.86 },
      ultima: { station: 'deep-space', brightness: 0.3, space: 1 },
      deep: { station: 'tron-grid', brightness: 0.32, space: 0.88 },
      brim: { station: 'forge-dark', brightness: 0.28, space: 0.44 },
    }

    for (const [id, spec] of Object.entries(expected)) {
      if (!isWorldId(id)) continue
      expect(stationForTrack(aimTrack('playing', id))).toBe(spec.station)
      expect(AIRS[id]).toEqual({
        brightness: spec.brightness,
        space: spec.space,
      })
    }
  })

  it('uses punchy riser-drop on game launch and smooth filter-wash on planet travel', () => {
    expect(aimTrack('playing', 'home', { prevContext: 'menu' }).tempoBars).toBe(
      START_TEMPO_BARS
    )
    expect(aimTrack('playing', 'home', { prevContext: 'map' }).tempoBars).toBe(
      START_TEMPO_BARS
    )
    expect(
      aimTrack('playing', 'amber', { prevContext: 'playing' }).tempoBars
    ).toBe(GLIDE_TEMPO_BARS)

    expect(transitionStyleForContext('menu', 'playing')).toBe('riser-drop')
    expect(transitionStyleForContext('map', 'playing')).toBe('riser-drop')
    expect(transitionStyleForContext('setup', 'playing')).toBe('riser-drop')
    expect(transitionStyleForContext('playing', 'map')).toBe('filter-wash')
    expect(transitionStyleForContext('playing', 'menu')).toBe('ambient-bridge')
    expect(transitionStyleForContext('playing', 'playing', true)).toBe(
      'filter-wash'
    )
    expect(
      transitionStyleForContext('playing', 'playing', false)
    ).toBeUndefined()
  })

  it('never jumps, and takes longer to calm down', () => {
    const calm: Moods = { energy: 0.2, brightness: 0.3, space: 1 }
    const wild: Moods = { energy: 1, brightness: 0.9, space: 0 }
    let [up, down] = [calm, wild]
    let biggest = 0
    for (let second = 0; second < 10; second++) {
      const next = moveMoods(up, wild, 1)
      for (const mood of ['energy', 'brightness', 'space'] as const) {
        biggest = Math.max(biggest, Math.abs(next[mood] - up[mood]))
      }
      up = next
      down = moveMoods(down, calm, 1)
    }
    expect(biggest).toBeLessThan(0.15)
    expect(up.energy - calm.energy).toBeGreaterThan(wild.energy - down.energy)
    expect(moveMoods(moveMoods(calm, wild, 1), wild, 1).energy).toBeCloseTo(
      moveMoods(calm, wild, 2).energy
    )
  })
})

describe('gameplay peril and Music Director cues', () => {
  it('computes real gameplay peril from last-life state, opponent pursuit, and hostile fire', () => {
    const { sim, state } = world()
    sim.handle.ensurePlayer(0, false)
    sim.handle.setPlayerLives(0, 3)
    sim.syncState()
    expect(perilAround(state, HERE)).toBe(0)

    // Opponent ship nearby adds pursuit peril
    const botPid = sim.registerPlayerKey('bot-1')
    sim.handle.ensurePlayer(botPid, true)
    sim.handle.spawnShipAt(botPid, HERE.x, HERE.y, HERE.z, 0, 0, 0, 1, 0, 0, 0)
    sim.syncState()
    expect(perilAround(state, HERE)).toBeCloseTo(0.25, 2)

    // Last life + nearby opponent ship pushes peril into critical tension (>= 0.76)
    sim.handle.setPlayerLives(0, 0)
    sim.syncState()
    expect(perilAround(state, HERE)).toBeGreaterThanOrEqual(0.8)

    // Incoming hostile bullet adds additional pressure (capped at 1)
    sim.handle.spawnBulletAt(
      botPid,
      HERE.x,
      HERE.y,
      HERE.z,
      0,
      0,
      0,
      1,
      0,
      0,
      0
    )
    sim.syncState()
    expect(perilAround(state, HERE)).toBeGreaterThan(0.8)
    expect(perilAround(state, HERE)).toBeLessThanOrEqual(1)
    sim.dispose()
  })

  it('transitions cleanly across calm, breather, cruise, build, tension, and peak', () => {
    let clock = 0
    const director = createMusicDirector({
      initialCue: 'calm',
      dwellMs: 1500,
      hysteresis: 0.08,
      now: () => clock,
    })

    expect(director.cue()).toBe('calm')

    // Start playing with light crowd -> cruise
    clock += 2000
    expect(director.update(crowdToIntensity(1), 0)).toBe('cruise')

    // Moderate crowd -> build
    clock += 2000
    expect(director.update(crowdToIntensity(9), 0.2)).toBe('build')

    // Critical peril (e.g. last life + opponent pursuit) while below peak crowd -> tension
    clock += 2000
    expect(director.update(crowdToIntensity(6), 0.82)).toBe('tension')

    // Full combat swarm -> peak
    clock += 2000
    expect(director.update(crowdToIntensity(16), 0.85)).toBe('peak')

    // Pause -> breather immediately
    expect(director.request('breather', { force: true })).toBe('breather')

    // Return to menu -> calm immediately
    expect(director.request('calm', { force: true })).toBe('calm')
  })
})
