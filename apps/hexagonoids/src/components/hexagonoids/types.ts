export type AppMode = 'play' | 'observe' | 'spawn-debug'

/** The corners of a flat shape, in order round it. */
export type Outline = ReadonlyArray<readonly [x: number, y: number]>
