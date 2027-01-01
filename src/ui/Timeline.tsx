import type { Finding, Story, StoryEvent, StoryYear } from '../data/types.ts'
import { formatDate } from '../format/dates.ts'
import { LongList } from './LongList.tsx'
import { LongText } from './LongText.tsx'
import { Text } from './Text.tsx'

export function Timeline({ story }: { story: Story }) {
  return (
    <section aria-labelledby="years">
      <h2 id="years">Year by year</h2>
      <p className="intro">
        Each year runs from April to March. Accounts and annual returns sit with the year they cover, and other events
        with the year they were filed. All dates are filing dates.
      </p>
      <LongList ordered limit={20} noun="years" className="timeline">
        {story.years.map((year) => (
          <li key={year.year} className={`year ${year.status}`}>
            <h3>{year.label}</h3>
            <div>
              <Money year={year} />
              <Links to={story.ask} about={(f) => f.rule !== 'missing-annual-returns' && f.rule !== 'event-order' && f.years.includes(year.year)} />
              {year.notes.map((note) => <p key={note} className="aside"><Text>{note}</Text></p>)}
              <Events events={year.events} ask={story.ask} />
            </div>
          </li>
        ))}
      </LongList>
      {story.undatedEvents.length > 0 && (
        <>
          <h3>Without a usable date</h3>
          <Events events={story.undatedEvents} ask={story.ask} />
        </>
      )}
    </section>
  )
}

function Money({ year }: { year: StoryYear }) {
  const { figures } = year
  if (year.status === 'missing') return <p className="year-money">There are no accounts for this year in the file.</p>
  if (year.status === 'unreadable')
    return <p className="year-money">The accounts for this year <a href="#set-aside">can't be read</a>.</p>
  if (!figures) return null
  const loss = figures.profitInr < 0
  return (
    <>
      <p className="year-money">
        Revenue {figures.revenue}, <span className={loss ? 'loss' : ''}>{loss ? figures.profit : `profit ${figures.profit}`}</span>
        {figures.likely && <> as filed. Likely revenue {figures.likely.revenue}, {figures.likely.profitInr < 0 ? '' : 'profit '}{figures.likely.profit}.</>}
      </p>
      {year.revenueChange && <p><Text>{`${year.revenueChange}. ${year.profitChange}.`}</Text></p>}
      {year.noChangeReason && <p className="aside"><Text>{`${year.noChangeReason}.`}</Text></p>}
    </>
  )
}

function Events({ events, ask }: { events: StoryEvent[]; ask: Finding[] }) {
  if (events.length === 0) return null
  return (
    <LongList limit={12} noun="events" className="events">
      {events.map((event, i) => (
        <li key={i}>
          <span className="event-date">{event.iso ? formatDate(event.iso) : <LongText>{event.filedText || 'No date'}</LongText>}</span>
          <span>
            <LongText>{event.text}</LongText>
            {event.flagged && (
              <> <Links to={ask} about={(f) => ['event-order', 'date-unclear'].includes(f.rule) && f.filingIds.includes(event.filingId)} /></>
            )}
          </span>
        </li>
      ))}
    </LongList>
  )
}

function Links({ to, about }: { to: Finding[]; about: (finding: Finding) => boolean }) {
  return to.map((finding, i) =>
    about(finding) ? <a key={i} className="see" href={`#question-${i + 1}`}>See question {i + 1}</a> : null,
  )
}
