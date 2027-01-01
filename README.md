# Company story

A company's story, told through its filings.

One page turns a company's filings (`filings.json`) into a story a business owner can read in a minute: what happened
each year, how revenue and profit changed, what to ask the company, and what we tidied up. The sample company and its
figures are made up.

Live at https://magic-peach.github.io/company-story/

## Run it

```
npm install
npm run dev      # the page, on your computer
npm test         # the tests
npm run build    # type-check and build into dist/
npm run story    # print the story for filings.json, or: npm run story -- other.json
```

## How it works

```
text → parse → validate → clean → detect → summarise → page
```

Everything before the page is pure functions in `src/data`. The page only displays what they return. It's a static
site: no server, no AI calls, and a visitor's own file never leaves their browser.

- **Filed values are never changed.** Converted or suggested values sit beside the original, and "All filings" shows
  each value and unit exactly as filed.
- **Real doubts and tidying are separate.** Duplicates, mixed units and date formats don't count as questions for the
  company.
- **A likely unit mistake is a suggestion.** We make one only if the year sits between trusted neighbours, most years
  agree with them, and exactly one other unit fits. Otherwise the page says it can't tell.
- **Doubtful and missing years get no growth figures**, and neither does the year after them.

## Limits

- **Unit mistakes are found from revenue only.** If profit alone is in the wrong unit, the page won't catch it.
- Unit mistakes are looked for only when revenue jumps or drops at least 20 times between two sets of accounts.
- A filing is never called late, because deadlines change from year to year. The page only says when a filing came later
  in the year than the others.
- "Missing" means missing from the file. The page can't tell whether something was never filed.
- An annual return isn't counted as missing if the file ends before about 29 November after that year, when it would
  usually be due.
- Loans are compared only when the lender and amount match, and even then they may be different loans.
- Long lists and charts start shortened and say how many items are left out.
- A date like 04/05/2019 is read day first, and raised as a question.
- A file can have up to 1,000,000 characters and 2,000 filings.
