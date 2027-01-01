import type { Finding } from '../data/types.ts'
import { LongList } from './LongList.tsx'
import { LongText } from './LongText.tsx'

export function Tidied({ tidied }: { tidied: Finding[] }) {
  return (
    <section aria-labelledby="tidied">
      <h2 id="tidied">What we tidied up</h2>
      {tidied.length === 0 ? (
        <p>Nothing needed tidying.</p>
      ) : (
        <LongList limit={9} noun="items" className="tidied">
          {tidied.map((finding, i) => (
            <li key={i}>
              <h3><LongText>{finding.title}</LongText></h3>
              <p><LongText>{finding.filed}</LongText> {finding.why}</p>
              <p><LongText>{finding.handled}</LongText></p>
            </li>
          ))}
        </LongList>
      )}
    </section>
  )
}
