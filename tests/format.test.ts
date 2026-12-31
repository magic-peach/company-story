import { expect, it } from 'vitest'
import { profitChange, revenueChange } from '../src/data/summarise.ts'
import { yearRanges } from '../src/format/dates.ts'
import { formatFiled, formatInr, toInr } from '../src/format/rupees.ts'

it.each([
  [0, '₹0'],
  [99_999, '₹99,999'],
  [100_000, '₹1 lakh'],
  [9_999_999, '₹1 crore'],
  [112_460_000, '₹11.25 crore'],
  [-2_260_000, '−₹22.6 lakh'],
])('formats %d as %s', (inr, text) => expect(formatInr(inr)).toBe(text))

it('keeps filed numbers unrounded and converts without float noise', () => {
  expect(formatFiled(1124.625, 'lakhs')).toBe('₹1,124.625 lakh')
  expect(toInr(1124.6, 'lakhs')).toBe(112_460_000)
})

it('describes changes in words', () => {
  expect([[100, 155], [100, 92], [100, 250], [0, 5], [5, 0]].map(([a, b]) => revenueChange(a!, b!))).toEqual([
    'Revenue up 55%', 'Revenue down 8%', 'Revenue grew to 2.5 times the year before', 'Revenue started, at ₹5', 'Revenue fell to nothing',
  ])
  expect(profitChange(-100, 200)).toBe('From a ₹100 loss to a ₹200 profit')
})

it('groups years', () => expect(yearRanges([2023, 2018, 2019, 2020, 2024])).toBe('2018-19 to 2020-21, 2023-24 and 2024-25'))
