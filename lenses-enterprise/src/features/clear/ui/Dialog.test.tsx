import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { Dialog } from './Dialog'

// jsdom's HTMLDialogElement has an `open` attribute and nothing else.
// Stand-ins live in this test file only: showModal sets `open`, close removes it
// and dispatches the same `close` event the browser fires for Escape and close().
const dialogPrototype = HTMLDialogElement.prototype
const originalShowModal = dialogPrototype.showModal
const originalClose = dialogPrototype.close

beforeAll(() => {
  if (typeof dialogPrototype.showModal !== 'function') {
    dialogPrototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
  }
  if (typeof dialogPrototype.close !== 'function') {
    dialogPrototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
      this.dispatchEvent(new Event('close'))
    }
  }
})

afterAll(() => {
  if (typeof originalShowModal === 'function') dialogPrototype.showModal = originalShowModal
  else Reflect.deleteProperty(dialogPrototype, 'showModal')
  if (typeof originalClose === 'function') dialogPrototype.close = originalClose
  else Reflect.deleteProperty(dialogPrototype, 'close')
})

function OpenHarness({
  initialOpen = true,
  removeOpener = false,
}: {
  initialOpen?: boolean
  removeOpener?: boolean
}) {
  const [open, setOpen] = useState(initialOpen)
  const [openerPresent, setOpenerPresent] = useState(true)
  return (
    <>
      {openerPresent ? (
        <button type="button" onClick={() => setOpen(true)}>
          Open dialog
        </button>
      ) : null}
      {removeOpener ? (
        <button type="button" onClick={() => setOpenerPresent(false)}>
          Remove opener
        </button>
      ) : null}
      <Dialog open={open} onClose={() => setOpen(false)} title="Publish" description="This ships the release.">
        <p>Review the notes.</p>
      </Dialog>
    </>
  )
}

