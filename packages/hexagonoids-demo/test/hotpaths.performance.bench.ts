import { unitPointToQuaternion } from '@heygrady/hexagonoids-engine'
import {
  doNothingAgent,
  encodeGameState,
  INPUT_COUNT,
  simulateGame,
  WasmSimulation,
} from '@heygrady/hexagonoids-environment'
import { describe, test } from 'vite-plus/test'

const PLAYER_ID = 'player-1'

function latLngToPoint(lat: number, lng: number) {
  const latRad = (lat * Math.PI) / 180
  const lngRad = (lng * Math.PI) / 180
  const cosLat = Math.cos(latRad)
  return {
    x: cosLat * Math.cos(lngRad),
    y: Math.sin(latRad),
    z: cosLat * Math.sin(lngRad),
  }
}

function createDenseScenario() {
  const sim = WasmSimulation.create({
    seed: 'hotpath-bench-v1',
    personId: PLAYER_ID,
  })
  sim.startPlayer(PLAYER_ID)
  const player = sim.state.players.get(PLAYER_ID)
  if (player?.shipId == null) {
    throw new Error('Expected player ship to exist')
  }
  const ship = sim.state.ships.get(player.shipId)
  if (ship == null) {
    throw new Error('Expected ship to exist')
  }

  for (let i = 0; i < 72; i++) {
    const lat = -30 + (i % 12) * 5
    const lng = -150 + Math.floor(i / 12) * 25
    const size = (i % 3) as 0 | 1 | 2
    const pt = latLngToPoint(lat, lng)
    sim.handle.spawnRockAt(pt.x, pt.y, pt.z, 0, 0, 0, size)
  }

  const q = ship.orientation
  for (let i = 0; i < 28; i++) {
    const yaw = (i / 28) * Math.PI * 2
    sim.handle.spawnBulletAt(
      0,
      ship.x,
      ship.y,
      ship.z,
      q.x,
      q.y,
      q.z,
      q.w,
      Math.sin(yaw),
      0,
      Math.cos(yaw)
    )
  }
  sim.syncState()

  return { sim, state: sim.state }
}

function createInVisionRingScenario() {
  const sim = WasmSimulation.create({
    seed: 'hotpath-bench-vision-v1',
    personId: PLAYER_ID,
  })
  sim.startPlayer(PLAYER_ID)
  const player = sim.state.players.get(PLAYER_ID)
  if (player?.shipId == null) {
    throw new Error('Expected player ship to exist')
  }

  const origin = latLngToPoint(0, 0)
  const q = unitPointToQuaternion(origin.x, origin.y, origin.z)
  sim.handle.spawnShipAt(
    0,
    origin.x,
    origin.y,
    origin.z,
    q.x,
    q.y,
    q.z,
    q.w,
    0,
    0,
    0
  )

  for (let ring = 0; ring < 3; ring++) {
    const latOffset = (ring - 1) * 3
    for (let i = 0; i < 16; i++) {
      const lngOffset = -20 + i * 2.5
      const pt = latLngToPoint(latOffset, lngOffset)
      sim.handle.spawnRockAt(pt.x, pt.y, pt.z, 0, 0, 0, (i % 3) as 0 | 1 | 2)
    }
  }
  sim.syncState()

  return { sim, state: sim.state }
}

describe('hotpath performance', () => {
  const BENCH_ITERATIONS = 8
  const BENCH_WARMUP = 2

  test('encodeGameState dense scene', async ({ bench }) => {
    await bench('encodeGameState dense scene', () => {
      const { sim, state } = createDenseScenario()
      const inputBuffer = new Array<number>(INPUT_COUNT)
      for (let i = 0; i < 240; i++) {
        encodeGameState(state, PLAYER_ID, inputBuffer)
      }
      sim.dispose()
    }).run({
      iterations: BENCH_ITERATIONS,
      warmupIterations: BENCH_WARMUP,
      time: 0,
      warmupTime: 0,
    })
  })

  test('encodeGameState in-vision ring scene', async ({ bench }) => {
    await bench('encodeGameState in-vision ring scene', () => {
      const { sim, state } = createInVisionRingScenario()
      const inputBuffer = new Array<number>(INPUT_COUNT)
      for (let i = 0; i < 240; i++) {
        encodeGameState(state, PLAYER_ID, inputBuffer)
      }
      sim.dispose()
    }).run({
      iterations: BENCH_ITERATIONS,
      warmupIterations: BENCH_WARMUP,
      time: 0,
      warmupTime: 0,
    })
  })

  test('engine step dense scene', async ({ bench }) => {
    await bench('engine step dense scene', () => {
      const { sim } = createDenseScenario()
      const inputs = {
        [PLAYER_ID]: {
          left: false,
          right: false,
          thrust: true,
          fire: false,
        },
      }
      for (let i = 0; i < 240; i++) {
        sim.tick(inputs, 33)
      }
      sim.dispose()
    }).run({
      iterations: BENCH_ITERATIONS,
      warmupIterations: BENCH_WARMUP,
      time: 0,
      warmupTime: 0,
    })
  })

  test('simulateGame short episode', async ({ bench }) => {
    await bench('simulateGame short episode', () => {
      simulateGame(
        doNothingAgent,
        { maxTicks: 400, dtMs: 33, useFastThrust: true },
        'hotpath-sim-v1'
      )
    }).run({
      iterations: BENCH_ITERATIONS,
      warmupIterations: BENCH_WARMUP,
      time: 0,
      warmupTime: 0,
    })
  })
})
