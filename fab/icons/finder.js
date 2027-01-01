/* Name index only. All search and comparison runs in the visitor's browser. */
(() => {
  'use strict'
  const el = id => document.getElementById(id)
  const query = el('query'), pack = el('pack'), scope = el('scope')
  const form = el('choices'), list = el('findings'), status = el('count')
  const previous = el('prev'), next = el('next')
  const pageSize = 20
  const collator = new Intl.Collator('en', {numeric: true, sensitivity: 'base'})
  const display = n => n.toLocaleString('en-US')
  const normalize = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[_\-.]/g,' ')
  const make = (tag, value, css) => {
    const part = document.createElement(tag)
    if (value) part.textContent = value
    if (css) part.className = css
    return part
  }
  const initial = new URLSearchParams(location.search)
  query.value = (initial.get('q') || '').slice(0, 110)
  for (const field of [pack, scope]) {
    const parameter = initial.get(field.name)
    if ([...field.options].some(option => option.value === parameter)) field.value = parameter
  }
  const byArt = new Map(), byName = new Map(), byFilename = new Set()
  let all = [], hits = [], packs, page = 0
  function item(row) {
    const [id, title, category, file, nameGroup, imageGroup] = row
    const info = packs[id]
    const path = info.folder + '/512px/' + file
    const li = make('li')
    const heading = make('div', null, 'item')
    heading.append(make('strong',title),make('span',category))
    const location = make('div',null,'location')
    location.append(make('b',info.name))
    const filename = make('code', path)
    location.append(filename)
    const engineCategory = info.sections?.[category]
    if (engineCategory) {
      const ue = make('details')
      const resource = '/Game/' + info.folder + '/Icons/' + engineCategory + '/T_' + file.slice(0,-4)
      ue.append(make('summary','Unreal texture path'),make('code',resource))
      location.append(ue)
    }
    function badge(group, label, groupIndex, labelType) {
      const others = group.filter(r => r !== row)
      if (!others.length) return
      const details = make('details')
      const summary = make('summary',label + ' · ' + others.length + ' more')
      const choices = make('ul')
      for (const other of others) {
        if (labelType === 'name' && imageGroup && other[groupIndex] === imageGroup) continue
        const alternate = make('li')
        alternate.append(make('span',packs[other[0]].name+' · '+other[1]),make('code',other[3]))
        choices.append(alternate)
      }
      if (!choices.childElementCount) return
      summary.textContent = label + ' · ' + choices.childElementCount + ' more'
      details.append(summary,choices)
      location.append(details)
    }
    if (imageGroup) badge(byArt.get(imageGroup), 'Same PNG', 5, 'art')
    if (nameGroup) badge(byName.get(nameGroup), 'Same name, different PNG', 5, 'name')
    const copy = make('button','Copy path','copy')
    copy.type='button'
    copy.setAttribute('aria-label','Copy path for '+title+' in '+info.name)
    copy.addEventListener('click',async () => {
      try {
        await navigator.clipboard.writeText(path)
        copy.textContent='Copied'
        el('copy-note').textContent='Copied '+path
      } catch {
        const range=document.createRange()
        range.selectNodeContents(filename)
        const selection=getSelection()
        selection.removeAllRanges()
        selection.addRange(range)
        copy.textContent='Select & copy'
        el('copy-note').textContent='The path is selected. Copy it with your keyboard or the context menu.'
      }
    })
    li.append(heading,location,copy)
    return li
  }
  function paint() {
    const from=page*pageSize, to=Math.min(from+pageSize,hits.length)
    status.textContent=hits.length ? display(from+1)+'–'+display(to)+' of '+display(hits.length)+(hits.length===1?' entry':' entries') : 'No matches. Try a shorter search or clear the filters.'
    previous.disabled=page===0
    next.disabled=to>=hits.length
    el('copy-note').textContent=''
    list.replaceChildren(...hits.slice(from,to).map(item))
  }
  function filter() {
    const literal = query.value.trim().toLowerCase().replaceAll('\\','/')
    const tokens = normalize(literal).split(/\s+/).filter(Boolean)
    const filename = literal.split('/').pop()
    const exact = byFilename.has(filename)
    function matches(row) {
      if (!exact) return tokens.every(t => row[6].includes(t))
      if (row[3].toLowerCase() !== filename) return false
      const path = packs[row[0]].folder.toLowerCase() + '/512px/' + filename
      return path.endsWith(literal) || literal.endsWith('/' + path)
    }
    hits=all.filter(row => (!pack.value || row[0]===pack.value) &&
      (scope.value!=='filename'||row[4]) && (scope.value!=='art'||row[5]) && matches(row))
    page=0
    paint()
  }
  async function init() {
    const res=await fetch('/fab/icons/names.json?v=2')
    if (!res.ok) throw new Error('Index unavailable')
    const data=await res.json()
    packs=data[0]
    all=data[1]
    if (all.length!==14544 || Object.keys(packs).length!==13) throw new Error('Incomplete index')
    for (const row of all) {
      byFilename.add(row[3].toLowerCase())
      const lib = packs[row[0]]
      const region = lib.sections?.[row[2]] || ''
      const resource = '/Game/' + lib.folder + '/Icons/' + region + '/T_' + row[3].slice(0,-4)
      row.push(normalize([row[1],row[2],row[3],resource].join(' ')))
      for (const [map, id] of [[byArt,row[5]],[byName,row[4]]]) {
        if (id) {
          if (!map.has(id)) map.set(id,[])
          map.get(id).push(row)
        }
      }
    }
    all.sort((a,b)=>collator.compare(a[1],b[1]) || collator.compare(a[3],b[3]))
    form.addEventListener('submit', event=>{ event.preventDefault(); filter() })
    form.addEventListener('reset', () => requestAnimationFrame(filter))
    query.addEventListener('input',filter)
    pack.addEventListener('change',filter)
    scope.addEventListener('change',filter)
    previous.addEventListener('click',()=>{if(page>0){page--;paint()}})
    next.addEventListener('click',()=>{if((page+1)*pageSize<hits.length){page++;paint()}})
    filter()
  }
  init().catch(() => {
    status.textContent='The index could not load. Refresh this page, or open items.csv in your downloaded pack.'
  })
})()
