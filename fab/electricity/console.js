/* The fuse, cable and generator are connected in this breaker example. */
(() => {
  const board = document.querySelector('#board')
  const switches = Array.from(board.querySelectorAll('[data-load]'))
  const bars = Array.from(board.querySelectorAll('#meter i'))
  const reset = board.querySelector('#reset')
  const capacity = 7
  const active = button => button.getAttribute('aria-pressed') === 'true'
  let tripped = false
  function update(resetRequested = false) {
    const load = switches.reduce((sum, button) => sum + (active(button) ? Number(button.dataset.load) : 0), 0)
    const overload = load > capacity
    if (overload) tripped = true
    else if (resetRequested) tripped = false
    board.classList.toggle('tripped', tripped)
    board.querySelector('#load').textContent = load + ' kW'
    board.querySelector('#state').textContent = tripped ? 'Tripped' : 'Online'
    bars.forEach((bar, i) => bar.classList.toggle('on', i < load))
    reset.disabled = !tripped
    let message = 'You have ' + (capacity - load) + ' kW available.'
    if (overload) {
      message = (resetRequested ? 'Still over the limit. ' : 'Power is out. ') + 'Switch off at least ' + (load - capacity) + ' kW, then reset.'
    } else if (tripped) message = 'The load is safe. Press Reset to restore power.'
    else if (resetRequested) message = 'Power restored. The selected circuits are online.'
    else if (load === capacity) message = 'At capacity. Switch on the pump to trip the breaker.'
    board.querySelector('#tip').textContent = message
  }
  for (const button of switches) {
    button.disabled = false
    button.addEventListener('click', () => {
      button.setAttribute('aria-pressed', String(!active(button)))
      button.querySelector('b').textContent = active(button) ? 'On' : 'Off'
      update()
    })
  }
  reset.addEventListener('click', () => update(true))
  update()
})()
