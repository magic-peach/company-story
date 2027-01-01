import { financialYearOf, joinWords, plural, yearLabel, yearRanges } from '../format/dates.ts'
import { formatFiled, formatInr, formatProfit } from '../format/rupees.ts'
import { readText } from './read.ts'
import type {
  Filing, Finding, SetAside, Story, StoryEvent, StoryYear, YearAccounts, YearDoubt, YearFigures, YearStatus,
} from './types.ts'

export interface Analysis {
  company: string | null
  note: string | null
  filings: Filing[]
  kept: Filing[]
  accounts: YearAccounts[]
  expected: number[]
  doubts: Map<number, YearDoubt>
  findings: Finding[]
  setAside: SetAside[]
}

export function summarise(a: Analysis): Story {
  const findings = [...a.findings].sort((x, y) => x.severity - y.severity)
  const group = (name: Finding['group']) => findings.filter((f) => f.group === name)
  const ask = group('ask')
  const notes = group('note')
  const misordered = new Set(ask.filter((f) => f.rule === 'event-order').flatMap((f) => f.filingIds))
  const events = a.kept.filter((f) => f.kind !== 'accounts')
  const toEvent = (f: Filing): StoryEvent => ({
    filingId: f.id,
    iso: f.date.iso,
    filedText: f.filedText,
    text: describe(f),
    flagged: misordered.has(f.id) || f.date.kind === 'ambiguous' || f.date.kind === 'unreadable',
  })
  // Annual returns belong to the year they cover; other events to the year they were filed in.
  const eventYear = (f: Filing) => f.year ?? (f.date.iso ? financialYearOf(f.date.iso) : null)

  const allYears = [...new Set([...a.expected, ...events.flatMap((f) => eventYear(f) ?? [])])].sort((x, y) => x - y)
  const statuses = new Map(allYears.map((year) => [year, statusOf(year, a)]))
  const years = allYears.map((year): StoryYear => {
    const status = statuses.get(year)!
    const accounts = a.accounts.find((x) => x.year === year)
    return {
      year,
      label: yearLabel(year),
      status,
      figures: accounts ? figuresOf(accounts, a.doubts.get(year)) : null,
      ...changeInto(year, a, statuses),
      events: events
        .filter((f) => eventYear(f) === year)
        .sort((x, y) => (x.date.iso ?? '9').localeCompare(y.date.iso ?? '9'))
        .map(toEvent),
      notes: notes.filter((n) => n.years.includes(year)).map((n) => [n.title, n.why].filter(Boolean).join('. ')),
    }
  })

  const trusted = a.accounts.filter((x) => statuses.get(x.year) === 'filed')
  return {
    company: a.company ?? 'Unnamed company',
    fileNote: a.note,
    sentences: tell(trusted, a.accounts, years, ask),
    latest: latestOf(trusted.at(-1)),
    years,
    undatedEvents: events.filter((f) => eventYear(f) === null).map(toEvent),
    ask,
    tidied: group('tidied'),
    notes,
    setAside: a.setAside,
    filings: a.filings,
    lastFiled: a.kept.flatMap((f) => f.date.iso ?? []).sort().at(-1) ?? null,
  }
}

function statusOf(year: number, a: Analysis): YearStatus {
  const accounts = a.accounts.find((x) => x.year === year)
  if (accounts) return a.doubts.get(year)?.kind ?? (accounts.certain ? 'filed' : 'unclear')
  if (a.setAside.some((s) => s.accountsYear === year)) return 'unreadable'
  return a.expected.includes(year) ? 'missing' : 'no-accounts-expected'
}

function figuresOf({ chosen }: YearAccounts, doubt: YearDoubt | undefined): YearFigures {
  const { unit, revenue, profit } = chosen.accounts!
  const likely = doubt?.kind === 'likely-unit' ? doubt : null
  return {
    revenue: likely ? formatFiled(revenue.filed, unit) : formatInr(revenue.inr),
    profit: likely ? formatFiled(profit.filed, unit) : formatProfit(profit.inr),
    revenueInr: revenue.inr,
    profitInr: profit.inr,
    likely: likely && {
      revenue: formatInr(likely.revenueInr),
      profit: formatProfit(likely.profitInr),
      revenueInr: likely.revenueInr,
      profitInr: likely.profitInr,
    },
  }
}

