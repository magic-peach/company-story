import { yearLabel, yearRanges } from '../../format/dates.ts'
import { formatFiled, formatInr, formatProfit, toInr } from '../../format/rupees.ts'
import type { Finding, Unit, YearAccounts, YearDoubt } from '../types.ts'

/** Revenue moving this many times over between two sets of accounts is a "break". */
const BREAK = 20
/** A corrected figure must land within this many times of its neighbours. */
const FIT = 5
/** The units Indian filings commonly use, so the ones likely to be confused. */
const COMMON_UNITS: Unit[] = ['rupees', 'lakhs', 'crores']

interface Point {
  year: number
  revenue: number
  accounts: YearAccounts
}

interface Break {
  /** Index of the point after the break. */
  at: number
  /** True when years are missing between the two points. */
  acrossGap: boolean
}

/**
 * Looks for a year whose unit is probably wrong.
 *
 * A mistake is "likely" only when one or two years sit between trusted
 * neighbours on both sides, most years in the file agree with those neighbours,
 * and exactly one other unit makes them fit. Any other sudden jump is reported as
 * unclear, because real growth or decline could explain it.
 */
export function detectUnitSlips(accounts: YearAccounts[]): {
  doubts: Map<number, YearDoubt>
  findings: Finding[]
} {
  const doubts = new Map<number, YearDoubt>()
  const findings: Finding[] = []
  const points = accounts
    .map((a): Point => ({ year: a.year, revenue: a.chosen.accounts!.revenue.inr, accounts: a }))
    .filter((p) => p.revenue > 0)

  const trusted = findTrusted(points)
  const likely = findLikely(points, trusted)
  for (const { run, before, after, unit } of likely) {
    for (const point of run) {
      const { revenue, profit } = point.accounts.chosen.accounts!
      doubts.set(point.year, {
        kind: 'likely-unit',
        likelyUnit: unit,
        revenueInr: toInr(revenue.filed, unit),
        profitInr: toInr(profit.filed, unit),
      })
    }
    findings.push(likelyFinding(run, before, after, unit))
  }

  const rest = points.filter((p) => !doubts.has(p.year))
  const unclear = rest.filter((p) => !trusted.has(p))
  for (const point of unclear) doubts.set(point.year, { kind: 'unclear' })
  if (unclear.length > 0) findings.push(unclearFinding(unclear, rest))
  return { doubts, findings }
}

function findBreaks(points: Point[]): Break[] {
  const breaks: Break[] = []
  for (let at = 1; at < points.length; at++) {
    const from = points[at - 1]!
    const to = points[at]!
    if (timesApart(from.revenue, to.revenue) >= BREAK)
      breaks.push({ at, acrossGap: to.year - from.year > 1 })
  }
  return breaks
}

/** Splits the years into runs that agree with each other. */
function splitAt(points: Point[], breaks: Break[]): Point[][] {
  const edges = [0, ...breaks.map((b) => b.at), points.length]
  return edges.slice(1).map((end, i) => points.slice(edges[i], end))
}

/**
 * Groups runs that agree with each other, even when a jump sits between them,
 * and returns the group holding most of the years. No majority means no years
 * can be trusted over the others.
 */
function findTrusted(points: Point[]): Set<Point> {
  const groups: Point[][] = []
  for (const run of splitAt(points, findBreaks(points))) {
    const group = groups.find((g) => timesApart(g.at(-1)!.revenue, run[0]!.revenue) < BREAK)
    if (group) group.push(...run)
    else groups.push([...run])
  }
  return new Set(groups.find((g) => g.length > points.length / 2))
}

function findLikely(points: Point[], trusted: Set<Point>) {
  const breaks = findBreaks(points)
  const runs = splitAt(points, breaks)
  return runs.flatMap((run, i) => {
    const left = breaks[i - 1]
    const right = breaks[i]
    if (!left || !right || left.acrossGap || right.acrossGap) return []
    if (run.length > 2 || (run.length === 2 && run[1]!.year - run[0]!.year > 1)) return []
    const before = runs[i - 1]!.at(-1)!
    const after = runs[i + 1]![0]!
    if (trusted.has(run[0]!) || !trusted.has(before) || !trusted.has(after)) return []
    const units = COMMON_UNITS.filter((unit) => {
      const chain = [before.revenue, ...run.map((p) => inUnit(p, unit)), after.revenue]
      return chain.every((value, j) => j === 0 || timesApart(chain[j - 1]!, value) <= FIT)
    })
    return units.length === 1 ? [{ run, before, after, unit: units[0]! }] : []
  })
}

const timesApart = (a: number, b: number) => Math.max(a, b) / Math.min(a, b)
const inUnit = (p: Point, unit: Unit) => toInr(p.accounts.chosen.accounts!.revenue.filed, unit)

function filedFigures(p: Point): string {
  const { unit, revenue, profit } = p.accounts.chosen.accounts!
  return `${yearLabel(p.year)}: revenue ${formatFiled(revenue.filed, unit)}, ${profit.filed < 0 ? '' : 'profit '}${formatFiled(profit.filed, unit)}`
}

function likelyFinding(run: Point[], before: Point, after: Point, unit: Unit): Finding {
  const years = run.map((p) => p.year)
  const label = yearRanges(years)
  const likely = run.map((p) => {
    const profit = toInr(p.accounts.chosen.accounts!.profit.filed, unit)
    const figures = `revenue ${formatInr(inUnit(p, unit))}, ${profit < 0 ? '' : 'profit '}${formatProfit(profit)}`
    return run.length > 1 ? `${yearLabel(p.year)}: ${figures}` : figures
  })
  return {
    rule: 'unit-slip',
    group: 'ask',
    severity: 1,
    years,
    filingIds: run.map((p) => p.accounts.chosen.id),
    title: `The unit for ${label} looks wrong`,
    filed: `${run.map(filedFigures).join('. ')}.`,
    why: `Revenue was ${formatInr(before.revenue)} in ${yearLabel(before.year)} and ${formatInr(after.revenue)} in ${yearLabel(after.year)}. In ${unit}, ${label} would fit between them.`,
    handled: `Kept the filed values and showed these as likely: ${likely.join('; ')}. Left ${label} out of growth figures.`,
    question: `Should the ${label} accounts be in ${unit}?`,
  }
}

function unclearFinding(unclear: Point[], all: Point[]): Finding {
  const years = unclear.map((p) => p.year)
  const label = yearRanges(years)
  const jumps = findBreaks(all).map(({ at }) => {
    const from = all[at - 1]!
    const to = all[at]!
    return `${formatInr(from.revenue)} in ${yearLabel(from.year)} to ${formatInr(to.revenue)} in ${yearLabel(to.year)}`
  })
  return {
    rule: 'unit-slip',
    group: 'ask',
    severity: 1,
    years,
    filingIds: unclear.map((p) => p.accounts.chosen.id),
    title: `We can't tell if the figures for ${label} are right`,
    filed: `Revenue goes from ${jumps.join(', and from ')}.`,
    why: "The change is unusually large. It could be a wrong unit or a real change, and the other years don't settle it.",
    handled: `Showed the filed values without suggesting others. Left ${label} out of growth figures.`,
    question: `Are the amounts and units for ${label} correct?`,
  }
}
