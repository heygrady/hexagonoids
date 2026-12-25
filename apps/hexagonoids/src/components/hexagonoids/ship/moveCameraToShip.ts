import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { GameState } from '@heygrady/hexagonoids-engine'

import { RADIUS } from '../constants'
import { getYawPitch } from './getYawPitch'
import { moveNodeTo } from './orientation'

/** Put the camera right above the player's ship, for the start of a game. */
export function moveCameraToShip(
  scene: Scene,
  state: GameState,
  playerId: string
): void {
  const shipId = state.players.get(playerId)?.shipId
  const ship = shipId != null ? state.ships.get(shipId) : undefined
  const cameraOriginNode = scene.getTransformNodeByName('shipCameraOrigin')
  if (ship == null || cameraOriginNode == null) return

  const position = new Vector3(ship.x, ship.y, ship.z).scaleInPlace(RADIUS)
  const [yaw, pitch] = getYawPitch(position)
  moveNodeTo(cameraOriginNode, yaw, pitch)
}
