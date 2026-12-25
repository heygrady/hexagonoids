import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Quaternion } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'

import { getCommonMaterial } from '../src/components/hexagonoids/common/commonMaterial'
import { createRockNodePool } from '../src/components/hexagonoids/engine/rockNodePool'
import { updateText } from '../src/components/hexagonoids/hud/createTextMesh'
import { createShipPolygon } from '../src/components/hexagonoids/ship/createShipPolygon'
import { spawnExplosion } from '../src/components/hexagonoids/ship/spawnExplosion'

describe('the material that ships and rocks share', () => {
  let engine: NullEngine
  let scene: Scene

  beforeEach(() => {
    engine = new NullEngine()
    scene = new Scene(engine)
  })

  afterEach(() => {
    scene.dispose()
    engine.dispose()
  })

  it('stays when an explosion, old digits and spare rocks go away', () => {
    const shared = getCommonMaterial(scene)
    const ship = createShipPolygon(scene, 'a')
    expect(ship.material).toBe(shared)

    let now = 0
    spawnExplosion(scene, Quaternion.Identity(), 0, null, () => now)
    const score = new TransformNode('score', scene)
    updateText(score, '100')
    updateText(score, '200')
    const rocks = createRockNodePool(scene)
    rocks.release(rocks.acquire())
    rocks.destroy()
    for (let i = 0; i < 200; i++) {
      now += 100
      scene.onBeforeRenderObservable.notifyObservers(scene)
    }

    expect(scene.meshes.some(({ name }) => name.includes('explosion'))).toBe(
      false
    )
    expect(ship.material).toBe(shared)
    expect(getCommonMaterial(scene)).toBe(shared)
  })
})
