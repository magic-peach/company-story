import { useState } from 'react'
import { Text } from './Text.tsx'

const LIMIT = 280

/** Text from a file can be any length. Very long text starts shortened, with a way to read it all. */
export function LongText({ children, limit = LIMIT }: { children: string; limit?: number }) {
  const [open, setOpen] = useState(false)
  if (children.length <= limit + 40) return <Text>{children}</Text>
  return (
    <>
      <Text>{open ? children : `${children.slice(0, limit)}…`}</Text>{' '}
      <button type="button" className="link" onClick={() => setOpen(!open)}>
        {open ? 'Show less' : 'Show full text'}
      </button>
    </>
  )
}
