// Runs in the page before anything else. It takes over the clock, the random numbers and the frame
// loop, so a game plays out the same every time and a script can say when the next frame happens.
;(() => {
  const real = {
    frame: window.requestAnimationFrame.bind(window),
    now: performance.now.bind(performance),
    random: Math.random.bind(Math),
  }
  let now = 1000
  let frames = 0
  let nextId = 1
  let random = 1
  let playing = false
  const held = new Set()
  const waiting = new Map()

  window.requestAnimationFrame = (callback) => {
    waiting.set(nextId, callback)
    return nextId++
  }
  window.cancelAnimationFrame = (id) => waiting.delete(id)
  performance.now = () => now
  Date.now = () => 1_700_000_000_000 + now
  Math.random = () => {
    random = (random + 0x6d2b79f5) | 0
    let t = Math.imul(random ^ (random >>> 15), 1 | random)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  // The engine takes its seed from here.
  crypto.getRandomValues = (array) => array.fill(12345)

  /** Let everything that waits for a frame draw again. No time passes. */
  const redraw = () => {
    const callbacks = [...waiting.values()]
    waiting.clear()
    for (const callback of callbacks) callback(now)
  }

  const step = (milliseconds) => {
    now += milliseconds
    frames++
    // Start each frame's random numbers afresh. One extra call then spoils one frame, not the game. Loading takes
    // a different number of frames each time, so they all get the same numbers.
    random = playing ? frames * 7919 : 1
    redraw()
  }

  window.clock = {
    real,
    step,
    redraw,
    get frames() {
      return frames
    },
    /** Play frames, pressing the keys that `keys(frame)` asks for. One frame per real one. */
    async play(count, milliseconds, afterEach) {
      // Waiting for a page to load takes a different number of frames each time.
      if (!playing) frames = 0
      playing = true
      const start = frames
      while (frames - start < count) {
        const wanted = window.keysAt(frames)
        for (const key of [
          'ArrowLeft',
          'ArrowRight',
          'ArrowUp',
          'ArrowDown',
          ' ',
        ]) {
          if (wanted.has(key) === held.has(key)) continue
          const type = wanted.has(key) ? 'keydown' : 'keyup'
          if (wanted.has(key)) held.add(key)
          else held.delete(key)
          window.dispatchEvent(new KeyboardEvent(type, { key }))
        }
        const began = real.now()
        step(milliseconds)
        afterEach?.(real.now() - began)
        await new Promise((resolve) => real.frame(resolve))
      }
    },
  }

  // Someone who turns, thrusts and fires. The space bar at frame 40 starts the game. The arena is the second
  // row of the menu, and has a menu of its own.
  window.keysAt = (frame) => {
    const isArena = window.game === 'arena'
    if (isArena && frame === 32) return new Set(['ArrowDown'])
    if (frame === 40 || (isArena && frame === 48)) return new Set([' '])
    if (frame < 60) return new Set()
    let a = Math.imul(Math.floor(frame / 12) + 1, 0x9e3779b1)
    a = Math.imul(a ^ (a >>> 15), 0x85ebca6b)
    a ^= a >>> 13
    const keys = new Set()
    if ((a & 7) < 2) keys.add('ArrowLeft')
    else if ((a & 7) < 4) keys.add('ArrowRight')
    if (((a >>> 3) & 7) < 4) keys.add('ArrowUp')
    if (((a >>> 6) & 7) < 6) keys.add(' ')
    return keys
  }
})()
