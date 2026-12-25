/**
 * Gives Tone.js a real Web Audio engine in Node. Import it before anything that
 * loads Tone.js, so tests can check what is heard instead of calls on a mock.
 */
import * as webAudio from 'node-web-audio-api'

const scope = globalThis as unknown as Record<string, unknown>

// No speaker: a CI machine has no sound card, and nobody wants to hear the tests.
// TypeScript's own types do not have `sinkId` yet.
const silent: AudioContextOptions & { sinkId: { type: 'none' } } = {
  sinkId: { type: 'none' },
}
scope.AudioContext ??= class extends webAudio.AudioContext {
  constructor(options?: AudioContextOptions) {
    super({ ...silent, ...options })
  }
}
for (const [name, value] of Object.entries(webAudio)) {
  if (/^[A-Z]/.test(name)) scope[name] ??= value
}
