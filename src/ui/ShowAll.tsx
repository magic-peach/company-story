interface Props {
  which: 'first' | 'latest'
  open: boolean
  limit: number
  total: number
  noun: string
  onToggle: () => void
}

export function ShowAll({ which, open, limit, total, noun, onToggle }: Props) {
  const all = total.toLocaleString('en-IN')
  return (
    <div className="show-all">
      <p className="aside">{open ? `Showing all ${all} ${noun}.` : `Showing the ${which} ${limit} of ${all} ${noun}.`}</p>
      <button type="button" className="button quiet" onClick={onToggle}>
        {open ? `Show only the ${which} ${limit}` : `Show all ${all} ${noun}`}
      </button>
    </div>
  )
}
