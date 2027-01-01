import { yearLabel } from '../../format/dates.ts'
import type { Filing, Finding } from '../types.ts'

/** Says where a new shareholder count first appears. It never suggests why it changed. */
export function noteShareholders(filings: Filing[]): Finding[] {
  const counts = new Map<number, { count: number; filing: Filing }>()
  const returns = filings
    .filter((f) => f.kind === 'annual-return')
    .sort((a, b) => a.year! - b.year! || (a.date.iso ?? '').localeCompare(b.date.iso ?? ''))
  for (const filing of returns) {
    const count = filing.original.shareholders
    if (typeof count === 'number') counts.set(filing.year!, { count, filing })
  }
  const years = [...counts.keys()]
  return years.flatMap((year, i): Finding[] => {
    const before = years[i - 1]
    if (before === undefined) return []
    const [was, now] = [counts.get(before)!.count, counts.get(year)!.count]
    if (was === now) return []
    const number = (value: number) => value.toLocaleString('en-IN')
    return [
      {
        rule: 'shareholders',
        group: 'note',
        severity: 3,
        years: [year],
        filingIds: [counts.get(before)!.filing.id, counts.get(year)!.filing.id],
        title: `The number of shareholders changed from ${number(was)} to ${number(now)}`,
        filed: `${number(was)} in ${yearLabel(before)} and ${number(now)} in ${yearLabel(year)}.`,
        why:
          year - before > 1
            ? `The change first appears in this annual return. The one before it in this file is for ${yearLabel(before)}, so we can't tell which year it happened.`
            : `The change first appears in this annual return. The ${yearLabel(before)} one showed ${number(was)}.`,
        handled: 'Noted beside the year.',
        question: null,
      },
    ]
  })
}
