// Scene bundle dialog: lists the media files the scene uses (sizes, missing ones), then saves scene + media into
// one folder (and a .zip). The copying and zipping happen in the main process (src/main/bundle.ts).
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

export const formatSize = (b: number) =>
  b < 1024 ? `${b} B` : b < 1024 ** 2 ? `${Math.round(b / 1024)} KB` : b < 1024 ** 3 ? `${(b / 1024 ** 2).toFixed(1)} MB` : `${(b / 1024 ** 3).toFixed(2)} GB`

const dlg = () => $<HTMLDialogElement>('bundleDlg')

export function initBundle() {
  const d = dlg()
  d.querySelector<HTMLButtonElement>('.w-x')!.onclick = () => d.close()
  $('b-cancel').onclick = () => d.close()
}

/** json: the scene as it would be saved; name: the bundle's suggested name. */
export async function showBundle(json: string, name: string) {
  const d = dlg(), body = d.querySelector('tbody')!, total = d.querySelector<HTMLElement>('.b-total')!, status = d.querySelector<HTMLElement>('.b-status')!
  const save = $<HTMLButtonElement>('b-save'), zip = $<HTMLInputElement>('b-zip')
  body.replaceChildren()
  total.textContent = 'Looking for media files…'
  status.textContent = ''
  status.classList.remove('b-err')
  save.disabled = true
  save.textContent = 'Save Bundle…'
  if (!d.open) d.showModal()

  const assets = await window.av.bundleScan(json)
  for (const a of assets) {
    const tr = document.createElement('tr'), parts = a.path.replace(/[\\/]+$/, '').split(/[\\/]/), file = parts.pop()
    if (a.missing) tr.className = 'b-missing'
    const what = a.missing ? 'missing: not included' : a.folder ? `${formatSize(a.size)} · ${a.files.length} images` : a.files.length > 1 ? `${formatSize(a.size)} · ${a.files.length} files` : formatSize(a.size)
    tr.innerHTML = '<td><div class="b-file"></div><div class="b-dir"></div></td><td></td><td class="b-size"></td>'
    tr.querySelector('.b-file')!.textContent = file + (a.folder ? '/' : '')
    tr.querySelector('.b-dir')!.textContent = parts.join('/').replace(/^\/Users\/[^/]+/, '~')
    tr.children[1].textContent = [...new Set(a.nodes)].join(', ')
    tr.children[2].textContent = what
    body.append(tr)
  }
  const found = assets.filter((a) => !a.missing), missing = assets.length - found.length
  const bytes = found.reduce((s, a) => s + a.size, 0), files = found.reduce((s, a) => s + a.files.length, 0)
  total.textContent = !assets.length
    ? 'This scene uses no media files: the bundle will hold just the scene.'
    : `${found.length} asset${found.length === 1 ? '' : 's'} (${files} file${files === 1 ? '' : 's'}), ${formatSize(bytes)}` + (missing ? `. ${missing} missing, left out.` : '')
  if (!assets.length) body.innerHTML = '<tr><td colspan="3">No media files.</td></tr>'
  save.disabled = false

  save.onclick = async () => {
    save.disabled = true
    status.classList.remove('b-err')
    status.textContent = `Copying ${formatSize(bytes)}…`
    const r = await window.av.bundleSave(json, name, zip.checked)
    save.disabled = false
    if (!r) return (status.textContent = '') // cancelled
    if ('error' in r) return status.classList.add('b-err'), (status.textContent = `Couldn't save the bundle: ${r.error}`)
    status.textContent = `Saved ${r.dir}` + (r.zip ? ` and ${r.zip.split(/[\\/]/).pop()} (${formatSize(r.zipSize)})` : '')
    save.textContent = 'Show in Finder'
    save.onclick = () => window.av.reveal(r.zip ?? r.scene)
  }
}
