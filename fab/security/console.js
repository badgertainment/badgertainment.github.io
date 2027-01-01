(() => {
  const desk = document.querySelector('#keys')
  const buttons = Array.from(desk.querySelectorAll('button'))
  function show(column) {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === column)))
    for (const row of desk.querySelector('table').rows) {
      row.cells[1].hidden = column !== 0
      row.cells[2].hidden = column !== 1
    }
    desk.querySelector('#warning').textContent = column === 0
      ? 'During a Unity shift, R controls gate B. After a win or loss, R restarts.'
      : 'Use T for gate B. R reloads the Unreal level and clears the footage.'
  }
  buttons.forEach((button, i) => {
    button.disabled = false
    button.addEventListener('click', () => show(i))
  })
  show(0)
})()
