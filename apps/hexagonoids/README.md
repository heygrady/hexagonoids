# @heygrady/hexagonoids-app

The main web application for the hexagonoids project, featuring a 3D Asteroids-style game rendered on a hexagonal sphere and an interactive Tic-Tac-Toe demo for training and playing against NEAT neural network agents.

Built with Astro, SolidJS, Babylon Lite, and Tailwind CSS.

## Features

### Hexagonoids Game

A 3D Asteroids clone rendered on a spherical surface using H3 hexagonal grids:

- Navigate a ship across a hexagonal sphere
- Destroy asteroids while avoiding collisions
- Keyboard controls for movement and shooting
- Pause with Esc, or by going to another window or tab
- One main menu, with settings
- An arena as large as the globe, in games of three rounds: against up to 10 other ships that shoot back and that learn
  when they die, or alone with more and more rocks
- Overseer: watch over a world of up to 30 such ships, which do not see you
- The best 10 scores alone and with opponents, kept in your own browser
- Sound effects, which start with the first key press and can be turned off in the settings
- Needs a browser with WebGPU, and says so in one that has none

### Tic-Tac-Toe NEAT Demo

An interactive demonstration of NEAT neural network training:

- Watch agents evolve in real-time in the browser
- Play against trained AI opponents
- Configure training parameters and algorithms
- Support for NEAT, CPPN, HyperNEAT, ES-HyperNEAT, and DES-HyperNEAT

## Technology Stack

- **[Astro](https://astro.build/)**: Static site generation with islands architecture
- **[SolidJS](https://www.solidjs.com/)**: Reactive UI components
- **[Babylon Lite](https://www.babylonjs.com/lite/)**: draws the game, with WebGPU
- **[H3](https://h3geo.org/)**: Hexagonal hierarchical geospatial indexing
- **[Tailwind CSS](https://tailwindcss.com/)** + **[DaisyUI](https://daisyui.com/)**: Styling
- **[Nanostores](https://github.com/nanostores/nanostores)**: State of the tic-tac-toe page
- **[Tone.js](https://tonejs.github.io/)**: Sound, through `@heygrady/solid-tone`

## Pages

| Route | Description |
|-------|-------------|
| `/` | Hexagonoids 3D game |
| `/experiments/tictactoe` | Tic-Tac-Toe NEAT training demo |

## Development

### Prerequisites

From the monorepo root:

```bash
# Install all dependencies
yarn install

# Build all required packages
yarn build:packages
```

### Commands

```bash
# Start the development server, with the packages in watch mode
yarn dev

# Or start the site alone
yarn workspace @heygrady/hexagonoids-app dev

# Build for production
yarn workspace @heygrady/hexagonoids-app build

# Preview production build
yarn workspace @heygrady/hexagonoids-app preview

# Format, lint and type check
yarn workspace @heygrady/hexagonoids-app check

# Lint
yarn workspace @heygrady/hexagonoids-app lint

# Fix formatting and lint
yarn workspace @heygrady/hexagonoids-app format
```

## Project Structure

```
src/
├── components/
│   ├── hexagonoids/       # 3D game components
│   │   ├── canvas/        # The canvas, and when a picture is drawn
│   │   ├── engine/        # Connects the game engine, the keys and the pictures
│   │   ├── frame/         # Works out each picture, and the exact crash check
│   │   ├── render/        # Draws, with Babylon Lite
│   │   ├── ship/, rock/   # Outlines
│   │   ├── menu/          # Menus, keyboard, settings and high scores
│   │   ├── modes/         # The game, observe mode and spawn debug
│   │   ├── training/      # Pilots that learn in the background
│   │   └── sound/         # Sound effects
│   └── tictactoe/         # NEAT demo components
│       ├── stores/        # Game and training state
│       ├── hooks/         # SolidJS hooks
│       ├── train.worker.ts # Runs in the training workers
│       └── *.tsx          # UI components
├── layouts/
│   └── Layout.astro       # Base page layout
└── pages/
    ├── index.astro        # Hexagonoids game
    └── experiments/
        └── tictactoe.astro # NEAT training demo
```

More detail:

- [docs/structure.md](docs/structure.md): how the game is put together, the menus, the modes and the
  observe-mode options
- [docs/testing.md](docs/testing.md): how to test Solid hooks and the pictures
- [docs/babylon-lite.md](docs/babylon-lite.md): how to upgrade Babylon Lite, compare pictures and measure the site

## Key Dependencies

### Internal Packages

- **@heygrady/hexagonoids-engine**: the rules of the game
- **@heygrady/solid-tone**: sound
- **@heygrady/tictactoe-game**: Game logic and AI players
- **@heygrady/tictactoe-environment**: NEAT environment adapter
- **@heygrady/tictactoe-demo**: Training utilities

### External

- **@neat-evolution/\***: NEAT algorithm implementations
- **h3-js**: Hexagonal geospatial indexing
- **@babylonjs/lite**: 3D rendering
- **solid-js**: Reactive UI framework

## Configuration

### Astro Config

The app uses Astro with:

- SolidJS integration for reactive components
- Tailwind CSS for styling
- Vercel adapter for deployment

## Deployment

The app is deployed to Vercel. Production build:

```bash
yarn workspace @heygrady/hexagonoids-app build
```

Output is in `dist/` directory.

## License

MIT License - see [LICENSE](../../LICENSE) for details.
