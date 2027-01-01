import type { Ref } from 'react'
import type { Story } from '../data/types.ts'
import { formatDate, plural } from '../format/dates.ts'
import { LongText } from './LongText.tsx'
import { Text } from './Text.tsx'

export function Summary({ story, headingRef }: { story: Story; headingRef: Ref<HTMLHeadingElement> }) {
  const { latest } = story
  return (
    <section className="summary">
      <div>
        <h1 ref={headingRef} tabIndex={-1}>
          <LongText limit={120}>{story.company}</LongText>
        </h1>
        <p className="lead">
          {story.sentences.map((sentence, i) => (
            <span key={sentence} className="sentence">
              {/* The last sentence is always the one about questions. */}
              {i === story.sentences.length - 1 && story.ask.length > 0 ? <a href="#ask">{sentence}</a> : <Text>{sentence}</Text>}
            </span>
          ))}
        </p>
        <p className="aside">
          {story.fileNote && <><LongText>{story.fileNote}</LongText>{' '}</>}
          {story.lastFiled && `This file ends on ${formatDate(story.lastFiled)}. `}
          {story.setAside.length > 0 && (
            <a href="#set-aside">{plural(story.setAside.length, 'filing')} couldn't be read.</a>
          )}
        </p>
      </div>
      {latest && (
        <dl className="latest">
          <div><dt>Revenue in {latest.label}</dt><dd>{latest.revenue}</dd></div>
          <div><dt>Profit in {latest.label}</dt><dd>{latest.profit}</dd></div>
          {latest.margin && <div><dt>Profit margin</dt><dd>{latest.margin}</dd></div>}
        </dl>
      )}
    </section>
  )
}
