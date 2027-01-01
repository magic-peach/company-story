import { describe, expect, it } from 'vitest'
import { readDate, readFinancialYear } from '../src/data/read.ts'
import { find, statusOf, storyOf, yearsOf } from './helpers.ts'

const base = () => yearsOf({ 2018: 100, 2019: 120, 2020: 140, 2021: 160 })
const loan = (id: string, form: string, filed: string, lender = 'Bank A', amount_inr = 500000) => ({ id, form, filed, lender, amount_inr })

it('finds nothing in a clean file', () => {
  const story = storyOf(base())
  expect([story.ask, story.tidied, story.notes, story.setAside]).toEqual([[], [], [], []])
})

describe('dates', () => {
  it.each([
    ['2019-10-29', 'standard', '2019-10-29'],
    ['29/10/2019', 'reformatted', '2019-10-29'],
    ['10/29/2019', 'reformatted', '2019-10-29'],
    ['05/05/2019', 'reformatted', '2019-05-05'],
    ['04/05/2019', 'ambiguous', '2019-05-04'],
    ['2019-02-30', 'unreadable', null],
    ['soon', 'unreadable', null],
    [undefined, 'unreadable', null],
  ])('reads %s as %s', (text, kind, iso) => expect(readDate(text)).toMatchObject({ kind, iso }))

  it('asks about dates it cannot be sure of, and tidies those it can', () => {
    const rows = base()
    rows[1]!.filed = '04/05/2020'
    rows[3]!.filed = 'soon'
    rows[5]!.filed = '20/11/2021'
    const story = storyOf(rows)
    expect(story.ask.map((f) => f.rule)).toEqual(['date-unclear', 'date-unclear'])
    expect(story.tidied.map((f) => f.rule)).toEqual(['date-format'])
  })

  it('reads financial years across a century', () => {
    expect(['1999-00', '2016-2017', '2016-18', 2016].map(readFinancialYear)).toEqual([1999, 2016, null, null])
  })
})

describe('duplicates', () => {
  it('counts a copy once, even if its date is written differently', () => {
    const rows = base()
    const story = storyOf([...rows, { ...rows[0], filed: '20/10/2019' }])
    expect(find(story, 'duplicate')).toHaveLength(1)
    expect(story.ask).toEqual([])
    expect(story.filings).toHaveLength(rows.length + 1)
  })

  it('asks when one ID has different contents', () => {
    const rows = base()
    const story = storyOf([...rows, { ...rows[1], shareholders: 9 }])
    expect(story.ask.map((f) => f.rule)).toEqual(['same-id'])
  })
})

describe('more than one set of accounts', () => {
  const second = { id: 'R1', form: 'Accounts', filed: '2020-12-15', financial_year: '2019-20', unit: 'lakhs', revenue: 130, profit: 9 }

  it('uses a later set marked revised and shows both', () => {
    const story = storyOf([...base(), { ...second, note: 'Revised' }])
    expect(story.years[1]!.figures!.revenue).toBe('₹1.3 crore')
    expect(find(story, 'revised-accounts')[0]!.filed).toMatch(/₹1\.2 crore.*₹1\.3 crore/)
    expect(statusOf(story)[2019]).toBe('filed')
  })

  it.each([
    ['unmarked', {}],
    ['marked revised but dated earlier', { note: 'Revised', filed: '2020-05-01' }],
    ['marked revised but undated', { note: 'Revised', filed: null }],
  ])('does not treat a second set as final when it is %s', (_, change) => {
    const story = storyOf([...base(), { ...second, ...change }])
    expect(statusOf(story)[2019]).toBe('unclear')
    expect(find(story, 'revised-accounts')[0]!.question).toMatch(/Which/)
  })
})

describe('missing years', () => {
  it('reports the gap and compares nothing across it', () => {
    const story = storyOf(yearsOf({ 2018: 100, 2020: 140 }))
    expect(find(story, 'missing-accounts')[0]!.years).toEqual([2019])
    expect(story.years[2]!.revenueChange).toBeNull()
  })

  it('counts years back to incorporation, allowing a long first year', () => {
    const formed = (filed: string) => storyOf([{ id: 'I1', form: 'Incorporation', filed }, ...yearsOf({ 2018: 5, 2019: 6 })])
    expect(find(formed('2016-06-01'), 'missing-accounts')[0]!.years).toEqual([2016, 2017])
    expect(find(formed('2018-02-01'), 'missing-accounts')).toEqual([])
  })
})

