import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from 'react'

type DialogProps = {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children?: ReactNode
  footer?: ReactNode
  size?: 'default' | 'wide'
  /**
   * Where focus goes when the dialog closes. Without it, focus returns to the element that
   * was focused when the dialog opened. Give it when that element will be gone by then, as
   * when one dialog hands over to another.
   */
  returnFocusTo?: HTMLElement | null
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'default',
  returnFocusTo = null,
}: DialogProps) {
  const titleId = useId()
  const descriptionId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const openerRef = useRef<Element | null>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const handleClose = () => {
      onClose()
      const target = returnFocusTo ?? openerRef.current
      if (target instanceof HTMLElement && document.contains(target)) {
        target.focus()
      }
    }

    dialog.addEventListener('close', handleClose)
    if (open) {
      if (!dialog.open) {
        openerRef.current = document.activeElement
        dialog.showModal()
      }
    } else if (dialog.open) {
      dialog.close()
    }

    return () => {
      dialog.removeEventListener('close', handleClose)
    }
  }, [open, onClose, returnFocusTo])

  function handleClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) event.currentTarget.close()
  }

  function handleDismiss() {
    dialogRef.current?.close()
  }

  const classes = ['lc-dialog']
  if (size === 'wide') classes.push('lc-dialog--wide')

  return (
    <dialog
      ref={dialogRef}
      className={classes.join(' ')}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClick={handleClick}
    >
      {open ? (
        <>
          <div className="lc-dialog__head">
            <h2 id={titleId} className="lc-dialog__title">
              {title}
            </h2>
            <button type="button" className="lc-icon-button" aria-label="Close" onClick={handleDismiss}>
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          <div className="lc-dialog__body">
            {description ? <p id={descriptionId}>{description}</p> : null}
            {children}
          </div>
          {footer != null ? <div className="lc-dialog__footer">{footer}</div> : null}
        </>
      ) : null}
    </dialog>
  )
}
