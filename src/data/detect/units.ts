import { joinWords } from '../../format/dates.ts'
import type { Filing, Finding, Unit } from '../types.ts'

export function detectMixedUnits(filings: Filing[]): Finding[] {
  const accounts = filings.filter((f) => f.accounts)
  const units = [...new Set(accounts.map((f): Unit => f.accounts!.unit))]
  if (units.length < 2) return []
  return [
    {
      rule: 'mixed-units',
      group: 'tidied',
      severity: 3,
      years: [],
      filingIds: [...new Set(accounts.map((f) => f.id))],
      title: 'Accounts are filed in different units',
      filed: `The accounts use ${joinWords(units)}.`,
      why: "The numbers can't be compared until they share a unit.",
      handled: 'Converted to rupees to compare them. The exact filed figures are under All filings.',
      question: null,
    },
  ]
}
