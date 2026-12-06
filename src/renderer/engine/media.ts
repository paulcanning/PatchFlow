/** Label for a node's load button: what's loaded (or that nothing is), so a black output is never a mystery. */
export function fileLabel(action: string, path: string, note = '') {
  if (!path) return `${action}… (none)`
  const name = path.split(/[\\/]/).pop()
  return (name.length > 28 ? name.slice(0, 26) + '…' : name) + (note ? `  ${note}` : '')
}

export const mediaUrl = (path: string) => 'media://local/' + encodeURIComponent(path)

export const devices = { audio: [] as MediaDeviceInfo[], video: [] as MediaDeviceInfo[], screens: [] as { id: string; name: string }[] }

/**
 * Screens / windows to capture. Listing them counts as screen access on macOS (it triggers the Screen Recording
 * prompt), so it only happens once someone asks for screen capture; `screensListed` says whether it has.
 */
export let screensListed = false
export async function refreshScreens() {
  devices.screens = await window.av.captureSources().catch(() => [])
  screensListed = true
}

export async function refreshDevices() {
  // listing devices needs no permission (and opens nothing), so it can't trigger a prompt or the camera light
  const list = await navigator.mediaDevices.enumerateDevices()
  devices.audio = list.filter((d) => d.kind === 'audioinput' && d.deviceId !== 'default')
  devices.video = list.filter((d) => d.kind === 'videoinput')
}
navigator.mediaDevices?.addEventListener('devicechange', refreshDevices)
