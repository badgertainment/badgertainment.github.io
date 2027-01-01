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
  let page = 0, libraries, files, matches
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
    details.append(make('summary','Unreal Sound Wave'), make('code',unreal))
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
    const tokens = normalize(query.value).split(/\s+/).filter(Boolean)
    matches = files.filter(row =>
      (!pack.value || pack.value === row[0]) && (!scope.value || Number(scope.value) === row[5]) &&
      tokens.every(word => row[8].includes(word)))
    if (pack.value) {
      const [name,,url,summary] = libraries[pack.value]
      const a = make('a','Preview ' + name + ' on Vimeo ↗')
      a.href = url
      preview.replaceChildren(a, document.createTextNode(' · ' + summary))
    } else preview.replaceChildren(...examples)
    page = 0
    render()
  }
  async function init() {
    const res = await fetch('/fab/cozy-audio/catalogue.json')
    if (!res.ok) throw new Error('Missing index')
    const data = await res.json()
    libraries = data[0]
    files = data[1]
    if (files.length !== 5047 || Object.keys(libraries).length !== 11) throw new Error('Incomplete file index')
    for (const row of files) row.push(normalize([libraries[row[0]][0],row[1],row[2],row[3],row[6],row[7]].join(' ')))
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
