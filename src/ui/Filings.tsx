import type { Story } from '../data/types.ts'
import { formatDate } from '../format/dates.ts'
import { filedFields } from '../format/filing.ts'
import { LongList } from './LongList.tsx'
import { LongText } from './LongText.tsx'

export function Filings({ story }: { story: Story }) {
  return (
    <section aria-labelledby="filings">
      <h2 id="filings">All filings</h2>
      <p className="intro">Values and units exactly as filed, in the order they appear in the file.</p>
      <LongList limit={8} noun="filings" className="filings">
        {story.filings.map((filing) => (
          <li key={filing.position}>
            <div>
              <h3><LongText limit={80}>{filing.form}</LongText></h3>
              <p className="aside">
                <LongText limit={40}>{filing.id}</LongText>
                {filing.date.iso ? `, ${formatDate(filing.date.iso)}` : ', no usable date'}
              </p>
            </div>
            <dl>
              {filedFields(filing).map((field) => (
                <div key={field.label}>
                  <dt><LongText limit={60}>{field.label}</LongText></dt>
                  <dd><LongText>{field.value}</LongText></dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </LongList>
      {story.setAside.length > 0 && (
        <div id="set-aside">
          <h3>Filings we couldn't read</h3>
          <p>These are left out of the story. Fix them in the file to include them.</p>
          <LongList limit={20} noun="unread filings" className="set-aside">
            {story.setAside.map((row) => (
              <li key={row.position}>
                Filing {row.position}{row.id && <> (<LongText limit={40}>{row.id}</LongText>)</>}: {row.reasons.join('; ')}.
              </li>
            ))}
          </LongList>
        </div>
      )}
    </section>
  )
}
