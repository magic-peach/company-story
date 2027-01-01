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
  const ambiguous = filings.flatMap((f) => (f.date.kind === 'ambiguous' ? [{ f, date: f.date }] : []))
  if (ambiguous.length > 0) {
    const one = ambiguous.length === 1
    findings.push({
      rule: 'date-unclear',
      group: 'ask',
      severity: 2,
      years: [],
      filingIds: [...new Set(ambiguous.map(({ f }) => f.id))],
      title: one ? `The date on ${ambiguous[0]!.f.id} can be read two ways` : `${ambiguous.length.toLocaleString('en-IN')} dates can be read two ways`,
      filed: `${ambiguous.map(({ f }) => `${f.id}: ${f.filedText}`).join('; ')}.`,
      why: `${one ? 'It' : `The first`} could be ${formatDate(ambiguous[0]!.date.iso)} or ${formatDate(ambiguous[0]!.date.otherIso)}.`,
      handled: `Read ${one ? 'it' : 'them'} day first, as is usual in India.`,
      question: one ? `When was ${ambiguous[0]!.f.id} filed?` : `When were these ${ambiguous.length.toLocaleString('en-IN')} filings made?`,
    })
  }
  const unreadable = filings.filter((f) => f.date.kind === 'unreadable')
  if (unreadable.length > 0) {
    const one = unreadable.length === 1
    findings.push({
      rule: 'date-unclear',
      group: 'ask',
      severity: 2,
      years: [],
      filingIds: [...new Set(unreadable.map((f) => f.id))],
      title: one ? `${unreadable[0]!.id} has no date we can read` : `${unreadable.length.toLocaleString('en-IN')} filings have no date we can read`,
      filed: `${unreadable.map((f) => `${f.id}: ${f.filedText || 'no date'}`).join('; ')}.`,
      why: "Without a date, we can't place a filing in order.",
      handled: `Kept ${one ? 'the filing and listed it' : 'the filings and listed them'} without a date.`,
      question: one ? `When was ${unreadable[0]!.id} filed?` : `When were these ${unreadable.length.toLocaleString('en-IN')} filings made?`,
    })
  }
  return findings
}