describe('Dialog', () => {
  it('a closed dialog renders no content', () => {
    render(
      <Dialog open={false} onClose={() => {}} title="Publish" description="This ships the release." footer={<button type="button">Confirm</button>}>
        Review the notes.
      </Dialog>,
    )
    expect(screen.queryByRole('heading', { name: 'Publish' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull()
    expect(screen.queryByText('Review the notes.')).toBeNull()
  })

  it('opening calls showModal and shows title, description, body and footer', () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal')
    render(
      <Dialog
        open
        onClose={() => {}}
        title="Publish"
        description="This ships the release."
        footer={<button type="button">Confirm</button>}
      >
        Review the notes.
      </Dialog>,
    )
    expect(showModal).toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'Publish' })).toBeTruthy()
    expect(screen.getByText('This ships the release.')).toBeTruthy()
    expect(screen.getByText('Review the notes.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeTruthy()
    expect(document.querySelector('dialog')).toHaveClass('lc-dialog')
    showModal.mockRestore()
  })

  it('the dialog is labelled by its title and described by its description', () => {
    render(
      <Dialog open onClose={() => {}} title="Publish" description="This ships the release.">
        Review the notes.
      </Dialog>,
    )
    const dialog = document.querySelector('dialog')
    const title = screen.getByRole('heading', { level: 2, name: 'Publish' })
    const description = screen.getByText('This ships the release.')
    expect(dialog).not.toBeNull()
    expect(dialog).toHaveAttribute('aria-labelledby', title.id)
    expect(title.id.length).toBeGreaterThan(0)
    expect(dialog).toHaveAttribute('aria-describedby', description.id)
    expect(description.id.length).toBeGreaterThan(0)
  })

  it('the close button closes and calls onClose once', () => {
    const onClose = vi.fn()
    function Harness() {
      const [open, setOpen] = useState(true)
      return (
        <Dialog
          open={open}
          onClose={() => {
            onClose()
            setOpen(false)
          }}
          title="Publish"
        >
          Review the notes.
        </Dialog>
      )
    }
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('heading', { name: 'Publish' })).toBeNull()
    expect(document.querySelector('dialog')?.hasAttribute('open')).toBe(false)
  })

  it('a native close event calls onClose', () => {
    const onClose = vi.fn()
    render(
      <Dialog open onClose={onClose} title="Publish">
        Review the notes.
      </Dialog>,
    )
    const dialog = document.querySelector('dialog')
    expect(dialog).toBeInstanceOf(HTMLDialogElement)
    dialog?.dispatchEvent(new Event('close'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('focus returns to the opener', () => {
    render(<OpenHarness initialOpen={false} />)
    const opener = screen.getByRole('button', { name: 'Open dialog' })
    opener.focus()
    fireEvent.click(opener)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(document.activeElement).toBe(opener)
  })

  it('focus is not forced when the opener is gone', () => {
    render(<OpenHarness initialOpen={false} removeOpener />)
    const opener = screen.getByRole('button', { name: 'Open dialog' })
    opener.focus()
    fireEvent.click(opener)
    fireEvent.click(screen.getByRole('button', { name: 'Remove opener' }))
    expect(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    }).not.toThrow()
  })

  it('focus goes where the dialog is told to return it, not to the opener', () => {
    function Harness() {
      const [open, setOpen] = useState(false)
      const [target, setTarget] = useState<HTMLElement | null>(null)
      return (
        <>
          <button type="button" ref={setTarget}>
            Started here
          </button>
          <button type="button" onClick={() => setOpen(true)}>
            Open dialog
          </button>
          <Dialog open={open} onClose={() => setOpen(false)} title="Publish" returnFocusTo={target}>
            Review the notes.
          </Dialog>
        </>
      )
    }
    render(<Harness />)
    const opener = screen.getByRole('button', { name: 'Open dialog' })
    opener.focus()
    fireEvent.click(opener)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Started here' }))
  })

  it('a return target that has left the document falls back to nothing, without an error', () => {
    const gone = document.createElement('button')
    render(
      <Dialog open onClose={() => {}} title="Publish" returnFocusTo={gone}>
        Review the notes.
      </Dialog>,
    )
    expect(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    }).not.toThrow()
    expect(document.activeElement).not.toBe(gone)
  })

  it('a backdrop click closes and a content click does not', () => {
    const onClose = vi.fn()
    function Harness() {
      const [open, setOpen] = useState(true)
      return (
        <Dialog
          open={open}
          onClose={() => {
            onClose()
            setOpen(false)
          }}
          title="Publish"
        >
          <p>Review the notes.</p>
        </Dialog>
      )
    }
    render(<Harness />)
    fireEvent.click(screen.getByText('Review the notes.'))
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'Publish' })).toBeTruthy()
    const dialog = document.querySelector('dialog')
    expect(dialog).not.toBeNull()
    fireEvent.click(dialog as HTMLElement)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('heading', { name: 'Publish' })).toBeNull()
  })

  it('turning open off closes an open dialog', () => {
    const { rerender } = render(
      <Dialog open onClose={() => {}} title="Publish">
        Review the notes.
      </Dialog>,
    )
    expect(document.querySelector('dialog')?.hasAttribute('open')).toBe(true)
    rerender(
      <Dialog open={false} onClose={() => {}} title="Publish">
        Review the notes.
      </Dialog>,
    )
    expect(document.querySelector('dialog')?.hasAttribute('open')).toBe(false)
    expect(screen.queryByRole('heading', { name: 'Publish' })).toBeNull()
  })

  it('the dialog stays inside its parent', () => {
    render(
      <div data-testid="dialog-parent">
        <Dialog open onClose={() => {}} title="Publish">
          Review the notes.
        </Dialog>
      </div>,
    )
    const dialog = document.querySelector('dialog')
    const parent = screen.getByTestId('dialog-parent')
    expect(dialog).not.toBeNull()
    expect(parent.contains(dialog)).toBe(true)
    expect(dialog?.parentElement).not.toBe(document.body)
  })
})
