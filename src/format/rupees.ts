import type { Unit } from '../data/types.ts'

export const UNIT_FACTOR: Record<Unit, number> = {
  rupees: 1,
  thousands: 1e3,
  lakhs: 1e5,
  millions: 1e6,
  crores: 1e7,
}

const UNIT_WORD: Record<Unit, string> = {
  rupees: '',
  thousands: ' thousand',
  lakhs: ' lakh',
  millions: ' million',
  crores: ' crore',
}

const number = (value: number, digits: number) =>
  value.toLocaleString('en-IN', { maximumFractionDigits: digits })

const sign = (value: number) => (value < 0 ? '−' : '')

/** Rupees as a person would say them: ₹11.25 crore, ₹18.4 lakh, ₹95,000. */
export function formatInr(inr: number): string {
  const size = Math.abs(inr)
  // Compare after rounding, so 99.999 lakh becomes 1 crore and not "100 lakh".
  if (Math.round(size / 1e5) >= 1 && Math.round(size / 1e3) >= 1e4)
    return `${sign(inr)}₹${number(size / 1e7, 2)} crore`
  if (Math.round(size) >= 1e5) return `${sign(inr)}₹${number(size / 1e5, 2)} lakh`
  return `${sign(inr)}₹${number(size, 0)}`
}

/** The filed number in the filed unit, with no rounding or conversion. */
export function formatFiled(value: number, unit: Unit): string {
  return `${sign(value)}₹${number(Math.abs(value), 20)}${UNIT_WORD[unit]}`
}

export function toInr(value: number, unit: Unit): number {
  // Rounding to the paisa removes floating-point noise, not real precision.
  return Math.round(value * UNIT_FACTOR[unit] * 100) / 100
}
