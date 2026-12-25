/**
 * Gives Tone.js a real Web Audio engine in Node. Import it before anything that
 * loads Tone.js, so tests can check what is heard instead of calls on a mock.
 */
import * as webAudio from 'node-web-audio-api'

const scope = globalThis as unknown as Record<string, unknown>
for (const [name, value] of Object.entries(webAudio)) {
  if (/^[A-Z]/.test(name)) scope[name] ??= value
}
