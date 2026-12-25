import type { ShipState } from '@heygrady/hexagonoids-engine'
import type { CullableEntry } from '../NodeRegistry'

/** Moves a ship's nodes to where the engine has the ship, and turns them to its heading. */
export function poseShipNodes(
  { originNode, orientationNode }: CullableEntry,
  { orientation: o, yaw }: Pick<ShipState, 'orientation' | 'yaw'>
): void {
  originNode.rotationQuaternion?.copyFromFloats(o.x, o.y, o.z, o.w)
  const halfYaw = yaw * 0.5
  orientationNode?.rotationQuaternion?.copyFromFloats(
    0,
    Math.sin(halfYaw),
    0,
    Math.cos(halfYaw)
  )
}
