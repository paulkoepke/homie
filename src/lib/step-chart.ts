/** Two to five round numbers whose range contains all values, which are not negative. */
export function roundTicks(values: number[]): number[] {
  const min = Math.min(...values)
  const max = Math.max(...values)
  // Equal values still need some range around them.
  const rawStep = (max - min || max / 5 || 1) / 3
  const magnitude = 10 ** Math.floor(Math.log10(rawStep))
  const step = magnitude * ([1, 2, 5].find((factor) => factor * magnitude >= rawStep) ?? 10)
  let first = Math.floor(min / step)
  let last = Math.ceil(max / step)
  if (first === last) {
    first = Math.max(first - 1, 0)
    last += 1
  }
  // Rounding removes errors like 0.30000000000000004.
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toFixed(6)))
}

/** Where a date is between two others, from 0 to 1. On a single day, that is 1. */
export function datePosition(date: string, first: string, last: string): number {
  const [value, start, end] = [date, first, last].map((text) => Date.parse(text))
  return end === start ? 1 : (value - start) / (end - start)
}

/** From old to new with one entry per day, the first of each day in the given order. */
export function onePerDay<T extends { date: string }>(latestFirst: T[]): T[] {
  return latestFirst
    .filter(({ date }, index) => date !== latestFirst[index - 1]?.date)
    .toReversed()
}
