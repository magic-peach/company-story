import { type CSSProperties, useState } from 'react'
import type { StoryYear } from '../data/types.ts'
import { type Measure, placeBars } from './chartScale.ts'
import { ShowAll } from './ShowAll.tsx'

const LIMIT = 15

/** Two charts with the same years in the same order. Every value is written out, so nothing needs hover. */
export function Charts({ years }: { years: StoryYear[] }) {
  const [open, setOpen] = useState(false)
  const all = years.filter((y) => y.status !== 'no-accounts-expected')
  const charted = open ? all : all.slice(-LIMIT)
  if (!all.some((y) => y.figures)) return null
  return (
    <section aria-labelledby="money">
      <h2 id="money">Revenue and profit</h2>
      <div className="charts">
        <Chart title="Revenue" measure="revenue" years={charted} />
        <Chart title="Profit or loss" measure="profit" years={charted} />
      </div>
      {charted.some((y) => y.status === 'likely-unit') && (
        <p className="key">
          <span className="swatch hatched" aria-hidden="true" />
          Our reading of a figure that was probably filed in the wrong unit
        </p>
      )}
      {charted.some((y) => y.status === 'unclear') && (
        <p className="key">
          <span className="swatch unclear" aria-hidden="true" />
          Filed figure we can't confirm
        </p>
      )}
      {all.length > LIMIT && (
        <ShowAll which="latest" open={open} limit={LIMIT} total={all.length} noun="years" onToggle={() => setOpen(!open)} />
      )}
    </section>
  )
}

function Chart({ title, measure, years }: { title: string; measure: Measure; years: StoryYear[] }) {
  const { zero, bars } = placeBars(years, measure)
  return (
    <figure>
      <figcaption>{title}</figcaption>
      <ol className="chart" style={{ '--zero': zero } as CSSProperties}>
        {years.map((year) => {
          const bar = bars.get(year.year)
          return (
            <li key={year.year}>
              <span className="chart-year">{year.label}</span>
              {bar && year.figures ? (
                <Plot year={year} figures={year.figures} bar={bar} measure={measure} />
              ) : (
                <span className="gap">
                  {year.status === 'unreadable' ? "Accounts can't be read" : 'No accounts in this file'}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </figure>
  )
}

function Plot({ year, figures, bar, measure }: {
  year: StoryYear
  figures: NonNullable<StoryYear['figures']>
  bar: { start: number; size: number; beyond: boolean }
  measure: Measure
}) {
  const loss = (figures.likely ?? figures)[measure === 'revenue' ? 'revenueInr' : 'profitInr'] < 0
  const look = year.status === 'likely-unit' ? 'hatched' : year.status === 'unclear' ? 'unclear' : ''
  return (
    <span className="plot" style={{ '--start': bar.start, '--size': bar.size } as CSSProperties}>
      <span className={`mark ${look} ${loss ? 'loss' : ''}`} aria-hidden="true" />
      <span className={`value ${loss ? 'loss' : ''}`}>
        {figures.likely ? (
          <>
            Likely {figures.likely[measure]}
            <small>filed as {figures[measure]}</small>
          </>
        ) : (
          <>
            {figures[measure]}
            {year.status === 'unclear' && <small>{bar.beyond ? 'in doubt, beyond this scale' : 'in doubt'}</small>}
          </>
        )}
      </span>
    </span>
  )
}
