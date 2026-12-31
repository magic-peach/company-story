import { formatDate, yearLabel } from '../../format/dates.ts'
import { formatInr } from '../../format/rupees.ts'
import { normalise, readText } from '../read.ts'
import type { Filing, Finding } from '../types.ts'

type Dated = Filing & { date: { iso: string } }
const isDated = (f: Filing): f is Dated => f.date.iso !== null

/** Events whose filed dates can't all be right. */
export function detectEventOrder(filings: Filing[]): Finding[] {
  const dated = filings.filter(isDated)
  return [...loans(filings, dated), ...beforeCompanyExisted(dated), ...beforeYearEnded(dated)]
}

function loans(all: Filing[], dated: Dated[]): Finding[] {
  const lenderOf = (f: Filing) => normalise(readText(f.original.lender) ?? '')
  return dated
    .filter((f) => f.kind === 'loan-repaid')
    .flatMap((repaid): Finding[] => {
      const registered = all.filter((f) => f.kind === 'loan-registered' && lenderOf(f) === lenderOf(repaid))
      if (registered.some((f) => !isDated(f) || f.date.iso <= repaid.date.iso)) return []
      const lender = readText(repaid.original.lender) ?? 'an unnamed lender'
      const amount = repaid.original.amount_inr
      const sum = typeof amount === 'number' ? ` of ${formatInr(amount)}` : ''
      const first = registered.filter(isDated).sort((a, b) => a.date.iso.localeCompare(b.date.iso))[0]
      if (!first)
        return [
          finding(repaid, [repaid.id], {
            title: 'A loan was repaid that this file never shows starting',
            filed: `Repayment${sum} to ${lender}, dated ${formatDate(repaid.date.iso)}.`,
            why: 'There is no loan from this lender in the file.',
            handled: 'Showed the repayment as filed.',
            question: `When was the ${lender} loan taken?`,
          }),
        ]
      const hint = possibleYear(repaid, dated, first.date.iso)
      return [
        finding(repaid, [first.id, repaid.id], {
          title: 'A loan is shown as repaid before it was registered',
          filed: `${lender} loan registered ${formatDate(first.date.iso)} (${first.id}). Repayment${sum} dated ${formatDate(repaid.date.iso)} (${repaid.id}).`,
          why: `A loan can't be repaid before it starts.${hint}`,
          handled: "Kept both dates as filed. We don't say whether the loan is still open.",
          question: `When was the ${lender} loan repaid?`,
        }),
      ]
    })
}

/**
 * When IDs otherwise run in date order, a filing's neighbours by ID suggest
 * when it was really filed. Returns a sentence only if exactly one other year
 * fits between them, and it would put the events in a possible order.
 */
function possibleYear(suspect: Dated, dated: Dated[], notBefore: string): string {
  const split = (id: string) => /^(.*?)(\d+)$/.exec(id)
  const own = split(suspect.id)
  if (!own) return ''
  const others = dated
    .filter((f) => f.id !== suspect.id && split(f.id)?.[1] === own[1])
    .map((f) => ({ id: f.id, number: Number(split(f.id)![2]), iso: f.date.iso }))
    .sort((a, b) => a.number - b.number)
  const inOrder = others.filter((f, i) => i > 0 && others[i - 1]!.iso <= f.iso).length
  if (others.length < 5 || inOrder / (others.length - 1) < 0.85) return ''

  const position = Number(own[2])
  const before = others.filter((f) => f.number < position).at(-1)
  const after = others.find((f) => f.number > position)
  if (!before || !after || before.iso > after.iso) return ''
  if (suspect.date.iso >= before.iso && suspect.date.iso <= after.iso) return ''
  const monthDay = suspect.date.iso.slice(4)
  const fits: string[] = []
  for (let year = Number(before.iso.slice(0, 4)); year <= Number(after.iso.slice(0, 4)); year++) {
    const iso = `${year}${monthDay}`
    if (iso >= before.iso && iso <= after.iso && iso >= notBefore) fits.push(String(year))
  }
  const where = ` Its ID falls between ${before.id} (${formatDate(before.iso)}) and ${after.id} (${formatDate(after.iso)})`
  return fits.length === 1
    ? `${where}, so ${fits[0]} may have been mistyped as ${suspect.date.iso.slice(0, 4)}. That is only a possibility.`
    : `${where}, so its date may be wrong.`
}

function beforeCompanyExisted(dated: Dated[]): Finding[] {
  const formed = dated.find((f) => f.kind === 'incorporation')
  if (!formed) return []
  return dated
    .filter((f) => f.date.iso < formed.date.iso)
    .map((f) =>
      finding(f, [formed.id, f.id], {
        title: `${f.id} is dated before the company was formed`,
        filed: `${f.form}, dated ${formatDate(f.date.iso)}. The company was formed on ${formatDate(formed.date.iso)}.`,
        why: "A company can't file before it exists.",
        handled: 'Kept both dates as filed.',
        question: `When was ${f.id} filed?`,
      }),
    )
}

function beforeYearEnded(dated: Dated[]): Finding[] {
  return dated
    .filter((f) => (f.kind === 'accounts' || f.kind === 'annual-return') && f.date.iso <= `${f.year! + 1}-03-31`)
    .map((f) =>
      finding(f, [f.id], {
        title: `${f.id} was filed before its year ended`,
        filed: `${f.form} for ${yearLabel(f.year!)}, dated ${formatDate(f.date.iso)}.`,
        why: `That financial year ended on 31 Mar ${f.year! + 1}.`,
        handled: 'Kept the date and the financial year as filed.',
        question: `Is the date or the financial year on ${f.id} wrong?`,
      }),
    )
}

function finding(
  about: Filing,
  filingIds: string[],
  text: Pick<Finding, 'title' | 'filed' | 'why' | 'handled' | 'question'>,
): Finding {
  return { rule: 'event-order', group: 'ask', severity: 1, years: about.year === null ? [] : [about.year], filingIds, ...text }
}
