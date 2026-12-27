import {
  createGame,
  isWorldId,
  spawnRock,
  WORLDS,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import { expect, it } from 'vite-plus/test'

import {
  aimMoods,
  aimTrack,
  HIGH_CROWD,
  type Moods,
  moveMoods,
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

it('picks the right sheet and style for menus, map, worlds, and high crowd', () => {
  expect(aimTrack('menu', 'home', 20)).toEqual({
    sheet: 'drift-1',
    style: 'ambient',
  })
  expect(aimTrack('map', 'brim', 20)).toEqual({
    sheet: 'orbit-1',
    style: 'starlight',
  })
  for (const id of ['ultima', 'pale', 'deep', 'haze', 'amber'] as const) {
    expect(aimTrack('playing', id, 0)).toEqual({
      sheet: 'mist-1',
      style: 'dreamwave',
    })
  }
  for (const id of ['home', 'rust', 'halo', 'magnus'] as const) {
    expect(aimTrack('playing', id, 0)).toEqual({
      sheet: 'pulse-song-1',
      style: 'outrun',
    })
  }
  expect(aimTrack('playing', 'cinder', 0)).toEqual({
    sheet: 'ember-1',
    style: 'starlight',
  })
  expect(aimTrack('playing', 'brim', 0)).toEqual({
    sheet: 'forge-1',
    style: 'darksynth',
  })
  // High-crowd combat escalates calm/cruise worlds to forge-1.
  expect(aimTrack('playing', 'home', HIGH_CROWD)).toEqual({
    sheet: 'forge-1',
    style: 'darksynth',
  })
})
