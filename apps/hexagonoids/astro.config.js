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
      // Imported only by population.worker.ts; pre-bundle up front so a cold dev server
      // does not re-optimize and reload the page when the player first opens Arena.
      include: [
        '@neat-evolution/evaluation-schedule',
        '@neat-evolution/evolution-optimizer',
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
