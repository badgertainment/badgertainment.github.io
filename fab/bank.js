/* Published names and paths are checked against the sound banks and Unreal references. */
(() => {
  'use strict'
  const box = document.getElementById('bank')
  const el = key => box.querySelector('#' + key)
  const search = el('bank-query'), group = el('bank-group'), format = el('bank-format')
  const output = el('bank-output'), note = el('bank-note')
  const clean = s => s.toLowerCase().replace(/[_.\/\\-]+/g, ' ')
  const label = s => s.replaceAll('_', ' ')
  const make = (tag, text, cls) => {
    const node = document.createElement(tag)
    node.textContent = text
    if (cls) node.className = cls
    return node
  }
  function row(caption, path) {
    const line = make('div', '', 'bank-row')
    const code = make('code', path)
    const copy = make('button', 'Copy')
    copy.type = 'button'
    copy.setAttribute('aria-label', 'Copy ' + caption + ' ' + path.split('/').at(-1))
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(path)
        copy.textContent = 'Copied'
        setTimeout(() => { copy.textContent = 'Copy' }, 1700)
      } catch {
        const range = document.createRange()
        range.selectNodeContents(code)
        window.getSelection().removeAllRanges()
        window.getSelection().addRange(range)
        note.textContent = 'Path selected. Copy it from the selection menu or with your keyboard.'
      }
    })
    line.append(make('b', caption), code, copy)
    return line
  }
  function render(data) {
    const names = Object.keys(data.groups)
    if (names.length !== Number(box.dataset.groups)) throw new Error('Incomplete file list')
    const index = names.map(name => {
      const item = data.groups[name]
      return [name, clean([name, item.folder, ...item.clips.flat(2)].join(' '))]
    })
    function show() {
      const groupName = group.value
      const item = data.groups[groupName]
      output.replaceChildren()
      if (!item) {
        note.textContent = 'No matching groups. Try a shorter name or clear the search.'
        return
      }
      const count = group.options.length
      note.textContent = count + (count === 1 ? ' group' : ' groups') + ' · ' + item.clips.length +
        (item.clips.length === 1 ? ' file' : ' files') + ' · ' + (item.loop ? 'Loop' : 'Play once')
      const kind = format.value
      if (kind === 'unity') output.append(row('Bank key', groupName))
      if (kind === 'unreal') {
        for (const [col, title] of [[4, 'Sound Cue'], [5, 'MetaSound']]) {
          const paths = new Set(item.clips.flatMap(take => take[col]))
          for (const path of paths) output.append(row(title, path))
        }
      }
      for (const [name, ms, channels, wave] of item.clips) {
        const stem = item.folder + '/' + name
        const heading = make('p', label(name))
        heading.append(make('span', (ms < 1000 ? ms + ' ms' : (ms / 1000).toFixed(3) + ' s') + ' · ' + channels))
        output.append(heading)
        if (kind === 'unreal') {
          output.append(row('Sound Wave', wave))
        } else if (kind === 'unity') {
          for (const k of ['Clean', data.other]) output.append(row(k, data.unity + '/' + k + '/' + stem + '.wav'))
        } else {
          output.append(row('Clean WAV', 'Clean/WAV/' + stem + '.wav'),
            row('Clean OGG', 'Clean/OGG/' + stem + '.ogg'), row(data.other + ' WAV', data.other + '/WAV/' + stem + '.wav'))
        }
      }
    }
    function filter(selected) {
      const words = clean(search.value.trim()).split(/\s+/).filter(word => !['wav','ogg','uasset'].includes(word))
      const options = index.filter(([, text]) => words.every(word => text.includes(word)))
      group.replaceChildren(...options.map(([name]) => new Option(label(name), name)))
      if (options.some(([name]) => name === selected)) group.value = selected
      group.disabled = options.length === 0
      show()
    }
    search.addEventListener('input', () => filter(group.value))
    group.addEventListener('change', show)
    format.addEventListener('change', show)
    el('bank-reset').addEventListener('click', () => {
      search.value = ''
      filter(data.start)
      search.focus()
    })
    box.querySelector('fieldset').disabled = false
    filter(data.start)
  }
  fetch(box.dataset.index).then(res => {
    if (!res.ok) throw new Error('Missing sound paths')
    return res.json()
  }).then(render).catch(() => {
    note.textContent = 'Could not load the file list. Open sounds.csv in the audio download or refresh the page.'
  })
  for (const player of document.querySelectorAll('audio')) {
    player.addEventListener('play', () => {
      for (const other of document.querySelectorAll('audio')) if (other !== player) other.pause()
    })
  }
})()
