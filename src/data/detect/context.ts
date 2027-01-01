import { financialYearOf, formatDate, yearLabel } from '../../format/dates.ts'
import type { Filing, Finding, YearAccounts } from '../types.ts'

const DAY = 86_400_000
/** Days beyond the company's own usual timing before we mention it. */
const NOTICEABLE = 45

/**
 * Compares each year's first accounts with the company's usual timing. It never
 * says "late": deadlines move (for 2019-20, MCA General Circular 04/2021 waived
 * extra fees up to 15 Feb 2021), so that needs a source this file doesn't have.
 */
export function noteFilingTime(accounts: YearAccounts[]): Finding[] {
  const timed = accounts.flatMap(({ year, chosen, others }) => {
    const first = [...others, chosen].find((f) => f.date.iso)
    if (!first) return []
    return [{ year, first, days: (Date.parse(first.date.iso!) - Date.UTC(year + 1, 2, 31)) / DAY }]
  })
  if (timed.length < 4) return []
  const usual = timed.map((t) => t.days).sort((a, b) => a - b)[Math.floor(timed.length / 2)]!
  return timed
    .filter((t) => t.days > usual + NOTICEABLE)
    .map(({ year, first }) => ({
      rule: 'filing-time',
      group: 'note',
      severity: 3,
      years: [year],
      filingIds: [first.id],
      title: `The ${yearLabel(year)} accounts were filed on ${formatDate(first.date.iso!)}, later in the year than the others.`,
      filed: `Filed ${formatDate(first.date.iso!)}.`,
      why: '', // the title says it all
      handled: "Noted only. We haven't checked the deadline for that year.",
      question: null,
    }))
}

export function notePartYear(filings: Filing[], accounts: YearAccounts[]): Finding[] {
  const formed = filings.find((f) => f.kind === 'incorporation' && f.date.iso)
  if (!formed) return []
  const iso = formed.date.iso!
  const year = financialYearOf(iso)
  if (iso.slice(5) === '04-01' || !accounts.some((a) => a.year === year)) return []
  return [
    {
      rule: 'part-year',
      group: 'note',
      severity: 3,
      years: [year],
      filingIds: [formed.id],
      title: `${yearLabel(year)} was a part year`,
      filed: `The company was formed on ${formatDate(iso)}.`,
      why: `Its first accounts cover less than 12 months, so growth into ${yearLabel(year + 1)} looks larger than it was.`,
      handled: 'Noted beside the year.',
      question: null,
    },
  ]
}
