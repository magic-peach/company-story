import { formatDate, yearLabel } from '../../format/dates.ts'
import { formatInr } from '../../format/rupees.ts'
import { groupBy } from '../groupBy.ts'
import type { Filing, Finding, YearAccounts } from '../types.ts'

const markedRevised = (f: Filing) =>
  typeof f.original.note === 'string' && /\b(revis|amend|restat)/i.test(f.original.note)

function figures(f: Filing): string {
  const { revenue, profit } = f.accounts!
  return `revenue ${formatInr(revenue.inr)}, ${profit.inr < 0 ? 'loss' : 'profit'} ${formatInr(Math.abs(profit.inr))}`
}

/** Picks one set of accounts per year and reports any year that had a choice. */
export function chooseAccounts(filings: Filing[]): { accounts: YearAccounts[]; findings: Finding[] } {
  const accounts: YearAccounts[] = []
  const findings: Finding[] = []
  const byYear = groupBy(filings.filter((f) => f.kind === 'accounts'), (f) => f.year!)

  for (const [year, versions] of [...byYear].sort(([a], [b]) => a - b)) {
    // Undated versions sort first, so they are never picked as the latest.
    const ordered = [...versions].sort(
      (a, b) => (a.date.iso ?? '').localeCompare(b.date.iso ?? '') || a.position - b.position,
    )
    const chosen = ordered.at(-1)!
    const others = ordered.slice(0, -1)
    const same = others.every(
      (o) =>
        o.accounts!.revenue.inr === chosen.accounts!.revenue.inr &&
        o.accounts!.profit.inr === chosen.accounts!.profit.inr,
    )
    const clearlyLatest =
      ordered.every((f) => f.date.kind === 'standard' || f.date.kind === 'reformatted') &&
      others.every((o) => o.date.iso! < chosen.date.iso!)
    const certain = same || (clearlyLatest && markedRevised(chosen))
    accounts.push({ year, chosen, others, certain })
    if (others.length === 0) continue

    const label = yearLabel(year)
    findings.push({
      rule: 'revised-accounts',
      group: same ? 'tidied' : 'ask',
      severity: certain ? 3 : 1,
      years: [year],
      filingIds: ordered.map((f) => f.id),
      title: same
        ? `${label} accounts were filed more than once with the same figures`
        : `${label} has ${ordered.length} different sets of accounts`,
      filed: `${ordered
        .map((f) => `${f.id}${f.date.iso ? `, ${formatDate(f.date.iso)}` : ''}${markedRevised(f) ? ', marked revised' : ''}: ${figures(f)}`)
        .join('. ')}.`,
      why: same
        ? 'The figures match, so nothing changes.'
        : certain
          ? 'The later set is marked as a revision, but the file gives no reason for the change.'
          : "Nothing in the file settles which set is final.",
      handled: same
        ? `Used ${chosen.id}.`
        : certain
          ? `Used the revised figures (${chosen.id}). The earlier ones are shown here.`
          : `Showed ${chosen.id}, marked the year as unclear and left it out of growth figures.`,
      question: same ? null : certain ? `Why were the ${label} accounts revised?` : `Which ${label} accounts are final?`,
    })
  }
  return { accounts, findings }
}
