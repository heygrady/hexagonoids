// What each of an agent's 30 inputs is, and where it sits on a flat map from -1 to 1, for HyperNEAT and CPPN.
/**
 * `kind` is what the input is about. `across` is the direction around the ship from -1 (behind on the left) to 1 (behind on the
 * right), with straight ahead in the middle. A layer or a plane for each kind can be made from this.
 */
export const inputs = [
  { kind: 'speed right', across: 0 },
  { kind: 'speed ahead', across: 0 },
]
for (const kind of ['rocks', 'ships', 'danger'])
  for (let direction = 0; direction < 8; direction++)
    inputs.push({ kind, across: (direction - 3.5) / 4 })
for (const thing of ['rock', 'ship'])
  for (const kind of ['turn', 'on target'])
    inputs.push({ kind: `${thing}: ${kind}`, across: 0 })

/** Everything on one map, each kind at its own height. */
const height = {
  'speed right': -1,
  'speed ahead': -0.8,
  rocks: -0.6,
  danger: -0.2,
  ships: 0.2,
  'rock: turn': 0.4,
  'rock: on target': 0.6,
  'ship: turn': 0.8,
  'ship: on target': 1,
}
export const inputPositions = inputs.map(({ kind, across }) => [
  across,
  height[kind],
])
/** Thrust is ahead, fire behind, and the turns are left and right. */
export const outputPositions = [
  [0, 1],
  [0, -1],
  [-1, 0],
  [1, 0],
]