describe('event order', () => {
  it('flags a loan repaid before it was registered', () => {
    const story = storyOf([...base(), loan('L1', 'Loan registered', '2021-01-01'), loan('L2', 'Loan repaid', '2020-01-01')])
    expect(find(story, 'event-order')).toHaveLength(1)
    expect(story.years.flatMap((y) => y.events).filter((e) => e.flagged)).toHaveLength(2)
  })

  it.each([
    ['in order', [loan('L1', 'Loan registered', '2020-01-01'), loan('L2', 'Loan repaid', '2021-01-01')], 0],
    ['repaid with a later second loan', [loan('L1', 'Loan registered', '2019-01-01'), loan('L2', 'Loan repaid', '2020-01-01'), loan('L3', 'Loan registered', '2021-01-01')], 0],
    ['registered on an unreadable date', [loan('L1', 'Loan registered', '?'), loan('L2', 'Loan repaid', '2020-01-01')], 0],
    ['from a lender never seen', [loan('L1', 'Loan registered', '2019-01-01'), loan('L2', 'Loan repaid', '2020-01-01', 'Bank B')], 1],
    ['part repaid from an earlier, larger loan', [loan('L1', 'Loan registered', '2019-01-01', 'Bank A', 900000), loan('L2', 'Loan repaid', '2020-01-01')], 0],
  ])('handles a loan %s', (_, loans, count) =>
    expect(find(storyOf([...base(), ...loans]), 'event-order')).toHaveLength(count))

  it('never pairs loans of different amounts', () => {
    const story = storyOf([...base(), loan('L1', 'Loan registered', '2021-01-01', 'Bank A', 900000), loan('L2', 'Loan repaid', '2020-01-01')])
    expect(find(story, 'event-order').map((f) => f.filingIds)).toEqual([['L2']])
  })

  it('allows that two filings may be two loans', () => {
    const story = storyOf([...base(), loan('L1', 'Loan registered', '2021-01-01'), loan('L2', 'Loan repaid', '2020-01-01')])
    expect(find(story, 'event-order')[0]!.why).toMatch(/filing dates.*could also be two different loans/)
  })

  const inIdOrder = (repaid: string, id = 'A35') => [
    ...base().map((row, i) => ({ ...row, id: `A${(i + 1) * 10}` })),
    loan('A45', 'Loan registered', '2020-12-01'),
    { ...loan(id, 'Loan repaid', repaid) },
  ]
  const why = (rows: unknown[]) => find(storyOf(rows), 'event-order')[0]!.why

  it('suggests a mistyped year only when the ID leaves one possibility', () => {
    // A75 sits between A70 (2022-10-20) and A80 (2022-11-20).
    expect(why(inIdOrder('2019-11-01', 'A75'))).toMatch(/2022 may have been mistyped as 2019\. That is only a possibility/)
    expect(why(inIdOrder('2019-06-01', 'A75'))).not.toMatch(/mistyped/)
  })

  it('suggests nothing when IDs are not in date order', () => {
    const rows = inIdOrder('2019-11-01', 'A75').map((row, i) => (i < 8 ? { ...row, id: `A${(8 - i) * 10}` } : row))
    expect(why(rows)).not.toMatch(/falls between/)
  })

  it('flags filings dated before the company or before the year ended', () => {
    const rows = [{ id: 'I1', form: 'Incorporation', filed: '2018-05-01' }, loan('L1', 'Loan registered', '2017-01-01'), ...base()]
    rows[2]!.filed = '2019-02-01'
    expect(find(storyOf(rows), 'event-order')).toHaveLength(2)
  })
})

it('describes unusual filing times without calling them late', () => {
  const rows = base()
  rows[2]!.filed = '2021-01-12'
  const story = storyOf(rows)
  expect(find(story, 'filing-time')[0]!.title).toMatch(/later in the year than the others/)
  expect(story.ask).toEqual([])
  expect(JSON.stringify(story.notes)).not.toMatch(/\blate\b|overdue/)
})

describe('annual returns and the end of the file', () => {
  const withoutLast = (lastDate: string) => {
    const rows = base().slice(0, -1)
    return find(storyOf([...rows, { id: 'Z1', form: 'Other', filed: lastDate }]), 'missing-annual-returns')
  }
  it("isn't missing if the file ends before it was probably due", () => expect(withoutLast('2022-11-28')).toEqual([]))
  it('is missing if the file runs past that date', () => expect(withoutLast('2022-11-29')[0]!.years).toEqual([2021]))
})

describe('shareholders', () => {
  const change = (rows: ReturnType<typeof base>) => find(storyOf(rows), 'shareholders').map((f) => [f.years[0], f.why])
  it('says where a change first appears', () => {
    const rows = base().map((r, i) => (i > 3 && r.shareholders ? { ...r, shareholders: 7 } : r))
    expect(change(rows)).toEqual([[2020, 'The change first appears in this annual return. The 2019-20 one showed 3.']])
  })
  it("says it can't tell the year when returns are missing between", () => {
    const rows = base().filter((_, i) => i !== 3).map((r) => (r.id === 'A6' ? { ...r, shareholders: 7 } : r))
    expect(change(rows)[0]![1]).toMatch(/before it in this file is for 2018-19, so we can't tell which year/)
  })
})

it.each([
  [{ revenue: 130, profit: 9 }, 'raised revenue by ₹10 lakh and cut profit by ₹3 lakh'],
  [{ revenue: 120, profit: -4 }, 'turned a profit of ₹12 lakh into a loss of ₹4 lakh'],
])('says what a revision changed: %o', (figures, words) => {
  const revised = { id: 'R1', form: 'Accounts', filed: '2020-12-15', financial_year: '2019-20', unit: 'lakhs', note: 'Revised', ...figures }
  const story = storyOf([...base(), revised])
  expect(find(story, 'revised-accounts')[0]!.why).toContain(words)
  expect(story.years[1]!.notes).toContain('These are the revised figures, filed on 15 Dec 2020.')
})

it('asks one question about many unclear dates, not one each', () => {
  const rows = Array.from({ length: 500 }, (_, i) => ({ id: `X${i}`, form: 'Other', filed: '04/05/2019' }))
  expect(storyOf(rows).ask.map((f) => f.title)).toEqual(['500 dates can be read two ways'])
})
