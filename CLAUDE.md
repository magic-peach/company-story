# Company story

Take-home project, about 3 hours in total. A web page that turns one made-up
company's filings (`filings.json`) into a story a business owner understands in
a minute. Readers are CAs, lawyers and business owners.

## The page must

- Show what happened year by year.
- Show how revenue and profit changed.
- Find the problems hidden in the data and say how each was handled.
- Work as well on a phone as on a laptop.
- Handle empty, wrong and very long input clearly.
- Be live on a free host, with no sign-in.

Design it as if it goes live on filesure.in tomorrow.

## Constraints

- Vite, React, TypeScript, Vitest.
- Static site: no backend, no AI calls at runtime.
- Data logic is pure functions, separate from the UI: parse, validate, clean,
  detect problems, summarise.
- Never silently change a filed value. If the page shows anything other than
  what was filed, it also shows the filed value and says why.
- Rules must work on any similar file, not only this one. No filing IDs, years,
  names or amounts from `filings.json` in the logic.

## Working rules

- Work only inside this folder.
- Never edit `filings.json`.

## Decisions (approved)

- Build in stages. Data logic and tests come first; commit, push and show the
  output for the real file before starting the UI.
- Two lists: "Ask the company" (real doubts) and "What we tidied up"
  (duplicates, units, date formats). Don't count everything as a problem.
- A probable unit mistake is charted as a hatched bar at the likely value,
  labelled with the filed value. No growth figure into or out of that year.
- The unit rule says it can't tell, instead of guessing, when the evidence is
  thin (first or last year, beside a gap, no clear majority).
- A possible date typo is mentioned only as a possibility. Nothing is changed.
- Never call a filing late without a citable deadline. Otherwise say "filed
  later in the year than the others".
- No checks that depend on today's date.
- User files are processed only in the browser, and the page says so.
- Host: GitHub Pages, with the Vite base path set. Check the live assets load.
- Look: white, dark navy text (about #1B2838), purple accent (about #A95EBB),
  contrast checked. No logo.
- On phones, filings are cards, not a wide table.
