import { formatDate, plural } from '../../format/dates.ts'
import type { Filing, Finding } from '../types.ts'

export function detectDates(all: Filing[]): Finding[] {
  // Repeated copies with the same date text need mentioning only once.
  const filings = all.filter((f, i) => all.findIndex((g) => g.id === f.id && g.filedText === f.filedText) === i)
  const findings: Finding[] = []
  const reformatted = filings.filter((f) => f.date.kind === 'reformatted')
  if (reformatted.length > 0)
    findings.push({
      rule: 'date-format',
      group: 'tidied',
      severity: 3,
      years: [],
      filingIds: [...new Set(reformatted.map((f) => f.id))],
      title: `${plural(reformatted.length, 'date is', 'dates are')} written in a different format`,
      filed: `${reformatted.map((f) => `${f.id}: ${f.filedText}`).join('; ')}.`,
      why: 'The date can only be read one way.',
      handled: `Read as ${reformatted.map((f) => formatDate(f.date.iso!)).join('; ')}.`,
      question: null,
    })
  for (const f of filings) {
    if (f.date.kind === 'ambiguous')
      findings.push({
        rule: 'date-unclear',
        group: 'ask',
        severity: 2,
        years: [],
        filingIds: [f.id],
        title: `The date on ${f.id} can be read two ways`,
        filed: `${f.form}, filed ${f.filedText}.`,
        why: `It could be ${formatDate(f.date.iso)} or ${formatDate(f.date.otherIso)}.`,
        handled: `Placed at ${formatDate(f.date.iso)}, day first, as is usual in India.`,
        question: `When was ${f.id} filed?`,
      })
    if (f.date.kind === 'unreadable')
      findings.push({
        rule: 'date-unclear',
        group: 'ask',
        severity: 2,
        years: [],
        filingIds: [f.id],
        title: f.filedText ? `The date on ${f.id} can't be read` : `${f.id} has no date`,
        filed: f.filedText ? `${f.form}, filed "${f.filedText}".` : `${f.form}, with no filing date.`,
        why: "Without a date, we can't place it in order.",
        handled: 'Kept the filing and listed it without a date.',
        question: `When was ${f.id} filed?`,
      })
  }
  return findings
}
