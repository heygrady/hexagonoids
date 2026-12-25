// Where each of an agent's 90 inputs and 4 outputs sits on a flat map from -1 to 1, for HyperNEAT and CPPN.
// Left to right is the direction around the ship, and straight ahead is in the middle. Bottom to top is the kind of number.
const inputs = [
  // the ship's own speed, to the right and ahead
  [-0.1, -1],
  [0.1, -1],
]
// Rocks: 8 directions from behind on the left to behind on the right, the 2 nearest rocks in each, and
// closeness, bearing, speed to the right and speed ahead for each rock.
for (let cone = 0; cone < 8; cone++)
  for (let rock = 0; rock < 2; rock++)
    for (let number = 0; number < 4; number++)
      inputs.push([(cone - 3.5) / 4, -0.8 + 0.2 * (number * 2 + rock)])
// The ship's own bullets: up to 6, with the same four numbers. They have no fixed direction.
for (let bullet = 0; bullet < 6; bullet++)
  for (let number = 0; number < 4; number++)
    inputs.push([(bullet - 2.5) / 3, 0.85 + 0.04 * number])

export const inputPositions = inputs
/** Thrust is ahead, fire behind, and the turns are left and right. */
export const outputPositions = [
  [0, 1],
  [0, -1],
  [-1, 0],
  [1, 0],
]
