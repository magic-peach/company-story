import { expect, it } from 'vitest'
import { profitChange, revenueChange } from '../src/data/summarise.ts'
import { yearRanges } from '../src/format/dates.ts'
import { formatFiled, formatInr, formatProfit, toInr } from '../src/format/rupees.ts'

it.each([
  [0, '₹0'],
  [99_999, '₹99,999'],
  [100_000, '₹1 lakh'],
  [9_999_999, '₹1 crore'],
  [112_460_000, '₹11.25 crore'],
  [-2_260_000, '−₹22.6 lakh'],
])('formats %d as %s', (inr, text) => expect(formatInr(inr)).toBe(text))

it('names losses and converts without float noise', () => {
  expect([formatProfit(-310_000), formatProfit(410_000)]).toEqual(['₹3.1 lakh loss', '₹4.1 lakh'])
  expect(toInr(1124.6, 'lakhs')).toBe(112_460_000)
})

it('keeps the filed unit when asked to', () => {
  expect([formatFiled(0.77, 'lakhs'), formatFiled(-0.5, 'crores'), formatFiled(891, 'rupees')]).toEqual(['₹0.77 lakh', '₹0.5 crore loss', '₹891'])
})

it('describes changes in words', () => {
  expect([[100, 155], [100, 92], [100, 250], [0, 5], [5, 0]].map(([a, b]) => revenueChange(a!, b!))).toEqual([
    'Revenue up 55%', 'Revenue down 8%', 'Revenue grew to 2.5 times the year before', 'Revenue started, at ₹5', 'Revenue fell to nothing',
  ])
  expect([[100, 200], [200, 100], [-100, -200], [-200, -100], [-100, 200], [200, -100], [0, 200], [-5, -5]].map(([a, b]) => profitChange(a!, b!))).toEqual([
    'Profit rose from ₹100 to ₹200', 'Profit fell from ₹200 to ₹100',
    'Loss grew from ₹100 to ₹200', 'Loss narrowed from ₹200 to ₹100',
    'Went from a loss of ₹100 to a profit of ₹200', 'Went from a profit of ₹200 to a loss of ₹100',
    'Went from break-even to a profit of ₹200', 'Loss unchanged',
  ])
})

it('groups years', () => expect(yearRanges([2023, 2018, 2019, 2020, 2024])).toBe('2018-19 to 2020-21, 2023-24 and 2024-25'))
