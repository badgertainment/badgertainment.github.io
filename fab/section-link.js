/* Keep a shared link below a search list in view when its index arrives. */
(() => {
  const target = document.getElementById(location.hash.slice(1))
  const list = document.querySelector('#findings, #clip-rows')
  if (!target || !list || !(list.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING)) return

  const controller = new AbortController()
  const observer = new MutationObserver(async () => {
    observer.disconnect()
    await document.fonts.ready
    if (!controller.signal.aborted && location.hash === '#' + target.id) {
      target.scrollIntoView({behavior: 'instant', block: 'start'})
    }
    controller.abort()
  })
  // Respect someone who starts using the page before the index finishes loading.
  for (const event of ['wheel', 'pointerdown', 'keydown', 'touchstart']) {
    window.addEventListener(event, () => {
      observer.disconnect()
      controller.abort()
    }, {signal: controller.signal, passive: true})
  }
  observer.observe(list, {childList: true})
})()
