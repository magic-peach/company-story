import type { DateReading, Kind, Unit } from './types.ts'

const UNITS: Record<string, Unit> = {
  rupee: 'rupees', rupees: 'rupees', inr: 'rupees', rs: 'rupees',
  thousand: 'thousands', thousands: 'thousands',
  lakh: 'lakhs', lakhs: 'lakhs', lac: 'lakhs', lacs: 'lakhs',
  million: 'millions', millions: 'millions',
  crore: 'crores', crores: 'crores', cr: 'crores',
}

const KINDS: Record<string, Kind> = {
  incorporation: 'incorporation',
  accounts: 'accounts',
  'annual return': 'annual-return',
  'share allotment': 'share-allotment',
  'loan registered': 'loan-registered',
  'loan repaid': 'loan-repaid',
  'director joined': 'director-joined',
  'director left': 'director-left',
}

export const normalise = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase()

const lookUp = <T>(table: Record<string, T>, key: string): T | null =>
  Object.hasOwn(table, key) ? table[key]! : null

export function readUnit(value: unknown): Unit | null {
  return typeof value === 'string' ? lookUp(UNITS, normalise(value).replace(/\.$/, '')) : null
}

export function readKind(form: string): Kind {
  return lookUp(KINDS, normalise(form)) ?? 'other'
}

export function readText(value: unknown): string | null {
  if (typeof value === 'number') return String(value)
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
}

/** "2016-17" or "2016-2017" → 2016. Anything that isn't two consecutive years → null. */
export function readFinancialYear(value: unknown): number | null {
  if (typeof value !== 'string') return null
  const match = /^(?:FY\s*)?(\d{4})\s*[-–/]\s*(\d{2}|\d{4})$/i.exec(value.trim())
  if (!match) return null
  const start = Number(match[1])
  const end = match[2]!
  if (start < 1850 || start > 2100) return null
  const matches = end.length === 4 ? Number(end) === start + 1 : Number(end) === (start + 1) % 100
  return matches ? start : null
}

/** Reads a date without guessing silently: the reading says how sure it is. */
export function readDate(value: unknown): DateReading {
  const text = typeof value === 'string' ? value.trim() : ''
  const standard = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (standard) {
    const iso = toIso(standard[1]!, standard[2]!, standard[3]!)
    return iso ? { kind: 'standard', iso } : { kind: 'unreadable', iso: null }
  }
  const yearFirst = /^(\d{4})[/.](\d{1,2})[/.](\d{1,2})$/.exec(text)
  if (yearFirst) {
    const iso = toIso(yearFirst[1]!, yearFirst[2]!, yearFirst[3]!)
    return iso ? { kind: 'reformatted', iso } : { kind: 'unreadable', iso: null }
  }
  const yearLast = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text)
  if (yearLast) {
    const [, a, b, year] = yearLast as unknown as [string, string, string, string]
    const dayFirst = toIso(year, b, a)
    const monthFirst = toIso(year, a, b)
    if (dayFirst && monthFirst && dayFirst !== monthFirst)
      return { kind: 'ambiguous', iso: dayFirst, otherIso: monthFirst }
    const iso = dayFirst ?? monthFirst
    if (iso) return { kind: 'reformatted', iso }
  }
  return { kind: 'unreadable', iso: null }
}

function toIso(year: string, month: string, day: string): string | null {
  const iso = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  const date = new Date(`${iso}T00:00:00Z`)
  const real = !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso)
  return real && Number(year) >= 1850 && Number(year) <= 2100 ? iso : null
}
