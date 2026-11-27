import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'

const DESTINATIONS = [
  {
    label: 'Requirements',
    to: '/requirements',
    sentence: 'Follow a requirement from its outcome to release.',
  },
  {
    label: 'Agents',
    to: '/agents',
    sentence: 'See where the work moves, and which runs are not linked.',
  },
  {
    label: 'Repos',
    to: '/repos',
    sentence: 'See which repositories have uncommitted changes.',
  },
  {
    label: 'Ship',
    to: '/ship/environments',
    sentence: 'See environments, the pipeline, and flows.',
  },
] as const

export function Guide() {
  const [open, setOpen] = useState(false)

  function close() {
    setOpen(false)
  }

  return (
    <>
      <Button compact onClick={() => setOpen(true)}>
        Guide
      </Button>
      <Dialog open={open} onClose={close} title="Guide">
        <ul>
          {DESTINATIONS.map((item) => (
            <li key={item.to}>
              <Link to={item.to} onClick={close}>
                {item.label}
              </Link>
              <p>{item.sentence}</p>
            </li>
          ))}
        </ul>
      </Dialog>
    </>
  )
}
