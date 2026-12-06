// Help: the README, shown in the app. It's bundled at build time, so the help always matches this version.
import { marked } from 'marked'
import readme from '../../README.md?raw'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

/** GitHub's heading anchors ("#### Video In" → "video-in"), so the README's contents links work here too. */
export function slug(text: string) {
  return text.trim().toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s/g, '-')
}

let built = false
function build() {
  const body = $('helpBody')
  body.innerHTML = marked.parse(readme, { async: false }) as string // our own README: trusted content
  const seen = new Map<string, number>()
  for (const h of body.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6')) {
    const s = slug(h.textContent ?? ''), n = seen.get(s) ?? 0
    seen.set(s, n + 1)
    h.id = n ? `${s}-${n}` : s // repeats get -1, -2… as on GitHub
  }
  // contents links jump within the help; web links open in the browser (the editor window never navigates)
  body.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest('a')
    if (!a) return
    e.preventDefault()
    const href = a.getAttribute('href') ?? ''
    if (href.startsWith('#')) document.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView({ block: 'start' })
    else if (/^https?:\/\//.test(href)) window.av.openExternal(href)
  })
  built = true
}

export function showHelp() {
  if (!built) build()
  const d = $<HTMLDialogElement>('help')
  if (!d.open) d.showModal()
  $<HTMLInputElement>('helpFind').focus()
}

export function initHelp() {
  const d = $<HTMLDialogElement>('help')
  $('helpClose').onclick = () => d.close()
  d.onclick = (e) => void (e.target === d && d.close()) // click outside the card (void: false would cancel the click)
  // find in the help: every match highlighted, Enter steps to the next (Shift+Enter: previous)
  const find = $<HTMLInputElement>('helpFind')
  let hits: Range[] = [], at = -1
  const mark = () => {
    const H = (window as any).Highlight, reg = (CSS as any).highlights
    if (!H || !reg) return
    reg.set('help-find', new H(...hits))
    reg.set('help-current', new H(...(hits[at] ? [hits[at]] : [])))
  }
  find.oninput = () => {
    const q = find.value.trim().toLowerCase()
    hits = []
    at = -1
    if (q.length > 1) {
      const walk = document.createTreeWalker($('helpBody'), NodeFilter.SHOW_TEXT)
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const t = n.nodeValue!.toLowerCase()
        for (let i = t.indexOf(q); i >= 0; i = t.indexOf(q, i + q.length)) {
          const r = new Range()
          r.setStart(n, i)
          r.setEnd(n, i + q.length)
          hits.push(r)
        }
      }
    }
    find.classList.toggle('nomatch', q.length > 1 && !hits.length)
    $('helpCount').textContent = q.length > 1 ? `${hits.length} found` : ''
    mark()
  }
  find.onkeydown = (e) => {
    if (e.key !== 'Enter' || !hits.length) return
    e.preventDefault()
    at = (at + (e.shiftKey ? -1 : 1) + hits.length) % hits.length
    hits[at].startContainer.parentElement?.scrollIntoView({ block: 'center' })
    $('helpCount').textContent = `${at + 1} of ${hits.length}`
    mark()
  }
}
