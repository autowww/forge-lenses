// Test support only. Never import this module from product code.
import { afterAll, beforeAll } from 'vitest'

// jsdom's HTMLDialogElement has an `open` attribute and nothing else. For the length of
// a test file this gives it the behaviour of a modal dialog that the clear UI relies on:
//
// - showModal sets `open` and moves focus into the dialog;
// - close removes `open` and dispatches the `close` event a browser fires for Escape and
//   for close();
// - while a modal dialog is open, focus() on an element outside it does nothing, as in a
//   browser, where the rest of the page is inert. Without this a test cannot tell whether
//   focus was returned at the right moment (F-C-003).
//
// Call it once at the top level of a test file that opens a dialog.

const FOCUSABLE = 'button, [href], select, input, textarea, [tabindex]'

export function installDialogStandIn(): void {
  const dialogPrototype = HTMLDialogElement.prototype
  const elementPrototype = HTMLElement.prototype
  const originalShowModal = dialogPrototype.showModal
  const originalClose = dialogPrototype.close
  const originalFocus = elementPrototype.focus
  let modals: HTMLDialogElement[] = []

  function topModal(): HTMLDialogElement | null {
    modals = modals.filter((dialog) => dialog.isConnected && dialog.hasAttribute('open'))
    return modals.length > 0 ? modals[modals.length - 1] : null
  }

  beforeAll(() => {
    dialogPrototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
      modals.push(this)
      const first = this.querySelector(FOCUSABLE)
      if (first instanceof HTMLElement) {
        originalFocus.call(first)
      } else if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur()
      }
    }
    dialogPrototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open')
      modals = modals.filter((dialog) => dialog !== this)
      this.dispatchEvent(new Event('close'))
    }
    elementPrototype.focus = function focus(this: HTMLElement, options?: FocusOptions) {
      const modal = topModal()
      if (modal !== null && !modal.contains(this)) return
      originalFocus.call(this, options)
    }
  })

  afterAll(() => {
    modals = []
    elementPrototype.focus = originalFocus
    if (typeof originalShowModal === 'function') dialogPrototype.showModal = originalShowModal
    else Reflect.deleteProperty(dialogPrototype, 'showModal')
    if (typeof originalClose === 'function') dialogPrototype.close = originalClose
    else Reflect.deleteProperty(dialogPrototype, 'close')
  })
}
