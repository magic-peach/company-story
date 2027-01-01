import type { Finding } from '../data/types.ts'
import { LongText } from './LongText.tsx'

/** Never shortened: other parts of the page link to these by number. */
export function Questions({ ask }: { ask: Finding[] }) {
  return (
    <section aria-labelledby="ask">
      <h2 id="ask">Questions to ask the company</h2>
      {ask.length === 0 ? (
        <p>We found nothing in these filings to question.</p>
      ) : (
        <>
          <p className="intro">The most serious come first. We haven't changed any filed value.</p>
          <ol className="questions">
            {ask.map((finding, i) => (
              <li key={i} id={`question-${i + 1}`} tabIndex={-1}>
                <h3><LongText>{finding.question ?? finding.title}</LongText></h3>
                <dl>
                  <div><dt>What was filed</dt><dd><LongText>{finding.filed}</LongText></dd></div>
                  <div><dt>Why it stands out</dt><dd><LongText limit={400}>{finding.why}</LongText></dd></div>
                  <div><dt>What we did</dt><dd><LongText>{finding.handled}</LongText></dd></div>
                </dl>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  )
}
