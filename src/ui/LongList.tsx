import { Children, type ReactNode, useState } from 'react'

interface Props {
  limit: number
  noun: string
  children: ReactNode[]
  className?: string
  ordered?: boolean
}

/** Starts long lists short, so one unusual file doesn't bury the rest of the page. */
export function LongList({ limit, noun, children, className, ordered }: Props) {
  const [open, setOpen] = useState(false)
  const items = Children.toArray(children)
  const List = ordered ? 'ol' : 'ul'
  const long = items.length > limit
  return (
    <>
      <List className={className}>{long && !open ? items.slice(0, limit) : items}</List>
      {long && (
        <button type="button" className="button quiet" onClick={() => setOpen(!open)}>
          {open ? `Show the first ${limit} ${noun}` : `Show all ${items.length.toLocaleString('en-IN')} ${noun}`}
        </button>
      )}
    </>
  )
}
