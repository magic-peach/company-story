import { formatDate, joinWords, yearLabel } from '../../format/dates.ts'
import { formatInr } from '../../format/rupees.ts'
import { groupBy } from '../groupBy.ts'
import type { Filing, Finding, YearAccounts } from '../types.ts'

const markedRevised = (f: Filing) =>
  typeof f.original.note === 'string' && /\b(revis|amend|restat)/i.test(f.original.note)

function figures(f: Filing): string {
  const { revenue, profit } = f.accounts!
  return `revenue ${formatInr(revenue.inr)}, ${profit.inr < 0 ? 'loss' : 'profit'} ${formatInr(Math.abs(profit.inr))}`
}

/** "raised revenue by ₹10 lakh and cut profit by ₹1.7 lakh" */
function whatChanged(from: Filing, to: Filing): string {
  const [oldRevenue, newRevenue] = [from.accounts!.revenue.inr, to.accounts!.revenue.inr]
  const [oldProfit, newProfit] = [from.accounts!.profit.inr, to.accounts!.profit.inr]
  // Rounded to the paisa, because subtraction brings back floating-point noise.
  const by = (a: number, b: number) => formatInr(Math.round(Math.abs(a - b) * 100) / 100)
  const parts: string[] = []
  if (newRevenue !== oldRevenue)
    parts.push(`${newRevenue > oldRevenue ? 'raised' : 'cut'} revenue by ${by(newRevenue, oldRevenue)}`)
  if (newProfit !== oldProfit) {
    if (oldProfit >= 0 && newProfit >= 0)
      parts.push(`${newProfit > oldProfit ? 'raised' : 'cut'} profit by ${by(newProfit, oldProfit)}`)
    else if (oldProfit <= 0 && newProfit <= 0)
      parts.push(`${newProfit < oldProfit ? 'increased' : 'reduced'} the loss by ${by(newProfit, oldProfit)}`)
    else
      parts.push(
        newProfit < 0
          ? `turned a profit of ${formatInr(oldProfit)} into a loss of ${formatInr(-newProfit)}`
          : `turned a loss of ${formatInr(-oldProfit)} into a profit of ${formatInr(newProfit)}`,
      )
  }
  return joinWords(parts)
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
          ? `The revision ${whatChanged(others.at(-1)!, chosen)}. The file gives no reason.`
          : "Nothing in the file settles which set is final.",
      handled: same
        ? `Used ${chosen.id}.`
        : certain
          ? `Used the revised figures (${chosen.id}). The earlier ones are shown here.`
          : `Showed ${chosen.id}, marked the year as unclear and left it out of growth figures.`,
      question: same ? null : certain ? `Why were the ${label} accounts revised?` : `Which ${label} accounts are final?`,
    })
    if (certain && !same)
      findings.push({
        rule: 'revised-accounts',
        group: 'note',
        severity: 3,
        years: [year],
        filingIds: [chosen.id],
        title: `These are the revised figures, filed on ${formatDate(chosen.date.iso!)}.`,
        filed: '',
        why: '',
        handled: '',
        question: null,
      })
  }
  return { accounts, findings }
}
