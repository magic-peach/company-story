import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { App } from '../src/App.tsx'
import { placeBars } from '../src/ui/chartScale.ts'
import { storyOf, yearsOf } from './helpers.ts'

const html = renderToStaticMarkup(<App />)
const text = html.replaceAll(/<[^>]+>/g, ' ').replaceAll(/\s+/g, ' ')

it('puts the sections in the agreed order', () => {
  expect([...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((m) => m[1])).toEqual([
    'Revenue and profit', 'Year by year', 'Questions to ask the company', 'What we tidied up', 'All filings', 'Read your own file',
  ])
})

it('writes the gap, the loss and the likely value as text in the charts', () => {
  for (const words of ['No accounts in this file', '₹22.6 lakh loss', 'Likely ₹8.91 crore filed as ₹8.91 lakh', 'Likely ₹77 lakh filed as ₹0.77 lakh', 'never uploaded or stored'])
    expect(text).toContain(words)
})

it('never restates a doubtful filed figure in another unit', () => expect(text).not.toContain('₹77,000'))

it('puts no article before an amount', () => expect(text).not.toMatch(/\ban? ₹/i))

it('scales bars from the years we trust and stops a doubtful one at the edge', () => {
  const { bars } = placeBars(storyOf(yearsOf({ 2018: 300, 2019: 400, 2020: 50_000, 2021: 600 })).years, 'revenue')
  expect(bars.get(2021)).toEqual({ start: 0, size: 1, beyond: false })
  expect(bars.get(2020)).toEqual({ start: 0, size: 1, beyond: true })
})

it('draws losses to the left of zero', () => {
  const rows = yearsOf({ 2018: 100, 2019: 100 })
  rows[0]!.profit = -10
  const { zero, bars } = placeBars(storyOf(rows).years, 'profit')
  expect([zero, bars.get(2018)!.start, bars.get(2019)!.start]).toEqual([0.5, 0, 0.5])
})
