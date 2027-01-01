import { clean } from './clean.ts'
import { noteFilingTime, notePartYear } from './detect/context.ts'
import { detectDates } from './detect/dates.ts'
import { detectDuplicates } from './detect/duplicates.ts'
import { detectEventOrder } from './detect/eventOrder.ts'
import { detectMissingYears, expectedYears } from './detect/missingYears.ts'
import { noteShareholders } from './detect/shareholders.ts'
import { chooseAccounts } from './detect/revisions.ts'
import { detectUnitSlips } from './detect/unitSlip.ts'
import { detectMixedUnits } from './detect/units.ts'
import { parse } from './parse.ts'
import { summarise } from './summarise.ts'
import type { Result, Story } from './types.ts'
import { validate } from './validate.ts'

/** Text in, story or readable error out. No side effects. */
export function readStory(text: string): Result<Story> {
  const parsed = parse(text)
  if (!parsed.ok) return parsed
  const valid = validate(parsed.value)
  if (!valid.ok) return valid

  const { company, note, setAside } = valid.value
  const filings = clean(valid.value)
  const { kept, findings: duplicates } = detectDuplicates(filings)
  const { accounts, findings: revisions } = chooseAccounts(kept)
  const { doubts, findings: unitSlips } = detectUnitSlips(accounts)
  return {
    ok: true,
    value: summarise({
      company,
      note,
      filings,
      kept,
      accounts,
      expected: expectedYears(kept, setAside),
      doubts,
      setAside,
      findings: [
        ...unitSlips,
        ...detectMissingYears(kept, setAside),
        ...detectEventOrder(kept),
        ...revisions,
        ...duplicates,
        ...detectMixedUnits(kept),
        ...detectDates(filings),
        ...noteFilingTime(accounts),
        ...notePartYear(kept, accounts),
        ...noteShareholders(kept),
      ],
    }),
  }
}
