let nextId = 0

export function generateId(prefix: string): string {
  return `${prefix}-${nextId++}`
}

export function resetIdCounter(): void {
  nextId = 0
}

/** The number of the next id. All ids of now have a lower one. */
export function getNextId(): number {
  return nextId
}

/** Make sure that no new id is one of these: all numbers below `id`. */
export function skipIdsBelow(id: number): void {
  nextId = Math.max(nextId, id)
}
