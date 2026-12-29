import path from 'node:path'

import solid from '@astrojs/solid-js'
import vercel from '@astrojs/vercel'
import telemetry from '@heygrady/astro-telemetry'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'

// https://astro.build/config
export default defineConfig({
  integrations: [solid(), telemetry()],
  // Old links to removed modes open normal play.
  redirects: {
    '/mode/record': '/',
    '/mode/playback': '/',
    '/mode/play': '/',
    '/mode/observe': '/',
    '/mode/spawn-debug': '/',
  },
  adapter: vercel({
    analytics: true,
  }),
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      dedupe: [
        'tone',
        'solid-js',
        '@solidjs/web',
        'standardized-audio-context',
      ],
    },
    optimizeDeps: {
      // Imported only by worker/worklet files (population.worker.ts &
      // tone-synth.worklet.ts); pre-bundle up front so a cold dev server
      // does not re-optimize and reload the page when Arena or music starts.
      include: [
        '@neat-evolution/evaluation-schedule',
        '@neat-evolution/evolution-optimizer',
        '@heygrady/tone-rack-wasm/worklet',
      ],
    },
    build: {
      sourcemap: true,
    },
    server: {
      fs: {
        allow: [
          path.resolve('../..'), // Repo root
        ],
      },
    },
  },
})
