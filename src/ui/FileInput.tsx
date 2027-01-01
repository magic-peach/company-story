import { type ChangeEvent, type FormEvent, useRef } from 'react'
import sampleUrl from '../../filings.json?url&no-inline'
import { MAX_CHARACTERS, tooLong } from '../data/parse.ts'
import type { AppError } from '../data/types.ts'
import { ErrorMessage } from './ErrorMessage.tsx'

interface Props {
  error: AppError | null
  showingOwn: boolean
  onText: (text: string) => void
  onError: (error: AppError) => void
  onSample: () => void
}

export function FileInput({ error, showingOwn, onText, onError, onSample }: Props) {
  const box = useRef<HTMLTextAreaElement>(null)

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    // A character takes at most 4 bytes, so anything bigger is over the limit without reading it.
    if (file.size > MAX_CHARACTERS * 4) onError(tooLong())
    else
      try {
        onText(await file.text())
      } catch {
        onError({ title: "This file couldn't be opened", detail: 'Check that it still exists and try again.' })
      }
    // Lets the same file be chosen again after it is fixed.
    input.value = ''
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    onText(box.current?.value ?? '')
  }

  return (
    <section id="your-file" aria-labelledby="your-file-title" className="your-file">
      <h2 id="your-file-title">Read your own file</h2>
      <p className="intro">
        Your file needs the same layout as our sample.{' '}
        <a href={sampleUrl} download="sample-filings.json">Download the sample file (JSON)</a> and replace its contents
        with your own. Your file is read only in your browser, and never uploaded or stored.
      </p>
      {error && <ErrorMessage error={error} />}
      <div className="ways">
        <label className="field">
          Choose a file
          <input type="file" accept=".json,application/json" onChange={choose} />
        </label>
        <form onSubmit={submit}>
          <label className="field">
            Or paste its contents
            <textarea ref={box} rows={5} spellCheck={false} />
          </label>
          <button type="submit" className="button">Show this story</button>
        </form>
      </div>
      {showingOwn && (
        <button type="button" className="button quiet" onClick={onSample}>Go back to the sample company</button>
      )}
    </section>
  )
}
