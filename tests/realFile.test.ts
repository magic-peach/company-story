import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { readStory } from '../src/data/pipeline.ts'
import { filedFields } from '../src/format/filing.ts'
import { statusOf } from './helpers.ts'

const text = readFileSync('filings.json', 'utf8')
const result = readStory(text)
if (!result.ok) throw new Error(result.error.title)
const story = result.value

it('separates real doubts from tidying up', () => {
  expect(story.ask.map((f) => f.rule)).toEqual([
    'unit-slip', 'missing-accounts', 'event-order', 'missing-annual-returns', 'revised-accounts',
  ])
  expect(story.tidied.map((f) => f.rule)).toEqual(['duplicate', 'mixed-units', 'date-format'])
  expect(story.notes.map((f) => f.rule)).toEqual(['revised-accounts', 'filing-time', 'part-year', 'shareholders'])
})

it("doesn't describe the growth as unbroken", () => {
  expect(story.sentences).toEqual([
    'Revenue was ₹18.4 lakh in 2016-17 and ₹11.25 crore in 2024-25.',
    'Revenue fell in 2019-20. There are no accounts for 2020-21. The 2023-24 figures are in doubt.',
    'It made a profit of ₹1.02 crore in 2024-25, and filed losses for 2016-17 and 2019-20.',
    'The filings leave 5 questions to ask the company.',
  ])
})

it('writes money one way, and keeps exact values and units in the filing details', () => {
  expect(story.years.map((y) => y.figures?.revenue)).toEqual([
    '₹18.4 lakh', '₹96.4 lakh', '₹2.15 crore', '₹1.98 crore', undefined, '₹4.13 crore', '₹6.38 crore', '₹8.91 lakh', '₹11.25 crore',
  ])
  const details = (id: string) => filedFields(story.filings.find((f) => f.id === id)!)
  expect(details('S1266')).toContainEqual({ label: 'Revenue', value: '1,124.6' })
  expect(details('S1266')).toContainEqual({ label: 'Unit', value: 'lakhs' })
  expect(details('S1014')).toContainEqual({ label: 'Profit', value: '-3,10,000' })
})

it('notes the filing date once, in one sentence', () => {
  expect(story.years.find((y) => y.year === 2019)!.notes).toEqual([
    'The 2019-20 accounts were filed on 12 Jan 2021, later in the year than the others.',
  ])
})

it("doesn't ask for a return that probably wasn't due", () => {
  const returns = story.ask.find((f) => f.rule === 'missing-annual-returns')!
  expect(returns.years).toEqual([2018, 2019, 2020, 2021, 2023])
  expect(returns.handled).toContain("Left out 2024-25, because that return probably wasn't due when this file ends, on 30 Oct 2025.")
})

it('gives every year the right status', () => {
  expect(statusOf(story)).toEqual({
    2016: 'filed', 2017: 'filed', 2018: 'filed', 2019: 'filed', 2020: 'missing',
    2021: 'filed', 2022: 'filed', 2023: 'likely-unit', 2024: 'filed',
  })
})

it('shows the likely value beside the filed one, with no growth into or out of it', () => {
  const [year, next] = story.years.slice(-2)
  expect(year!.figures).toMatchObject({ revenue: '₹8.91 lakh', profit: '₹0.77 lakh', likely: { revenue: '₹8.91 crore', profit: '₹77 lakh' } })
  expect([year!.revenueChange, year!.profitChange, next!.revenueChange, next!.profitChange]).toEqual([null, null, null, null])
})

it('offers 2023 as a possible repayment year and keeps the filed date', () => {
  expect(story.ask.find((f) => f.rule === 'event-order')!.why).toMatch(/2023 may have been mistyped as 2019\. That is only a possibility/)
  expect(story.years.flatMap((y) => y.events).find((e) => e.filingId === 'S1190')!.iso).toBe('2019-06-30')
})

it('carries every filed row through unchanged', () => {
  expect(story.filings.map((f) => f.original)).toEqual(JSON.parse(text).filings)
})
