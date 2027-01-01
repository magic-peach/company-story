import type { Filing } from '../data/types.ts'

export interface Field {
  label: string
  value: string
}

const SHOWN_ELSEWHERE = new Set(['id', 'form'])

/** Every field of a filing with its exact filed value and unit, nothing rounded or converted. */
export function filedFields(filing: Filing): Field[] {
  return Object.entries(filing.original)
    .filter(([key, value]) => !SHOWN_ELSEWHERE.has(key) && value !== null)
    .map(([key, value]) => ({ label: labelOf(key), value: textOf(value) }))
}

function labelOf(key: string): string {
  const words = key.replace(/_inr$/, ' (rupees)').replaceAll('_', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function textOf(value: unknown): string {
  if (typeof value === 'number') return value.toLocaleString('en-IN', { maximumFractionDigits: 20 })
  if (Array.isArray(value)) return value.map(textOf).join(', ')
  return typeof value === 'string' ? value : JSON.stringify(value)
}
