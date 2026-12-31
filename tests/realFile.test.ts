import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { readStory } from '../src/data/pipeline.ts'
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
  expect(story.notes.map((f) => f.rule)).toEqual(['filing-time', 'part-year'])
})

it('gives every year the right status', () => {
  expect(statusOf(story)).toEqual({
    2016: 'filed', 2017: 'filed', 2018: 'filed', 2019: 'filed', 2020: 'missing',
    2021: 'filed', 2022: 'filed', 2023: 'likely-unit', 2024: 'filed',
  })
})

it('shows the likely value beside the filed one, with no growth into or out of it', () => {
  const [year, next] = story.years.slice(-2)
  expect(year!.figures).toMatchObject({ filedRevenue: '₹8.91 lakh', revenueInr: 891_000, likelyRevenueInr: 89_100_000 })
  expect([year!.revenueChange, year!.profitChange, next!.revenueChange, next!.profitChange]).toEqual([null, null, null, null])
})

it('offers 2023 as a possible repayment year and keeps the filed date', () => {
  expect(story.ask.find((f) => f.rule === 'event-order')!.why).toMatch(/2023 may have been mistyped as 2019\. That is only a possibility/)
  expect(story.years.flatMap((y) => y.events).find((e) => e.filingId === 'S1190')!.iso).toBe('2019-06-30')
})

it('carries every filed row through unchanged', () => {
  expect(story.filings.map((f) => f.original)).toEqual(JSON.parse(text).filings)
})
