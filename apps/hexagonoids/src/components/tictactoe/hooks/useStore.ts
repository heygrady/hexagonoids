import type { ReadableAtom } from 'nanostores'
import { type Accessor, createSignal, onCleanup } from 'solid-js'

/** Read a nanostore as a Solid signal. `@nanostores/solid` works with Solid 1 only. */
export const useStore = <T extends object>(
  $store: ReadableAtom<T>
): Accessor<T> => {
  const [value, setValue] = createSignal($store.get() as Exclude<T, Function>)
  onCleanup($store.listen((next) => setValue(() => next)))
  return value
}
