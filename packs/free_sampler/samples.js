(() => {
  const samples = document.querySelector('#sounds')
  const video = document.querySelector('#preview video')
  const status = samples.querySelector('[role="status"]')
  let playing
  function stop() {
    if (!playing) return
    playing.audio.pause()
    playing.link.setAttribute('aria-pressed', 'false')
    playing = null
  }
  video.addEventListener('play', stop)
  for (const link of samples.querySelectorAll('.samples a')) {
    const audio = new Audio()
    if (!audio.canPlayType('audio/mpeg')) continue
    audio.preload = 'none'
    audio.src = link.href
    link.setAttribute('role', 'button')
    link.setAttribute('aria-pressed', 'false')
    link.addEventListener('keydown', e => {
      if (e.key === ' ') {
        e.preventDefault()
        if (!e.repeat) link.click()
      }
    })
    link.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      const same = playing?.link === link
      stop()
      if (same) return
      status.textContent = ''
      video.pause()
      const take = {link, audio}
      playing = take
      audio.currentTime = 0
      link.setAttribute('aria-pressed', 'true')
      audio.play().catch(() => {
        if (playing !== take) return
        stop()
        status.textContent = 'Could not play this sound. Try the video above or the free download.'
      })
    })
    audio.addEventListener('ended', () => {
      if (playing?.audio === audio && audio.ended) stop()
    })
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { stop(); video.pause() }
  })
})()
