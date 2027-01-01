import type { AppError, Result } from './types.ts'

export const MAX_CHARACTERS = 1_000_000

/** Text → JSON value, or a message a non-programmer can act on. */
export function parse(text: string): Result<unknown> {
  const body = text.replace(/^\uFEFF/, '')
  if (body.trim() === '')
    return fail('This file is empty', 'Choose a JSON file that contains a list of filings.')
  if (body.length > MAX_CHARACTERS)
    return { ok: false, error: tooLong() }
  try {
    return { ok: true, value: JSON.parse(body) }
  } catch (error) {
    return fail("This isn't valid JSON", `${whereItBroke(error, body)} Check the file and try again.`)
  }
}

export const tooLong = (): AppError => ({
  title: 'This file is too long',
  detail: `The limit is ${MAX_CHARACTERS.toLocaleString('en-IN')} characters.`,
})

function whereItBroke(error: unknown, body: string): string {
  const message = error instanceof Error ? error.message : ''
  // Browsers word this differently: some give a position, some a line, some neither.
  const line = /line (\d+)/.exec(message)?.[1]
  if (line) return `It stops making sense at line ${line}.`
  const position = /position (\d+)/.exec(message)?.[1]
  if (position) return `It stops making sense at line ${body.slice(0, Number(position)).split('\n').length}.`
  if (/end of|unterminated/i.test(message)) return 'It seems to be cut off before the end.'
  return "It contains text that can't be read as JSON."
}

function fail(title: string, detail: string): Result<never> {
  return { ok: false, error: { title, detail } }
}
