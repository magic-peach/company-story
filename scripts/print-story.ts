// Prints the story for a file, to check the data logic without the UI.
// Usage: npm run story -- [path to a filings file]
import { readFileSync } from 'node:fs'
import { formatDate } from '../src/format/dates.ts'
import { formatInr } from '../src/format/rupees.ts'
import { readStory } from '../src/data/pipeline.ts'

const result = readStory(readFileSync(process.argv[2] ?? 'filings.json', 'utf8'))
if (!result.ok) {
  console.log(`${result.error.title}\n${result.error.detail}`)
  process.exit(1)
}
const story = result.value
console.log(`${story.company}\n\n${story.sentences.join('\n')}`)

console.log('\nYEAR BY YEAR')
for (const y of story.years) {
  console.log(`\n${y.label} [${y.status}]`)
  if (y.figures) {
    console.log(`  Filed: revenue ${y.figures.filedRevenue}, profit ${y.figures.filedProfit}`)
    if (y.figures.likelyRevenueInr !== null)
      console.log(`  Likely: revenue ${formatInr(y.figures.likelyRevenueInr)}, profit ${formatInr(y.figures.likelyProfitInr!)}`)
  }
  for (const line of [y.revenueChange, y.profitChange, y.noChangeReason]) if (line) console.log(`  ${line}`)
  for (const e of y.events) console.log(`  - ${e.iso ? formatDate(e.iso) : e.filedText}: ${e.text}${e.flagged ? ' [see questions]' : ''}`)
  for (const note of y.notes) console.log(`  Note: ${note}`)
}

for (const [heading, list] of [['ASK THE COMPANY', story.ask], ['WHAT WE TIDIED UP', story.tidied]] as const) {
  console.log(`\n${heading} (${list.length})`)
  list.forEach((f, i) => {
    console.log(`\n${i + 1}. ${f.title}\n   Filed: ${f.filed}\n   Why: ${f.why}\n   Handled: ${f.handled}`)
    if (f.question) console.log(`   Ask: ${f.question}`)
  })
}
if (story.setAside.length > 0) console.log('\nSET ASIDE')
for (const s of story.setAside) console.log(`  Filing ${s.position}${s.id ? ` (${s.id})` : ''}: ${s.reasons.join('; ')}`)
if (story.lastFiled) console.log(`\nThis file ends on ${formatDate(story.lastFiled)}.`)
