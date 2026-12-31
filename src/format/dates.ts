const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** 2019-10-29 → 29 Oct 2019 */
export function formatDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  return `${day} ${MONTHS[(month ?? 1) - 1]} ${year}`
}

/** 2016 → 2016-17 */
export function yearLabel(start: number): string {
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`
}

/** The financial year (April to March) that a date falls in. */
export function financialYearOf(iso: string): number {
  const [year = 0, month = 1] = iso.split('-').map(Number)
  return month >= 4 ? year : year - 1
}

export function joinWords(items: string[]): string {
  if (items.length < 2) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
}

/** [2018, 2019, 2020, 2023] → "2018-19 to 2020-21 and 2023-24" */
export function yearRanges(years: number[]): string {
  const runs: number[][] = []
  for (const year of [...years].sort((a, b) => a - b)) {
    const run = runs.at(-1)
    if (run && year - run.at(-1)! <= 1) run.push(year)
    else runs.push([year])
  }
  return joinWords(
    runs.flatMap((run) =>
      run.length > 2
        ? [`${yearLabel(run[0]!)} to ${yearLabel(run.at(-1)!)}`]
        : run.map(yearLabel),
    ),
  )
}

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count.toLocaleString('en-IN')} ${count === 1 ? one : many}`
