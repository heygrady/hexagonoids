import type { SpatialPoint } from './maths/points.js'
import type { CollisionType, EntityRef } from './types.js'

export interface EngineHooks {
  onCollision?: (a: EntityRef, b: EntityRef, type: CollisionType) => void
  onScoreChanged?: (playerId: string, score: number, delta: number) => void
  onPlayerDied?: (playerId: string) => void
  onPlayerRegenerated?: (playerId: string) => void
  onGameOver?: (playerId: string) => void
  /** Provide a spawn position for player regeneration. If undefined, falls back to random. */
  getRegenerationPosition?: (playerId: string) => SpatialPoint | undefined
  /**
   * Whether somebody would see a large rock at this point. A rock comes in only where the answer is no,
   * and one that has drifted away in Play is moved only then. The same goes for new ships of opponents. Without
   * this hook, nobody is watching.
   */
  isRockOnScreen?: (point: SpatialPoint) => boolean
  /** Optional narrow-phase verification. Return false to reject a broad-phase collision. */
  verifyCollision?: (a: EntityRef, b: EntityRef, type: CollisionType) => boolean
}
