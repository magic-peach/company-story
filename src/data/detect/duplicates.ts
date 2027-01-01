import { plural } from '../../format/dates.ts'
import { groupBy } from '../groupBy.ts'
import type { Filing, Finding } from '../types.ts'

/** Removes repeated copies from the calculations. Both copies stay in the filings list. */
export function detectDuplicates(filings: Filing[]): { kept: Filing[]; findings: Finding[] } {
  const kept: Filing[] = []
  const findings: Finding[] = []
  for (const group of groupBy(filings, (f) => f.id).values()) {
    const distinct = new Map<string, Filing[]>()
    for (const filing of group) {
      const key = fingerprint(filing)
      distinct.set(key, [...(distinct.get(key) ?? []), filing])
    }
    for (const copies of distinct.values()) {
      const first = copies[0]!
      kept.push(first)
      if (copies.length === 1) continue
      const dates = [...new Set(copies.map((c) => c.filedText))]
      findings.push({
        rule: 'duplicate',
        group: 'tidied',
        severity: 3,
        years: first.year === null ? [] : [first.year],
        filingIds: [first.id],
        title: `${first.id} appears ${copies.length === 2 ? 'twice' : `${copies.length} times`}`,
        filed: `${plural(copies.length, 'copy', 'copies')} of the same ${first.form} filing${dates.length > 1 ? `, dated ${dates.join(' and ')}` : ''}.`,
        why: dates.length > 1 ? 'Only the way the date is written differs.' : 'The copies are identical.',
        handled: 'Counted once. Every copy is still in the filings list.',
        question: null,
      })
    }
    if (distinct.size > 1) {
      const first = group[0]!
      findings.push({
        rule: 'same-id',
        group: 'ask',
        severity: 2,
        years: [...new Set(group.flatMap((f) => (f.year === null ? [] : [f.year])))],
        filingIds: [first.id],
        title: `${first.id} is used for ${distinct.size} different filings`,
        filed: `${[...distinct.values()].map((c) => `${c[0]!.form}, filed ${c[0]!.filedText || 'with no date'}`).join('; ')}.`,
        why: 'Each filing should have its own ID, and the contents differ.',
        handled: 'Kept each one as a separate filing.',
        question: `Which filing does ${first.id} belong to?`,
      })
    }
  }
  return { kept: kept.sort((a, b) => a.position - b.position), findings }
}

/** Same contents once the date is read, whatever order the fields come in. */
function fingerprint(filing: Filing): string {
  const { filed: _filed, ...rest } = filing.original
  return JSON.stringify([filing.date.iso ?? filing.filedText, canonical(rest)])
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical)
  if (typeof value !== 'object' || value === null) return value
  return Object.entries(value)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([key, item]) => [key, canonical(item)])
}
