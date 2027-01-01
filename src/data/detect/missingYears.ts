import { financialYearOf, formatDate, yearLabel, yearRanges } from '../../format/dates.ts'
import type { Filing, Finding, SetAside } from '../types.ts'

/** The years this file should cover, from what it contains and never from today's date. */
export function expectedYears(filings: Filing[], setAside: SetAside[]): number[] {
  const covered = [
    ...filings.filter((f) => f.kind === 'accounts' || f.kind === 'annual-return').map((f) => f.year!),
    ...setAside.flatMap((s) => (s.accountsYear === null ? [] : [s.accountsYear])),
  ]
  if (covered.length === 0) return []
  let first = Math.min(...covered)
  const last = Math.max(...covered)
  const formed = filings.find((f) => f.kind === 'incorporation' && f.date.iso)?.date.iso
  if (formed) {
    // A company formed in January to March can run its first year to the next March.
    const month = Number(formed.slice(5, 7))
    const firstDue = financialYearOf(formed) + (month <= 3 ? 1 : 0)
    if (firstDue < first) first = firstDue
  }
  return Array.from({ length: last - first + 1 }, (_, i) => first + i)
}

/**
 * Annual returns are due 60 days after the annual meeting, which is held by 30
 * September, so by about 29 November. A file that ends sooner can't be expected
 * to hold that year's return.
 */
const usuallyInBy = (year: number) => `${year + 1}-11-29`

export function detectMissingYears(filings: Filing[], setAside: SetAside[]): Finding[] {
  const expected = expectedYears(filings, setAside)
  const yearsOf = (kind: Filing['kind']) => new Set(filings.filter((f) => f.kind === kind).map((f) => f.year))
  const accounts = yearsOf('accounts')
  const returns = yearsOf('annual-return')
  const unreadable = new Set(setAside.map((s) => s.accountsYear))
  const findings: Finding[] = []

  const noAccounts = expected.filter((y) => !accounts.has(y) && !unreadable.has(y))
  if (noAccounts.length > 0) {
    const label = yearRanges(noAccounts)
    findings.push({
      rule: 'missing-accounts',
      group: 'ask',
      severity: 1,
      years: noAccounts,
      filingIds: [],
      title: `No accounts for ${label}`,
      filed: `This file has no accounts for ${label}.`,
      why: `A company files accounts every year. They may exist but not be in this file.`,
      handled: 'Left a gap. We estimated nothing and gave no growth figure across it.',
      question: `Were accounts filed for ${label}?`,
    })
  }

  const fileEnds = filings.flatMap((f) => f.date.iso ?? []).sort().at(-1)
  const absent = expected.filter((y) => !returns.has(y))
  const notDue = absent.filter((y) => fileEnds !== undefined && fileEnds < usuallyInBy(y))
  const noReturns = absent.filter((y) => !notDue.includes(y))
  if (noReturns.length > 0) {
    const all = returns.size === 0
    const label = yearRanges(noReturns)
    findings.push({
      rule: 'missing-annual-returns',
      group: 'ask',
      severity: 2,
      years: noReturns,
      filingIds: [],
      title: all
        ? 'No annual returns in this file'
        : `No annual return for ${noReturns.length === 1 ? yearLabel(noReturns[0]!) : `${noReturns.length} years`}`,
      filed: `This file has no annual return for ${label}.`,
      why: 'A company files one every year. They may exist but not be in this file.',
      handled: `Listed the years. We make no claim that they were never filed.${
        notDue.length > 0
          ? ` Left out ${yearRanges(notDue)}, because that return probably wasn't due when this file ends, on ${formatDate(fileEnds!)}.`
          : ''
      }`,
      question: `Were annual returns filed for ${label}?`,
    })
  }
  return findings
}
