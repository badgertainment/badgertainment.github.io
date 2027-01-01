/* File names, timing and Unreal references from the pack indexes. */
(() => {
  'use strict'
  const byId = id => document.getElementById(id)
  const query = byId('query'), pack = byId('pack'), scope = byId('scope')
  const form = byId('choices'), list = byId('findings'), status = byId('count')
  const prev = byId('prev'), next = byId('next'), preview = byId('audio-link')
  const examples = [...preview.childNodes]
  const pageSize = 10
  const params = new URLSearchParams(location.search)
  query.value = (params.get('q') || '').slice(0, query.maxLength)
  for (const field of [pack, scope]) {
    const value = params.get(field.name)
    if ([...field.options].some(option => option.value === value)) field.value = value
  }
  let page = 0, libraries, files, matches, cues
  const number = n => n.toLocaleString('en-US')
  const normalize = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[_\-.\/]/g,' ')
  const make = (type, text, cls) => {
    const el = document.createElement(type)
    if (text) el.textContent = text
    if (cls) el.className = cls
    return el
  }
  function item([slug, id, title, variant, duration, loop, wav, unreal]) {
    const li = make('li')
    const heading = make('div', null, 'item')
    const name = [id, variant && variant.toLowerCase() !== 'loop' ? variant : ''].filter(Boolean)
    const length = duration < 1 ? Math.round(duration * 1000) + ' ms' : duration.toFixed(2) + ' s'
    heading.append(make('strong', title), make('span',name.join(' · ')), make('span',(loop ? 'Loop' : 'Play once') + ' · ' + length))
    const place = make('div',null,'location')
    const details = make('details')
    const related = cues[slug]?.[id] || []
    details.append(make('summary', related.length ? 'Sound Wave and ' + related.length + ' Cue' + (related.length > 1 ? 's' : '') : 'Unreal Sound Wave'), make('code',unreal))
    for (const cue of related) details.append(make('code',cue))
    place.append(make('b',libraries[slug][0]), make('code',wav), details)
    li.append(heading,place)
    return li
  }
  function render() {
    const start = page * pageSize, end = Math.min(start + pageSize,matches.length)
    status.textContent = matches.length ? number(start + 1) + '–' + number(end) + ' of ' + number(matches.length) + (matches.length === 1 ? ' file' : ' files') : 'No results. Try another word or clear the filters.'
    prev.disabled = page === 0
    next.disabled = end >= matches.length
    list.replaceChildren(...matches.slice(start,end).map(item))
  }
  function filter() {
    const literal = query.value.trim().toLowerCase().replaceAll('\\','/')
    const tokens = normalize(literal).split(/\s+/).filter(Boolean)
    matches = files.filter(row =>
      (!pack.value || pack.value === row[0]) && (!scope.value || Number(scope.value) === row[5]) &&
      (literal.endsWith('.wav') ? ('/' + row[6].toLowerCase()).endsWith('/' + literal) : tokens.every(word => row[8].includes(word))))
    if (pack.value) {
      const [name,,,summary] = libraries[pack.value]
      const a = make('a','Hear ' + name + ' · 8 s')
      a.href = '#hear-' + pack.value
      preview.replaceChildren(a, document.createTextNode(' · ' + summary))
    } else preview.replaceChildren(...examples)
    page = 0
    render()
  }
  async function init() {
    const res = await fetch('/fab/cozy-audio/catalogue.json?v=2')
    if (!res.ok) throw new Error('Missing index')
    const data = await res.json()
    libraries = data[0]
    files = data[1]
    cues = data[2] || {}
    if (files.length !== 5047 || Object.keys(libraries).length !== 11) throw new Error('Incomplete file index')
    for (const row of files) row.push(normalize([libraries[row[0]][0],row[1],row[2],row[3],row[6],row[7],...(cues[row[0]]?.[row[1]] || [])].join(' ')))
    const players = [...document.querySelectorAll('.audio-list audio')]
    for (const player of players) player.addEventListener('play',()=>{
      for (const other of players) if (other !== player && !other.paused) other.pause()
    })
    query.addEventListener('input',filter)
    pack.addEventListener('change',filter)
    scope.addEventListener('change',filter)
    form.addEventListener('submit',event=>{event.preventDefault(); filter()})
    form.addEventListener('reset',()=>requestAnimationFrame(filter))
    prev.addEventListener('click',()=>{if (page > 0) {page--; render()}})
    next.addEventListener('click',()=>{if ((page+1)*pageSize < matches.length) {page++; render()}})
    filter()
  }
  init().catch(() => {
    status.textContent = 'The file list could not load. Refresh this page or open the CSV index included with your download.'
  })
})()
