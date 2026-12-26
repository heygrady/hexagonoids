export const mean = (values: readonly number[]): number => {
  if (values.length === 0) {
    throw new Error('Cannot calculate mean of empty values')
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length
}
