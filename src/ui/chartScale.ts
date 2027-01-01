import type { StoryYear } from '../data/types.ts'

export type Measure = 'revenue' | 'profit'

export interface Bar {
  /** Distance of the bar's left edge and its width, as shares of the plot (0 to 1). */
  start: number
  size: number
  /** The value is larger than the scale, which only happens for a doubtful year. */
  beyond: boolean
}

const valueOf = (year: StoryYear, measure: Measure): number | null => {
  if (!year.figures) return null
  const source = year.figures.likely ?? year.figures
  return measure === 'revenue' ? source.revenueInr : source.profitInr
}

/**
 * Places each year's bar. A doubtful figure can be 100 times too big, so the
 * scale comes from the other years and the doubtful bar stops at the edge.
 */
export function placeBars(years: StoryYear[], measure: Measure): { zero: number; bars: Map<number, Bar> } {
  const sure = years.filter((y) => y.figures && y.status !== 'unclear')
  const values = (sure.length > 0 ? sure : years).flatMap((y) => valueOf(y, measure) ?? [])
  const low = Math.min(0, ...values)
  const high = Math.max(0, ...values)
  const span = high - low || 1
  const zero = -low / span
  const bars = new Map<number, Bar>()
  for (const year of years) {
    const value = valueOf(year, measure)
    if (value === null) continue
    const end = Math.min(high, Math.max(low, value))
    bars.set(year.year, { start: (Math.min(0, end) - low) / span, size: Math.abs(end) / span, beyond: end !== value })
  }
  return { zero, bars }
}