/** Compares a year with the one before it, only when both can be trusted. */
function changeInto(year: number, a: Analysis, statuses: Map<number, YearStatus>) {
  const none = (noChangeReason: string | null) => ({ revenueChange: null, profitChange: null, noChangeReason })
  const now = a.accounts.find((x) => x.year === year)?.chosen.accounts
  const before = a.accounts.find((x) => x.year === year - 1)?.chosen.accounts
  if (!now) return none(null)
  if (!a.accounts.some((x) => x.year < year)) return none('First accounts in this file')
  if (statuses.get(year) !== 'filed') return none("Not compared, because this year's figures are in doubt")
  if (!before) return none(`Not compared, because there are no usable accounts for ${yearLabel(year - 1)}`)
  if (statuses.get(year - 1) !== 'filed')
    return none(`Not compared, because the ${yearLabel(year - 1)} figures are in doubt`)
  return {
    revenueChange: revenueChange(before.revenue.inr, now.revenue.inr),
    profitChange: profitChange(before.profit.inr, now.profit.inr),
    noChangeReason: null,
  }
}

export function revenueChange(from: number, to: number): string {
  if (from === to) return 'Revenue unchanged'
  if (from === 0) return `Revenue started, at ${formatInr(to)}`
  if (to === 0) return 'Revenue fell to nothing'
  if (to / from >= 2) return `Revenue grew to ${(to / from).toLocaleString('en-IN', { maximumFractionDigits: 1 })} times the year before`
  const percent = Math.abs((to / from - 1) * 100)
  return `Revenue ${to > from ? 'up' : 'down'} ${percent < 1 ? 'less than 1' : Math.round(percent)}%`
}

/**
 * Percentages mislead when profit crosses zero, so profit is described in rupees.
 * No article comes before an amount: "a" or "an" would depend on how it's read aloud.
 */
export function profitChange(from: number, to: number): string {
  if (from === to) return from < 0 ? 'Loss unchanged' : 'Profit unchanged'
  const range = `from ${formatInr(Math.abs(from))} to ${formatInr(Math.abs(to))}`
  if (from > 0 && to > 0) return `Profit ${to > from ? 'rose' : 'fell'} ${range}`
  if (from < 0 && to < 0) return `Loss ${to < from ? 'grew' : 'narrowed'} ${range}`
  const name = (value: number) =>
    value === 0 ? 'break-even' : `${value < 0 ? 'a loss' : 'a profit'} of ${formatInr(Math.abs(value))}`
  return `Went from ${name(from)} to ${name(to)}`
}

function latestOf(accounts: YearAccounts | undefined): Story['latest'] {
  if (!accounts) return null
  const { revenue, profit } = accounts.chosen.accounts!
  const margin = revenue.inr > 0 ? (profit.inr / revenue.inr) * 100 : null
  return {
    label: yearLabel(accounts.year),
    revenue: formatInr(revenue.inr),
    profit: formatProfit(profit.inr),
    margin: margin === null ? null : `${margin < 0 ? '−' : ''}${Math.abs(margin).toLocaleString('en-IN', { maximumFractionDigits: 1 })}%`,
  }
}

function tell(trusted: YearAccounts[], all: YearAccounts[], years: StoryYear[], ask: Finding[]): string[] {
  const sentences: string[] = []
  const first = trusted[0]
  const last = trusted.at(-1)
  if (!first || !last) {
    sentences.push(
      all.length > 0
        ? "This file has accounts, but we can't rely on the figures until the questions below are answered."
        : "This file has no accounts we can read, so we can't show revenue or profit.",
    )
  } else {
    const from = first.chosen.accounts!.revenue.inr
    const to = last.chosen.accounts!.revenue.inr
    const start = `${formatInr(from)} in ${yearLabel(first.year)}`
    const end = `${formatInr(to)} in ${yearLabel(last.year)}`
    const breaks = interruptions(trusted, years)
    const ends = first === last ? end : `${start} and ${end}`
    sentences.push(
      breaks.length > 0
        ? `Revenue was ${ends}.`
        : first === last || from === to
          ? `Revenue was ${ends}.`
          : `Revenue ${to > from ? 'grew' : 'fell'} from ${start} to ${end}.`,
    )
    if (breaks.length > 0) sentences.push(breaks.join(' '))
    sentences.push(profitSentence(trusted))
  }
  sentences.push(
    ask.length > 0
      ? `The filings leave ${plural(ask.length, 'question')} to ask the company.`
      : 'We found nothing in the filings to question.',
  )
  return sentences
}

