import { useEffect, useRef, useState } from 'react'
import sampleText from '../filings.json?raw'
import { readStory } from './data/pipeline.ts'
import type { AppError, Story } from './data/types.ts'
import { Charts } from './ui/Charts.tsx'
import { ErrorMessage } from './ui/ErrorMessage.tsx'
import { FileInput } from './ui/FileInput.tsx'
import { Filings } from './ui/Filings.tsx'
import { Questions } from './ui/Questions.tsx'
import { Summary } from './ui/Summary.tsx'
import { Tidied } from './ui/Tidied.tsx'
import { Timeline } from './ui/Timeline.tsx'

const sample = readStory(sampleText)

export function App() {
  const [own, setOwn] = useState<Story | null>(null)
  const [error, setError] = useState<AppError | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const story = own ?? (sample.ok ? sample.value : null)

  useEffect(() => {
    if (story) document.title = `${story.company.slice(0, 80)} | Company story`
  }, [story])

  function open(text: string) {
    let result: ReturnType<typeof readStory>
    try {
      result = readStory(text)
    } catch {
      // No known file gets here, but a reader should never be left without an answer.
      return setError({ title: "This file couldn't be read", detail: 'Compare its layout with the sample file and try again.' })
    }
    if (!result.ok) return setError(result.error)
    setError(null)
    show(result.value)
  }

  function show(next: Story | null) {
    setOwn(next)
    setError(null)
    // Wait for the new story to be on the page, then start the reader at its top.
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true })
      window.scrollTo({ top: 0, behavior: 'instant' })
    })
  }

  return (
    <>
      <a className="skip" href="#main">Skip to the story</a>
      <header className="bar">
        <p>Company story</p>
        <a href="#your-file">Read your own file</a>
      </header>
      {/* The key resets "show all" buttons when another file is opened. */}
      <main id="main" key={own ? 'own' : 'sample'}>
        {story ? (
          <>
            <Summary story={story} headingRef={heading} />
            <Charts years={story.years} />
            <Timeline story={story} />
            <Questions ask={story.ask} />
            <Tidied tidied={story.tidied} />
            <Filings story={story} />
          </>
        ) : (
          !sample.ok && <ErrorMessage error={sample.error} />
        )}
        <FileInput
          error={error}
          showingOwn={own !== null}
          onText={open}
          onError={setError}
          onSample={() => show(null)}
        />
      </main>
    </>
  )
}
