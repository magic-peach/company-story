import { describe, expect, it } from 'vitest'
import { MAX_CHARACTERS } from '../src/data/parse.ts'
import { readStory } from '../src/data/pipeline.ts'
import { MAX_FILINGS } from '../src/data/validate.ts'
import { storyOf, toText, yearsOf } from './helpers.ts'

const errorFor = (text: string) => {
  const result = readStory(text)
  return result.ok ? null : `${result.error.title}. ${result.error.detail}`
}

describe('whole-file problems', () => {
  it.each([
    ['nothing', '', /empty/],
    ['only spaces', ' \n\t ', /empty/],
    ['broken JSON', '{"a": 1,\n"b": }', /isn't valid JSON/],
    ['cut-off JSON', '{"company": "A", "filings": [', /isn't valid JSON/],
    ['a list, not a company', '[]', /doesn't look like/],
    ['null', 'null', /doesn't look like/],
    ['filings that are not a list', '{"filings": {}}', /doesn't look like/],
    ['no filings', '{"filings": []}', /no filings/],
    ['only unusable filings', '{"filings": [1, null]}', /None of the filings/],
  ])('explains %s', (_, text, message) => expect(errorFor(text)).toMatch(message))

  it('rejects text and lists over the limits', () => {
    expect(errorFor(' '.repeat(MAX_CHARACTERS) + '{}')).toMatch(/too long/)
    expect(errorFor(toText(Array(MAX_FILINGS + 1).fill(0)))).toMatch(/too many filings/)
  })

  it('accepts a file at the filings limit, and very long names', () => {
    const rows = Array.from({ length: MAX_FILINGS }, (_, i) => ({ id: `X${i}`, form: 'Other', filed: '2020-01-01' }))
    expect(storyOf(rows).filings).toHaveLength(MAX_FILINGS)
    const long = readStory(toText(yearsOf({ 2020: 5 }), 'x'.repeat(50_000)))
    expect(long.ok && long.value.company).toHaveLength(50_000)
  })

  it('accepts a byte order mark and a missing company name', () => {
    const result = readStory(`\uFEFF${JSON.stringify({ filings: yearsOf({ 2020: 5 }) })}`)
    expect(result.ok && result.value.company).toBe('Unnamed company')
  })
})

describe('single bad filings', () => {
  const good = yearsOf({ 2020: 50, 2021: 60, 2022: 70 })

  it.each([
    ['text for revenue', { revenue: '60' }, /revenue "60" isn't a number/],
    ['no profit', { profit: null }, /profit \(missing\)/],
    ['unknown unit', { unit: 'dollars' }, /unit "dollars"/],
    ['a unit named after an object method', { unit: 'constructor' }, /unit "constructor"/],
    ['impossible year', { financial_year: '2021-25' }, /financial year "2021-25"/],
    ['no ID', { id: '' }, /no ID/],
    ['an impossible number', { revenue: 1e305 }, /too large to be real/],
    ['a number only too large in its unit', { revenue: 1e12, unit: 'crores' }, /too large to be real in crores/],
  ])('sets aside %s and loads the rest', (_, change, reason) => {
    const story = storyOf(good.map((row, i) => (i === 2 ? { ...row, ...change } : row)))
    expect(story.setAside).toHaveLength(1)
    expect(story.setAside[0]!.position).toBe(3)
    expect(story.setAside[0]!.reasons.join()).toMatch(reason)
    expect(story.filings).toHaveLength(5)
  })

  it('sets aside endless nesting', () => {
    const nested = `{"id":"D","form":"Other","x":${'['.repeat(50_000)}${']'.repeat(50_000)}}`
    const result = readStory(toText([...good, 'HERE']).replace('"HERE"', nested))
    expect(result.ok && result.value.setAside.map((s) => s.reasons[0])).toEqual(['it has lists inside lists too many levels deep'])
  })

  it('calls a year with unusable accounts unreadable, not missing', () => {
    const story = storyOf(good.map((row, i) => (i === 2 ? { ...row, revenue: '60' } : row)))
    expect(story.years.map((y) => y.status)).toEqual(['filed', 'unreadable', 'filed'])
    expect(story.ask.filter((f) => f.rule === 'missing-accounts')).toEqual([])
  })
})
