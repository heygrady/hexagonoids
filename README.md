# hexagonoids

> Asteroids on a Sphere.

A monorepo containing a 3D Asteroids-style game rendered on a hexagonal sphere,
along with a NEAT (NeuroEvolution of Augmenting Topologies) training system that
uses Tic-Tac-Toe as a demonstration environment for evolving neural network
agents.

- [Play Hexagonoids](https://hexagonoids.heygrady.com/)
- [Play Tic-Tac-Toe NEAT Demo](https://hexagonoids.heygrady.com/experiments/tictactoe)
- [Read the Hexagonoids Blog Post](https://heygrady.com/posts/2023-07-28-hexagonoids/)
- [Read the Tic-Tac-Toe NEAT Blog Post](https://heygrady.com/posts/2025-12-01-evolving-a-tic-tac-toe-ai-in-your-browser/)

## Purpose

- **3D Game Development**: Explore rendering games on spherical surfaces using
  hexagonal grids (H3) and Babylon.js
- **NEAT Training**: Demonstrate neural network evolution using a simple game
  environment (Tic-Tac-Toe)
- **Tournament Systems**: Implement rating systems (Glicko-2) and tournament
  formats (Swiss) for agent evaluation

## Workspaces

| Package                                                                 | Description                                                 |
| ----------------------------------------------------------------------- | ----------------------------------------------------------- |
| [@heygrady/hexagonoids-app](./apps/hexagonoids)                         | Main web application (Astro + SolidJS + Babylon.js)         |
| [@heygrady/hexagonoids-engine](./packages/hexagonoids-engine)           | The game without a display: state, physics and collisions   |
| [@heygrady/hexagonoids-environment](./packages/hexagonoids-environment) | What a NEAT agent sees and does in the game, and its score  |
| [@heygrady/hexagonoids-demo](./packages/hexagonoids-demo)               | Training and replay for agents that play Hexagonoids        |
| [@heygrady/h3-babylon](./packages/h3-babylon)                           | H3 hexagonal coordinates to Babylon.js Vector3 conversion   |
| [@heygrady/tictactoe-game](./packages/tictactoe-game)                   | Pure Tic-Tac-Toe game logic with multiple AI player types   |
| [@heygrady/tictactoe-environment](./packages/tictactoe-environment)     | NEAT environment adapter for training agents on Tic-Tac-Toe |
| [@heygrady/tictactoe-demo](./packages/tictactoe-demo)                   | Training pipeline and CLI for NEAT agents                   |
| [@heygrady/tournament-strategy](./packages/tournament-strategy)         | Swiss tournament and Glicko-2 rating implementations        |

## Quick Start

### Prerequisites

- Node.js 24 (the exact version is in `.node-version`)
- Yarn (the repo has its own copy, so any `yarn` command works)
- A GitHub token with `read:packages`, for the `@neat-evolution` packages.
  [development.md](./development.md) shows where to put it.

### Setup

```bash
# Clone the repository
git clone https://github.com/heygrady/hexagonoids.git
cd hexagonoids

# Install dependencies
yarn install

# Build all packages
yarn build
```

### Development

```bash
# Start the web app dev server
yarn dev

# Train agents to play Hexagonoids in the terminal
yarn demo train

# Train and play Tic-Tac-Toe agents in the terminal
yarn workspace @heygrady/tictactoe-demo start
yarn play
```

### Testing

```bash
# Run all tests
yarn test

# Run tests with coverage
yarn coverage

# Draw with the new renderer in Chromium, without a graphics card
yarn workspace @heygrady/hexagonoids-app playwright-core install --only-shell chromium # once
yarn test:browser

# Check formatting, lint, types and workspaces
yarn check

# Fix formatting and lint
yarn format
```

[AGENTS.md](./AGENTS.md) lists every command and what each package owns.
[development.md](./development.md) covers setup, releases and hosting.

## Architecture

```
hexagonoids/
├── apps/
│   └── hexagonoids/          # Main web application
├── packages/
│   ├── h3-babylon/           # H3 ↔ Babylon.js coordinate conversion
│   ├── hexagonoids-engine/   # Game state, physics and collisions
│   ├── hexagonoids-environment/ # What an agent sees, does and scores
│   ├── hexagonoids-demo/     # Hexagonoids training and replay
│   ├── tictactoe-game/       # Core game logic + AI players
│   ├── tictactoe-environment/# NEAT environment adapter
│   ├── tictactoe-demo/       # Training pipeline + CLI
│   ├── tournament-strategy/  # Tournament + rating systems
│   └── template-ts/          # Starting point for a new package
└── scripts/                  # The Vercel install script
```

### Package Dependencies

```
hexagonoids-demo
└── hexagonoids-environment
    └── hexagonoids-engine

tictactoe-demo
├── tictactoe-environment
│   └── tictactoe-game
└── tournament-strategy

hexagonoids-app
├── h3-babylon
├── hexagonoids-demo
└── tictactoe-demo
```

## License

MIT License - see [LICENSE](./LICENSE) for details.
