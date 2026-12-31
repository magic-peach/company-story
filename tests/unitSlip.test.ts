import { describe, expect, it } from 'vitest'
import { find, statusOf, storyOf, yearsOf } from './helpers.ts'

const doubted = (revenues: Record<number, number>) =>
  Object.fromEntries(Object.entries(statusOf(storyOf(yearsOf(revenues)))).filter(([, s]) => s !== 'filed'))

describe('unit mistakes it can place', () => {
  it('one wrong year between two good ones', () => {
    const story = storyOf(yearsOf({ 2018: 300, 2019: 400, 2020: 5, 2021: 600 }))
    const year = story.years[2]!
    expect(year.status).toBe('likely-unit')
    expect(year.figures).toMatchObject({ filedRevenue: '₹5 lakh', revenueInr: 5e5, likelyRevenueInr: 5e7, likelyProfitInr: 5e6 })
    expect([year.revenueChange, story.years[3]!.revenueChange]).toEqual([null, null])
  })

  it('a year that is too large', () => {
    const rows = yearsOf({ 2018: 300, 2019: 400, 2020: 500, 2021: 600 })
    rows[4]!.unit = 'crores'
    expect(storyOf(rows).years[2]!.figures!.likelyRevenueInr).toBe(5e7)
  })

  it('two wrong years in a row, when more years disagree with them', () => {
    expect(doubted({ 2017: 300, 2018: 400, 2019: 5, 2020: 6, 2021: 700 })).toEqual({
      2019: 'likely-unit',
      2020: 'likely-unit',
    })
  })
})

describe("unit doubts it can't settle", () => {
  it.each([
    ['first year', { 2018: 4, 2019: 500, 2020: 600, 2021: 700 }, [2018]],
    ['last year', { 2018: 400, 2019: 500, 2020: 600, 2021: 7 }, [2021]],
    ['year before a gap', { 2017: 300, 2018: 400, 2019: 5, 2021: 700, 2022: 800 }, [2019]],
    ['year after a gap', { 2017: 300, 2018: 400, 2020: 6, 2021: 700, 2022: 800 }, [2020]],
    ['two in a row against two', { 2018: 400, 2019: 5, 2020: 6, 2021: 700 }, [2018, 2019, 2020, 2021]],
    ['two in a row at the start', { 2018: 4, 2019: 5, 2020: 600, 2021: 700, 2022: 800 }, [2018, 2019]],
    ['only two years', { 2018: 4, 2019: 500 }, [2018, 2019]],
    ['alternating years', { 2018: 4, 2019: 500, 2020: 6, 2021: 700 }, [2018, 2019, 2020, 2021]],
  ])('%s: says it is unclear and suggests nothing', (_, revenues, years) => {
    const story = storyOf(yearsOf(revenues as Record<number, number>))
    const unclear = story.years.filter((y) => y.status === 'unclear')
    expect(unclear.map((y) => y.year)).toEqual(years)
    expect(story.years.every((y) => !y.figures || y.figures.likelyRevenueInr === null)).toBe(true)
    expect(find(story, 'unit-slip')).toHaveLength(1)
    expect(find(story, 'unit-slip')[0]!.title).toMatch(/can't tell/)
  })
})

it('a jump that no other unit explains is unclear, and only that year', () => {
  expect(doubted({ 2018: 300, 2019: 400, 2020: 50_000, 2021: 600 })).toEqual({ 2020: 'unclear' })
})

describe('real growth and decline', () => {
  it.each([
    ['fast early growth', { 2018: 10, 2019: 80, 2020: 400, 2021: 900 }],
    ['a sharp fall', { 2018: 900, 2019: 800, 2020: 90, 2021: 60 }],
    ['one bad year', { 2018: 500, 2019: 60, 2020: 550 }],
    ['a dormant year with no revenue', { 2018: 500, 2019: 0, 2020: 550 }],
    ['a single year', { 2018: 500 }],
  ])('leaves %s alone', (_, revenues) => expect(doubted(revenues as Record<number, number>)).toEqual({}))
})
