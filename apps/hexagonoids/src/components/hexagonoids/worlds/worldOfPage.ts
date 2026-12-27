import {
  EARTH,
  isWorldId,
  type World,
  worldOf,
} from '@heygrady/hexagonoids-engine'

/** The world that the address of the page asks for, as in `?world=moon`. No menu says so: it is there to try the worlds. */
export function worldOfPage(): World {
  if (typeof window === 'undefined') return EARTH
  const id = new URLSearchParams(window.location.search).get('world')
  return isWorldId(id) ? worldOf(id) : EARTH
}
