(() => {
  'use strict'
  const id = key => document.getElementById(key)
  const query = id('q'), pack = id('pack'), map = id('map'), form = id('filter')
  const prev = id('prev'), next = id('next'), status = id('count'), list = id('findings')
  const context = id('map-location'), limit = 10
  const format = n => n.toLocaleString('en-US')
  const pretty = key => key.replace(/^L_/,'').replaceAll('_',' ')
  const normalize = v => v.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[_\-/.]/g,' ')
  function node(tag,text,cls) {
    const item = document.createElement(tag)
    if (text) item.textContent = text
    if (cls) item.className = cls
    return item
  }
  let meta, models, hits, page = 0
  function scenes() {
    const first = node('option','All models')
    first.value = ''
    map.replaceChildren(first)
    for (const [slug,[title,,,names]] of Object.entries(meta)) {
      if (pack.value && pack.value !== slug) continue
      const group = node('optgroup')
      group.label = title
      for (const name of names) {
        const option = node('option',pretty(name))
        option.value = slug + '/' + name
        group.append(option)
      }
      map.append(group)
    }
  }
  function detail(label,paths) {
    const panel = node('details')
    panel.append(node('summary',label))
    for (const path of paths) panel.append(node('code',path))
    return panel
  }
  function card([slug,category,label,file,variant,w,d,h,srcTris,ueTris,used]) {
    const [title,root,,names] = meta[slug]
    const li = node('li')
    const item = node('div',null,'item')
    item.append(node('strong',label))
    if (variant) item.append(node('span',pretty(variant).replace(/\blv(\d+)/g,'level $1'),'variant'))
    item.append(node('span',[w,d,h].join(' × ')+' m · W × D × H'))
    item.append(node('span',format(ueTris) + ' triangles · UE LOD 0'))
    if (srcTris !== ueTris) item.append(node('span',format(srcTris)+' triangles · source'))
    const files = node('div',null,'location')
    files.append(node('b',title),node('code',file))
    files.append(detail('GLB, FBX and Unreal paths',[
      root+'/GLB/'+category+'/'+file+'.glb',
      root+'/FBX/'+category+'/'+file+'.fbx',
      '/Game/'+root+'/Meshes/'+category+'/SM_'+file
    ]))
    if (used.length) {
      const group = node('details')
      group.append(node('summary',used.length+' example '+(used.length===1?'scene':'scenes')))
      const links = node('div',null,'examples')
      for (const ix of used) {
        const a = node('a',pretty(names[ix]))
        a.href='?pack='+encodeURIComponent(slug)+'&map='+encodeURIComponent(names[ix])+'#find'
        links.append(a)
      }
      group.append(links)
      files.append(group)
    } else files.append(node('span','See this variant in L_Overview.'))
    li.append(item,files)
    return li
  }
  function show() {
    const start=page*limit, end=Math.min(start+limit,hits.length)
    status.textContent=hits.length ? format(start+1)+'–'+format(end)+' of '+format(hits.length)+(hits.length===1?' model':' models') : 'No results. Try a shorter name or choose All models.'
    prev.disabled = page === 0
    next.disabled = end >= hits.length
    list.replaceChildren(...hits.slice(start,end).map(card))
  }
  function filter() {
    const [selected,name] = map.value.split('/')
    const index = selected ? meta[selected][3].indexOf(name) : -1
    const literal=query.value.trim().replaceAll('\\','/').split('/').pop()
    const cleaned=literal.replace(/\.(glb|fbx|uasset)$/i,'').replace(/^SM_/i,'')
    const exact=/\.(glb|fbx|uasset)$/i.test(literal) ? cleaned.toLowerCase() : ''
    const words = normalize(cleaned).split(/\s+/).filter(Boolean)
    const slug = pack.value || selected
    hits = models.filter(row => (!slug || row[0] === slug) &&
      (index < 0 || row[10].includes(index)) && (exact ? row[3].toLowerCase()===exact : words.every(w=>row[11].includes(w))))
    context.replaceChildren()
    if (slug) {
      const [title,folder,opening] = meta[slug]
      const label = selected ? 'Selected map' : 'Starting map'
      context.append(node('strong',title+' · '+label),node('code','/Game/'+folder+'/Maps/'+(name||opening)))
    }
    page=0
    show()
  }
  async function start() {
    const response = await fetch('/fab/isometric/models.json')
    if (!response.ok) throw new Error('Missing index')
    const data = await response.json()
    meta=data[0]; models=data[1]
    if (models.length !== 11281 || Object.keys(meta).length !== 5) throw new Error('Incomplete index')
    for (const row of models) {
      const [slug,category,label,file,variant] = row
      const text=[label,category,category.replace(/([a-z])([A-Z])/g,'$1 $2'),file,variant,meta[slug][0],meta[slug][1]].join(' ')
      row.push(normalize(text))
    }
    const params = new URLSearchParams(location.search)
    const group = params.get('pack'), scene = params.get('map')
    if (Object.hasOwn(meta,group)) pack.value=group
    query.value=(params.get('q')||'').slice(0,query.maxLength)
    scenes()
    if (pack.value && meta[pack.value][3].includes(scene)) map.value = pack.value + '/' + scene
    pack.addEventListener('change',()=>{scenes();filter()})
    map.addEventListener('change',filter)
    query.addEventListener('input',filter)
    form.addEventListener('reset',()=>requestAnimationFrame(()=>{scenes();filter()}))
    form.addEventListener('submit',event=>{event.preventDefault(); filter()})
    next.addEventListener('click',()=>{if((page+1)*limit<hits.length){page++;show()}})
    prev.addEventListener('click',()=>{if(page>0){page--;show()}})
    filter()
  }
  start().catch(()=>{
    status.textContent='The model list could not load. Refresh this page or open models.csv in your download.'
  })
})()
