import path from 'node:path'

import solid from '@astrojs/solid-js'
import vercel from '@astrojs/vercel'
import telemetry from '@heygrady/astro-telemetry'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'

// https://astro.build/config
export default defineConfig({
  integrations: [solid(), telemetry()],
  // Old links to the removed Record and Playback modes open normal play.
  redirects: {
    '/mode/record': '/',
    '/mode/playback': '/',
  },
  adapter: vercel({
    analytics: true,
  }),
  vite: {
    plugins: [tailwindcss()],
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
