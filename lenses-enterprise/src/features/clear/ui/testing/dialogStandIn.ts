// Test support only. Never import this module from product code.
import { afterAll, beforeAll } from 'vitest'

// jsdom's HTMLDialogElement has an `open` attribute and nothing else. For the length of
// a test file this gives it the two methods the clear Dialog uses: showModal sets `open`,
// and close removes it and dispatches the `close` event a browser fires for Escape and
// for close(). Call it once at the top level of a test file that opens a dialog.
export function installDialogStandIn(): void {
  const prototype = HTMLDialogElement.prototype
  const originalShowModal = prototype.showModal
  const originalClose = prototype.close

  beforeAll(() => {
    if (typeof prototype.showModal !== 'function') {
      prototype.showModal = function showModal(this: HTMLDialogElement) {
        this.setAttribute('open', '')
      }
    }
    if (typeof prototype.close !== 'function') {
      prototype.close = function close(this: HTMLDialogElement) {
        this.removeAttribute('open')
        this.dispatchEvent(new Event('close'))
      }
    }
  })

  afterAll(() => {
    if (typeof originalShowModal === 'function') prototype.showModal = originalShowModal
    else Reflect.deleteProperty(prototype, 'showModal')
    if (typeof originalClose === 'function') prototype.close = originalClose
    else Reflect.deleteProperty(prototype, 'close')
  })
}
