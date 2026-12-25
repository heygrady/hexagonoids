import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { Scene } from '@babylonjs/core/scene'

import { getCommonMaterial } from '../common/commonMaterial'

/** Whose ship it is. Opponents have the same ship, in a slightly dimmer line. */
export type ShipLook = 'player' | 'opponent'

const COLORS: Record<ShipLook, Color3> = {
  player: Color3.White(),
  opponent: new Color3(0.74, 0.78, 0.85),
}

/**
 * The colour of a ship is its own light, so it is the same everywhere on the globe. The spotlight would tint
 * all ships alike, and then a player could not tell which one is theirs.
 */
export const getShipMaterial = (
  scene: Scene,
  look: ShipLook
): StandardMaterial =>
  getCommonMaterial(scene, {
    diffuseColor: Color3.Black(),
    emissiveColor: COLORS[look],
  })