/** Short sentences on whatever stops the first and last figures from telling the whole story. */
function interruptions(trusted: YearAccounts[], years: StoryYear[]): string[] {
  const grewOverall = trusted.at(-1)!.chosen.accounts!.revenue.inr > trusted[0]!.chosen.accounts!.revenue.inr
  const fell = trusted.filter((now, i) => {
    const before = trusted[i - 1]
    return before?.year === now.year - 1 && now.chosen.accounts!.revenue.inr < before.chosen.accounts!.revenue.inr
  })
  const having = (...statuses: YearStatus[]) => years.filter((y) => statuses.includes(y.status)).map((y) => y.year)
  const missing = having('missing')
  const unreadable = having('unreadable')
  const doubtful = having('likely-unit', 'unclear')
  return [
    ...(grewOverall && fell.length > 0 ? [`Revenue fell in ${yearRanges(fell.map((x) => x.year))}.`] : []),
    ...(missing.length > 0 ? [`There are no accounts for ${yearRanges(missing)}.`] : []),
    ...(unreadable.length > 0 ? [`The ${yearRanges(unreadable)} accounts can't be read.`] : []),
    ...(doubtful.length > 0 ? [`The ${yearRanges(doubtful)} figures are in doubt.`] : []),
  ]
}

function profitSentence(trusted: YearAccounts[]): string {
  const last = trusted.at(-1)!
  const profit = last.chosen.accounts!.profit.inr
  const earlierLosses = trusted.slice(0, -1).filter((x) => x.chosen.accounts!.profit.inr < 0).map((x) => x.year)
  const inYear = yearLabel(last.year)
  const now =
    profit < 0
      ? `It lost ${formatInr(-profit)} in ${inYear}`
      : profit === 0
        ? `It broke even in ${inYear}`
        : `It made a profit of ${formatInr(profit)} in ${inYear}`
  return earlierLosses.length > 0
    ? `${now}, and filed ${earlierLosses.length === 1 ? 'a loss' : 'losses'} for ${yearRanges(earlierLosses)}.`
    : `${now}.`
}

/** One plain sentence per event. Missing details are left out, not guessed. */
function describe(f: Filing): string {
  const row = f.original
  const money = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? formatInr(value) : null)
  const count = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null)
  switch (f.kind) {
    case 'incorporation': {
      const directors = Array.isArray(row.directors) ? row.directors.flatMap((d) => readText(d) ?? []) : []
      const capital = money(row.capital_inr)
      return `Company formed${directors.length ? ` with ${joinWords(directors)} as ${directors.length === 1 ? 'director' : 'directors'}` : ''}${capital ? `${directors.length ? ' and' : ' with'} ${capital} of capital` : ''}`
    }
    case 'annual-return': {
      const holders = count(row.shareholders)
      return `Annual return filed${holders === null ? '' : `, showing ${plural(holders, 'shareholder')}`}`
    }
    case 'share-allotment': {
      const shares = count(row.shares)
      const raised = money(row.raised_inr)
      return `Issued ${shares === null ? 'new shares' : plural(shares, 'new share')}${raised ? `, raising ${raised}` : ''}`
    }
    case 'loan-registered':
    case 'loan-repaid': {
      const amount = money(row.amount_inr)
      const lender = readText(row.lender)
      return f.kind === 'loan-registered'
        ? `Loan${amount ? ` of ${amount}` : ''}${lender ? ` from ${lender}` : ''} registered`
        : `Loan${amount ? ` of ${amount}` : ''}${lender ? ` from ${lender}` : ''} repaid`
    }
    case 'director-joined':
      return `${readText(row.name) ?? 'Someone (no name given)'} joined as a director`
    case 'director-left':
      return `${readText(row.name) ?? 'Someone (no name given)'} left as a director`
    default:
      return `${f.form} filed`
  }
}
