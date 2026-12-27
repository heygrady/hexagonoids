import {
  createGame,
  isWorldId,
  spawnRock,
  WORLDS,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import { expect, it } from 'vite-plus/test'

import {
  aimCue,
  aimMoods,
  aimTrack,
  GLIDE_TEMPO_BARS,
  type Moods,
  moveMoods,
  START_TEMPO_BARS,
} from '../../src/components/hexagonoids/music/moods'

const HERE = { x: 0, y: 1, z: 0 }
const FAR = { x: 0, y: -1, z: 0 }

function world() {
  const { state, rng } = createGame({ seed: 'moods' })
  state.rocks.clear()
  state.ships.clear()
  return {
    state,
    addRocks: (count: number, place = HERE) => {
      for (let i = 0; i < count; i++) spawnRock(state, place, 2, rng)
    },
  }
}

it('gets busier with what is near, and not with what is far away', () => {
  const { state, addRocks } = world()
  const alone = aimMoods(state, HERE).energy
  addRocks(20, FAR)
  expect(aimMoods(state, HERE).energy).toBe(alone)
  addRocks(3)
  const some = aimMoods(state, HERE).energy
  addRocks(12)
  const many = aimMoods(state, HERE).energy
  expect(some).toBeGreaterThan(alone + 0.1)
  expect(many).toBeGreaterThan(some + 0.1)
  addRocks(200)
  expect(aimMoods(state, HERE).energy).toBeLessThanOrEqual(1)
})

it('is calmest while nobody plays', () => {
  const { state, addRocks } = world()
  const alone = aimMoods(state, HERE).energy
  addRocks(20)
  expect(aimMoods(state, undefined).energy).toBeLessThan(alone)
})

it('has an air of its own on each world', () => {
  const { state } = world()
  const airs = Object.keys(WORLDS)
    .filter(isWorldId)
    .map((id) => {
      Object.assign(state, { world: worldOf(id) })
      const { brightness, space } = aimMoods(state, undefined)
      return `${brightness} ${space}`
    })
  expect(new Set(airs).size).toBe(airs.length)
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
  // Steps of another length lead to the same place.
  expect(moveMoods(moveMoods(calm, wild, 1), wild, 1).energy).toBeCloseTo(
    moveMoods(calm, wild, 2).energy
  )
})

it('picks one steady sheet, style, and nightdrive rig for each menu, setup, map, and world', () => {
  expect(aimTrack('menu', 'home')).toEqual({
    sheet: 'velvet-1',
    style: 'ambient',
    rig: 'nightdrive',
    tempoBars: GLIDE_TEMPO_BARS,
  })
  expect(aimTrack('setup', 'home')).toEqual({
    sheet: 'orbit-1',
    style: 'starlight',
    rig: 'nightdrive',
    tempoBars: GLIDE_TEMPO_BARS,
  })
  expect(aimTrack('map', 'brim')).toEqual({
    sheet: 'orbit-1',
    style: 'starlight',
    rig: 'nightdrive',
    tempoBars: GLIDE_TEMPO_BARS,
  })
  expect(aimTrack('playing', 'home')).toEqual({
    sheet: 'nightdrive-1',
    style: 'nightdrive',
    rig: 'nightdrive',
    tempoBars: GLIDE_TEMPO_BARS,
  })
  expect(aimTrack('playing', 'rust')).toEqual({
    sheet: 'horizon-song-1',
    style: 'nightdrive',
    rig: 'nightdrive',
    tempoBars: GLIDE_TEMPO_BARS,
  })
  for (const id of ['pale', 'amber'] as const) {
    expect(aimTrack('playing', id)).toEqual({
      sheet: 'midnight-1',
      style: 'nightdrive',
      rig: 'nightdrive',
      tempoBars: GLIDE_TEMPO_BARS,
    })
  }
  expect(aimTrack('playing', 'haze')).toEqual({
    sheet: 'neon-rain-1',
    style: 'nightdrive',
    rig: 'nightdrive',
    tempoBars: GLIDE_TEMPO_BARS,
  })
  for (const id of ['ultima', 'deep'] as const) {
    expect(aimTrack('playing', id)).toEqual({
      sheet: 'abyss-1',
      style: 'grid',
      rig: 'nightdrive',
      tempoBars: GLIDE_TEMPO_BARS,
    })
  }
  for (const id of ['cinder', 'halo'] as const) {
    expect(aimTrack('playing', id)).toEqual({
      sheet: 'starway-1',
      style: 'starlight',
      rig: 'nightdrive',
      tempoBars: GLIDE_TEMPO_BARS,
    })
  }
  expect(aimTrack('playing', 'magnus')).toEqual({
    sheet: 'pulse-song-1',
    style: 'nightdrive',
    rig: 'nightdrive',
    tempoBars: GLIDE_TEMPO_BARS,
  })
  expect(aimTrack('playing', 'brim')).toEqual({
    sheet: 'forge-1',
    style: 'darksynth',
    rig: 'nightdrive',
    tempoBars: GLIDE_TEMPO_BARS,
  })
  // Punchy 2-bar glide when starting from menu/setup/map.
  expect(aimTrack('playing', 'home', { prevContext: 'menu' }).tempoBars).toBe(
    START_TEMPO_BARS
  )
  expect(aimTrack('playing', 'home', { prevContext: 'map' }).tempoBars).toBe(
    START_TEMPO_BARS
  )
})

it('derives semantic MusicCue values from play state, pause, and crowd', () => {
  expect(aimCue(false, false, 20)).toBe('calm')
  expect(aimCue(true, true, 20)).toBe('breather')
  expect(aimCue(true, false, 0)).toBe('cruise')
  expect(aimCue(true, false, 5)).toBe('cruise')
  expect(aimCue(true, false, 6)).toBe('build')
  expect(aimCue(true, false, 13)).toBe('build')
  expect(aimCue(true, false, 14)).toBe('peak')
})
