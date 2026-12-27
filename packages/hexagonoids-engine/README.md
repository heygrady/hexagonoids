# @heygrady/hexagonoids-engine

Headless game engine for Hexagonoids. Pure TypeScript with dual CJS/ESM builds, testing, and linting configured.

## Installation

This package is hosted on [GitHub Packages](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry). You'll need to configure your package manager to use the GitHub Packages registry for the `@heygrady` scope.

### Yarn (v2+)

Add to your `.yarnrc.yml`:

```yaml
npmScopes:
  heygrady:
    npmAlwaysAuth: true
    npmRegistryServer: "https://npm.pkg.github.com"
```

Then install:

```bash
yarn add @heygrady/hexagonoids-engine
```

### npm

Create a `.npmrc` file in your project root:

```
@heygrady:registry=https://npm.pkg.github.com
```

Then install:

```bash
npm install @heygrady/hexagonoids-engine
```

## Usage

This package supports both CJS and ESM formats. You will see `cjs`, `esm` and `types` builds in the `dist` folder to support Common JS, ECMAScript Modules and TypeScript respectively. In practice you should be able to import it however you prefer and it will just work.

### TypeScript and ESM (preferred)

Node ESM and TypeScript support the same modern syntax for imports.

```ts
import {
  createGame,
  accelerateShip,
  turnShip,
  moveShip,
  moveBullet,
  moveRock,
} from '@heygrady/hexagonoids-engine'

const { state, rng } = createGame()
```

### Key exports

| Category | Exports |
| --- | --- |
| Factory | `createGame(options?)` |
| Types | `GameState`, `ShipState`, `RockState`, `BulletState`, `PlayerState`, `PlayerInputState`, `PlayerInputs`, `EntityRef`, `EntityType`, `CollisionType`, `CollisionPair`, `GameMode`, `EngineOptions`, `EngineHooks` |
| Defaults | `defaultShipState`, `defaultRockState`, `defaultBulletState`, `defaultPlayerState` |
| Game time | `advanceGameTime`, `elapsed` |
| Ship physics | `accelerateShip(ship, thrusting, dtMs, duration, useFastThrust?, stretch?)`, `turnShip(ship, direction, dtMs, duration)`, `moveShip(ship, dtMs)`, `getShipAxes(ship)` for which way is forward and right |
| Bullet/Rock | `moveBullet(bullet, dtMs)`, `moveRock(rock, dtMs)` |
| Maths | `Vector3` and `Quaternion`, for the places and the movement in the state |
| Quaternion primitives | `integrateAngularVelocity`, `headingToAngularVelocity`, `applyAngularFriction`, `clampAngularVelocity`, `getPositionFromQuaternion`, `unitPointToQuaternion` |
| ID generation | `generateId`, `resetIdCounter` |
| Bullet actions | `spawnBullet`, `destroyBullet`, `expireBullets` |
| Bullet setters | `setBulletLocation`, `setBulletAngularVelocity` |
| Player actions | `startPlayer`, `killPlayer`, `regeneratePlayer`, `scorePlayer`, `canRegenerate` |
| Player setters | `setLives`, `setScore`, `decrementLives`, `incrementScore` |
| Rock actions | `spawnRock`, `destroyRock`, `splitRock`, `headingTowardPoint` |
| Rock supply | `supplyRocks`, `spawnWave`, `returnLostRocks`, `waveSize` |
| Places | `findRoom(state, rng, rules)`, `pointAround(centre, bearing, distance)` |
| Rock setters | `setRockLocation`, `setRockSize`, `setRockAngularVelocity` |
| Ship actions | `spawnShip`, `destroyShip`, `fireBullet` |
| Ship setters | `setShipLocation`, `setShipYaw`, `setShipFiredAt`, `setShipAngularVelocity` |
| Collision | `detectCollisions(state)`, `handleCollisions(state, pairs, rng, hooks?)`, `greatCircleDistance(lat1, lng1, lat2, lng2, radius)` |
| Step | `step(state, inputs, dtMs, rng, hooks?)` |
| Worlds | `World`, `EARTH`, `WORLDS`, `worldOf(id)`, `isWorldId(value)`, `createWorld(id, radius)`, `angleOn(world, angle)`, `closenessOn(world, angle)`, `perWorld(workOut)` |
| Arena | `startArena(state, playerId, opponents, rng, rocks?)`, `isOpponent(player)`, `setOpponents(state, count)` |
| Overseer | `startOverseer(state, playerId, pilots, rng, rocks?)` |
| Copies | `copyGame(state)`, `startFromCopy(state, copy)` |
| Pilots | `Pilot`, `createRulePilot(rng, habits?)`, `createOpponentPilots(createPilot)`, `rollHabits(rng)`, `PilotHabits` |
| Constants | `MAX_SPEED`, `FRICTION_COEFFICIENT`, `TURN_RATE`, `ACCELERATION_RATE`, `MAX_DURATION`, `ROCK_LARGE_SIZE`, `ROCK_MEDIUM_SIZE`, `ROCK_SMALL_SIZE`, and more |

`createGame({ seed, hooks, world })` returns the game: its `state`, `tick(inputs, dtMs)` to move it on, `mutate(fn)` to change it between ticks, and `reseed(seed, playerId)` to start again with other random numbers.

The state is a plain object that changes in place on every tick, so no framework sees it change. To draw it, read it in a frame callback.

### More detail

- [docs/arena.md](docs/arena.md): a game against other ships on the whole globe, and the pilots that fly them
- [docs/overseer.md](docs/overseer.md): a world of pilots with one ship that nobody sees, and copies of a game
- [docs/worlds.md](docs/worlds.md): globes of other sizes, from Pluto to Jupiter
- [docs/collisions.md](docs/collisions.md): how hits are found and handled, and the order of a tick
- [docs/rocks.md](docs/rocks.md): where rocks come from, and the numbers that tune them
- [docs/seeding.md](docs/seeding.md): seeds, ids and repeatable games
- [docs/testing.md](docs/testing.md): how the tests are laid out, and which hooks are never called

### CJS

Legacy Node supports Common JS require syntax for imports.

```js
const { createGame } = require("@heygrady/hexagonoids-engine");

const { state, rng } = createGame();
```

## Development

Run these from the root of the repo:

```sh
# build this package, and what it depends on
yarn workspace @heygrady/hexagonoids-engine build

# format, lint and types; `format` fixes what it can
yarn workspace @heygrady/hexagonoids-engine check
yarn workspace @heygrady/hexagonoids-engine format

# test
yarn workspace @heygrady/hexagonoids-engine test
```
