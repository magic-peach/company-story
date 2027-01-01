import { Children, type ReactNode, useEffect, useState } from 'react'
import { ShowAll } from './ShowAll.tsx'

interface Props {
  limit: number
  noun: string
  children: ReactNode[]
  className?: string
  ordered?: boolean
  /** Items have ids like "question-12". A link to a hidden one opens the list. */
  idPrefix?: string
}

/** Starts long lists short, and says how many items are left out. */
export function LongList({ limit, noun, children, className, ordered, idPrefix }: Props) {
  const [open, setOpen] = useState(false)
  const items = Children.toArray(children)
  const List = ordered ? 'ol' : 'ul'
  const long = items.length > limit

  useEffect(() => {
    if (!idPrefix || !long) return
    const openForLink = () => {
      const number = Number(location.hash.replace(`#${idPrefix}`, ''))
      if (!(number > limit)) return
      setOpen(true)
      requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView())
    }
    addEventListener('hashchange', openForLink)
    return () => removeEventListener('hashchange', openForLink)
  }, [idPrefix, limit, long])

  return (
    <>
      <List className={className}>{long && !open ? items.slice(0, limit) : items}</List>
      {long && <ShowAll which="first" open={open} limit={limit} total={items.length} noun={noun} onToggle={() => setOpen(!open)} />}
    </>
  )
}
