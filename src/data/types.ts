/** One row exactly as it appears in the file. Never modified. */
export type RawFiling = Readonly<Record<string, unknown>>

export interface AppError {
  title: string
  detail: string
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: AppError }

/** A row we could not use, with the reasons in plain words. */
export interface SetAside {
  position: number
  id: string | null
  reasons: string[]
  original: unknown
  /** Set when the row is a set of accounts for a year we could read. */
  accountsYear: number | null
}

export interface ValidFile {
  company: string | null
  note: string | null
  filings: { position: number; original: RawFiling }[]
  setAside: SetAside[]
}

export type DateReading =
  | { kind: 'standard'; iso: string }
  | { kind: 'reformatted'; iso: string }
  | { kind: 'ambiguous'; iso: string; otherIso: string }
  | { kind: 'unreadable'; iso: null }

export type Unit = 'rupees' | 'thousands' | 'lakhs' | 'millions' | 'crores'

export type Kind =
  | 'incorporation'
  | 'accounts'
  | 'annual-return'
  | 'share-allotment'
  | 'loan-registered'
  | 'loan-repaid'
  | 'director-joined'
  | 'director-left'
  | 'other'

export interface Money {
  /** The number exactly as filed. */
  filed: number
  /** The same amount in rupees, for comparison only. */
  inr: number
}

export interface Accounts {
  unit: Unit
  revenue: Money
  profit: Money
}

/** A readable filing. Everything derived sits beside the original, never in it. */
export interface Filing {
  position: number
  id: string
  form: string
  kind: Kind
  filedText: string
  date: DateReading
  /** Financial years are held as their starting year: 2016-17 is 2016. */
  year: number | null
  accounts: Accounts | null
  original: RawFiling
}

export type Rule =
  | 'unit-slip'
  | 'missing-accounts'
  | 'missing-annual-returns'
  | 'event-order'
  | 'revised-accounts'
  | 'same-id'
  | 'date-unclear'
  | 'duplicate'
  | 'mixed-units'
  | 'date-format'
  | 'filing-time'
  | 'part-year'
  | 'shareholders'

/** ask: a real doubt. tidied: harmless. note: context shown beside its year. */
export type Group = 'ask' | 'tidied' | 'note'

export interface Finding {
  rule: Rule
  group: Group
  /** 1 is the most serious. */
  severity: 1 | 2 | 3
  years: number[]
  filingIds: string[]
  title: string
  /** What the file says. */
  filed: string
  /** Why it stands out. */
  why: string
  /** How this page handled it. */
  handled: string
  /** What to ask the company. */
  question: string | null
}

/** Why a year's figures can't be taken at face value. */
export type YearDoubt =
  | { kind: 'likely-unit'; likelyUnit: Unit; revenueInr: number; profitInr: number }
  | { kind: 'unclear' }

export interface YearAccounts {
  year: number
  chosen: Filing
  /** Other versions filed for the same year, oldest first. */
  others: Filing[]
  /** False when nothing says which version is the final one. */
  certain: boolean
}

export type YearStatus =
  | 'filed'
  | 'likely-unit'
  | 'unclear'
  | 'missing'
  | 'unreadable'
  | 'no-accounts-expected'

export interface YearFigures {
  /** The filed amounts, written the one readable way, or in the filed unit when that unit is in question. */
  revenue: string
  profit: string
  revenueInr: number
  profitInr: number
  /** Present only for a probable unit mistake. */
  likely: { revenue: string; profit: string; revenueInr: number; profitInr: number } | null
}

export interface StoryEvent {
  filingId: string
  iso: string | null
  filedText: string
  text: string
  flagged: boolean
}

export interface StoryYear {
  year: number
  label: string
  status: YearStatus
  figures: YearFigures | null
  revenueChange: string | null
  profitChange: string | null
  /** Why no comparison is given, when there isn't one. */
  noChangeReason: string | null
  events: StoryEvent[]
  notes: string[]
}

export interface Story {
  company: string
  /** A note the file carries about itself, if any. */
  fileNote: string | null
  sentences: string[]
  latest: { label: string; revenue: string; profit: string; margin: string | null } | null
  years: StoryYear[]
  undatedEvents: StoryEvent[]
  ask: Finding[]
  tidied: Finding[]
  notes: Finding[]
  setAside: SetAside[]
  /** Every readable filing, in file order, duplicates included. */
  filings: Filing[]
  lastFiled: string | null
}
