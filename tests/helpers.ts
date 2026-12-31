import { readStory } from '../src/data/pipeline.ts'
import type { Finding, Rule, Story } from '../src/data/types.ts'
import { yearLabel } from '../src/format/dates.ts'

export type Row = Record<string, unknown>

/** Accounts plus a matching annual return for each year, both filed on time. */
export function yearsOf(revenues: Record<number, number>, unit = 'lakhs'): Row[] {
  return Object.entries(revenues).flatMap(([start, revenue], i) => {
    const year = Number(start)
    const financial_year = yearLabel(year)
    return [
      { id: `A${i * 2 + 1}`, form: 'Accounts', filed: `${year + 1}-10-20`, financial_year, unit, revenue, profit: revenue / 10 },
      { id: `A${i * 2 + 2}`, form: 'Annual return', filed: `${year + 1}-11-20`, financial_year, shareholders: 3 },
    ]
  })
}

export const toText = (filings: unknown, company: unknown = 'Test Company') => JSON.stringify({ company, filings })

export function storyOf(filings: unknown[]): Story {
  const result = readStory(toText(filings))
  if (!result.ok) throw new Error(result.error.title)
  return result.value
}

export const find = (story: Story, rule: Rule): Finding[] =>
  [...story.ask, ...story.tidied, ...story.notes].filter((f) => f.rule === rule)

export const statusOf = (story: Story) => Object.fromEntries(story.years.map((y) => [y.year, y.status]))
