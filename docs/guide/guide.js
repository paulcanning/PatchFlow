// The web guide's search (the index is search.js, made by scripts/build-guide.mjs) and the contents menu on phones.
;(() => {
  // phones: the contents start folded, so the page comes first
  const menu = document.querySelector('.menu')
  if (menu && matchMedia('(max-width: 900px)').matches) menu.open = false

  const q = document.getElementById('q'), list = document.getElementById('results')
  const index = window.GUIDE_INDEX || []
  let hits = [], at = -1
  const words = (s) => s.toLowerCase().split(/\s+/).filter(Boolean)
  const render = () => {
    list.replaceChildren()
    if (!q.value.trim()) return void (list.hidden = true)
    list.hidden = false
    if (!hits.length) {
      const li = document.createElement('li')
      li.className = 'none'
      li.textContent = 'Nothing found'
      return void list.append(li)
    }
    hits.forEach((h, i) => {
      const li = document.createElement('li'), a = document.createElement('a'), b = document.createElement('b'), s = document.createElement('small')
      a.href = h.u
      a.id = 'hit' + i
      a.setAttribute('aria-selected', i === at)
      b.textContent = h.t
      s.textContent = `${h.p}${h.x ? ' · ' + h.x.slice(0, 110) + (h.x.length > 110 ? '…' : '') : ''}`
      a.append(b, s)
      li.append(a)
      list.append(li)
    })
  }
  q.addEventListener('input', () => {
    const w = words(q.value)
    // every word must appear; a match in the heading ranks above one in the text
    hits = w.length
      ? index
          .map((e) => {
            const t = e.t.toLowerCase(), x = e.x.toLowerCase()
            if (!w.every((k) => t.includes(k) || x.includes(k))) return null
            return { e, score: w.filter((k) => t.includes(k)).length * 10 + (t.startsWith(w[0]) ? 5 : 0) }
          })
          .filter(Boolean)
          .sort((a, b) => b.score - a.score)
          .slice(0, 30)
          .map((r) => r.e)
      : []
    at = -1
    render()
  })
  q.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!hits.length) return
      e.preventDefault()
      at = (at + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length
      render()
      document.getElementById('hit' + at)?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter' && hits.length) {
      location.href = hits[Math.max(0, at)].u
    } else if (e.key === 'Escape') {
      q.value = ''
      hits = []
      render()
    }
  })
  // "/" jumps to the search box, as on many docs sites
  addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== q && !/input|textarea/i.test(document.activeElement?.tagName ?? '')) {
      e.preventDefault()
      q.focus()
    }
  })
})()
