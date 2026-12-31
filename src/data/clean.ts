import { toInr } from '../format/rupees.ts'
import { readDate, readFinancialYear, readKind, readText, readUnit } from './read.ts'
import type { Accounts, Filing, RawFiling, ValidFile } from './types.ts'

/** Adds comparable values beside each filing. The original row is kept untouched. */
export function clean(file: ValidFile): Filing[] {
  return file.filings.map(({ position, original }) => {
    const form = readText(original.form)!
    const kind = readKind(form)
    return {
      position,
      id: readText(original.id)!,
      form,
      kind,
      filedText: readText(original.filed) ?? '',
      date: readDate(original.filed),
      year: readFinancialYear(original.financial_year),
      accounts: kind === 'accounts' ? readAccounts(original) : null,
      original,
    }
  })
}

function readAccounts(row: RawFiling): Accounts {
  const unit = readUnit(row.unit)!
  const money = (value: unknown) => ({ filed: value as number, inr: toInr(value as number, unit) })
  return { unit, revenue: money(row.revenue), profit: money(row.profit) }
}
