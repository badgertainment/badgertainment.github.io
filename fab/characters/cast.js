(() => {
  'use strict'
  const find = id => document.getElementById(id)
  const who = find('who'), action = find('action')
  const state = find('clip-state'), list = find('clip-rows'), more = find('more')
  const form = find('cast-filter')
  function node(tag, text) {
    const el = document.createElement(tag)
    el.textContent = text
    return el
  }
  const pretty = s => s.replaceAll('_',' ').replace(/^.| ./g, s=>s.toUpperCase())
  let data, rows, limit
  function show() {
    const items=[]
    for (const [model, motion, seconds, path, asset] of rows.slice(0,limit)) {
      const card=document.createElement('div')
      const label=node('p',pretty(model)+' · '+pretty(motion))
      label.append(node('span',seconds.toFixed(3).replace(/0+$/,'').replace(/\.$/,'')+' s'))
      const files=document.createElement('div')
      files.append(node('code','GLB/'+path+'  ·  '+motion),node('code',asset))
      card.append(label,files)
      items.push(card)
    }
    list.replaceChildren(...items)
    state.textContent=rows.length ? 'Showing '+items.length+' of '+rows.length+(rows.length===1?' clip':' clips') : 'No clip for this pairing. Try another character or select all movements.'
    more.hidden=rows.length<=limit
    more.textContent='Show '+Math.min(rows.length-limit,8)+' more'
  }
  function filter() {
    limit=8
    rows=data.filter(r=>(!who.value || r[0]===who.value)&&(!action.value || r[1]===action.value))
    show()
  }
  function example(model, motion) {
    who.value=model
    action.value=motion
    filter()
  }
  async function load() {
    const res=await fetch('/fab/characters/clips.json')
    if (!res.ok) throw new Error('Clip index not available')
    data=await res.json()
    if (data.length!==714) throw new Error('Incomplete clip index')
    form.addEventListener('change',filter)
    form.addEventListener('reset',()=>requestAnimationFrame(filter))
    more.addEventListener('click',()=>{limit+=8;show()})
    document.querySelectorAll('button[data-clip]').forEach(button=>{
      button.addEventListener('click',()=>example(...button.dataset.clip.split(',')))
    })
    example('postal_worker','walk')
  }
  load().catch(()=>{
    state.textContent='The clip list could not load. Use animations.csv in the GLB download.'
  })
})()
