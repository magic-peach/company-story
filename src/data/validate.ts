import { toInr } from '../format/rupees.ts'
import { readFinancialYear, readKind, readText, readUnit } from './read.ts'
import type { RawFiling, Result, SetAside, ValidFile } from './types.ts'

export const MAX_FILINGS = 2_000

/** More than India's whole yearly output, in rupees, so no company's figure can be larger. */
const LARGEST_NUMBER = 1e15
const DEEPEST = 10

/** Checks numbers and nesting. It never goes deeper than DEEPEST, so no file can exhaust it. */
function extremes(value: unknown, depth = 0): 'deep' | 'large' | null {
  if (typeof value === 'number') return Math.abs(value) > LARGEST_NUMBER ? 'large' : null
  if (typeof value !== 'object' || value === null) return null
  if (depth > DEEPEST) return 'deep'
  for (const item of Object.values(value)) {
    const found = extremes(item, depth + 1)
    if (found) return found
  }
  return null
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Checks the shape of the file. One bad row is set aside; the rest still load. */
export function validate(value: unknown): Result<ValidFile> {
  if (!isRecord(value) || !Array.isArray(value.filings))
    return fail(
      "This file doesn't look like a company's filings",
      'It should have a company name and a list called "filings".',
    )
  const rows: unknown[] = value.filings
  if (rows.length === 0)
    return fail('There are no filings in this file', 'The "filings" list is empty, so there is no story to tell.')
  if (rows.length > MAX_FILINGS)
    return fail(
      'This file has too many filings',
      `It has ${rows.length.toLocaleString('en-IN')}. The limit is ${MAX_FILINGS.toLocaleString('en-IN')}.`,
    )

  const filings: ValidFile['filings'] = []
  const setAside: SetAside[] = []
  rows.forEach((row, index) => {
    const position = index + 1
    const reasons = problemsWith(row)
    if (reasons.length === 0) return filings.push({ position, original: row as RawFiling })
    const record = isRecord(row) ? row : {}
    const form = readText(record.form)
    setAside.push({
      position,
      id: readText(record.id),
      reasons,
      original: row,
      accountsYear: form && readKind(form) === 'accounts' ? readFinancialYear(record.financial_year) : null,
    })
  })

  if (filings.length === 0)
    return fail(
      "None of the filings in this file can be read",
      `For example, filing 1: ${setAside[0]!.reasons.join('; ')}.`,
    )
  return {
    ok: true,
    value: { company: readText(value.company), note: readText(value.note), filings, setAside },
  }
}

function problemsWith(row: unknown): string[] {
  if (!isRecord(row)) return ["it isn't a filing record"]
  const extreme = extremes(row)
  if (extreme === 'deep') return ['it has lists inside lists too many levels deep']
  if (extreme === 'large') return ['it has a number too large to be real']
  const reasons: string[] = []
  if (!readText(row.id)) reasons.push('it has no ID')
  const form = readText(row.form)
  if (!form) return [...reasons, "it doesn't say which form it is"]

  const kind = readKind(form)
  if ((kind === 'accounts' || kind === 'annual-return') && readFinancialYear(row.financial_year) === null)
    reasons.push(`its financial year ${quote(row.financial_year)} can't be read`)
  if (kind === 'accounts') {
    const unit = readUnit(row.unit)
    if (unit && [row.revenue, row.profit].some((n) => typeof n === 'number' && Math.abs(toInr(n, unit)) > LARGEST_NUMBER))
      reasons.push(`its figures are too large to be real in ${unit}`)
    if (!unit) reasons.push(`its unit ${quote(row.unit)} isn't one we know`)
    for (const field of ['revenue', 'profit'] as const)
      if (typeof row[field] !== 'number' || !Number.isFinite(row[field]))
        reasons.push(`its ${field} ${quote(row[field])} isn't a number`)
    if (typeof row.revenue === 'number' && row.revenue < 0) reasons.push('its revenue is below zero')
  }
  return reasons
}

function quote(value: unknown): string {
  if (value === undefined || value === null) return '(missing)'
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  return `"${text.length > 40 ? `${text.slice(0, 40)}…` : text}"`
}

function fail(title: string, detail: string): Result<never> {
  return { ok: false, error: { title, detail } }
}
