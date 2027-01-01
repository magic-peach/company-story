/** Years, amounts and dates that should never be split across two lines. */
const UNBROKEN = /(\d{4}-\d{2}(?!\d|-)|₹[\d,.]*\d(?: lakh| crore)?|\b\d{1,2} [A-Z][a-z]{2} \d{4})/

export function Text({ children }: { children: string }) {
  return children
    .split(UNBROKEN)
    .map((part, i) => (i % 2 === 1 ? <span key={i} className="unbroken">{part}</span> : part))
}
