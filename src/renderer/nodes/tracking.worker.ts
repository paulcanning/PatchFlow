// Body Tracking's model, off the render thread (nodes/tracking.ts). Takes a bottom-up RGBA frame (a GL read-back),
// answers with the tracked points and the body mask as bottom-up premultiplied RGBA, ready for a texture.
import { PoseLandmarker } from '@mediapipe/tasks-vision'
// the "module" build: a module worker can't importScripts the classic one
import loaderUrl from '@mediapipe/tasks-vision/vision_wasm_module_internal.js?url'
import wasmUrl from '@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url'
import modelUrl from '../assets/pose_landmarker_lite.task?url'

// the built app runs from file://, which fetch() can't read: go through the media:// protocol (src/main/index.ts)
const fetchable = (u: string) => {
  const a = new URL(u, location.href)
  return a.protocol === 'file:' ? 'media://local/' + encodeURIComponent(decodeURIComponent(a.pathname).replace(/^\/(\w:)/, '$1')) : a.href
}

// CPU: the GPU delegate (WebGL in MediaPipe's own context) returned all-zero masks, and here off-thread speed is fine
const pose = PoseLandmarker.createFromOptions(
  { wasmLoaderPath: new URL(loaderUrl, location.href).href, wasmBinaryPath: fetchable(wasmUrl) },
  { baseOptions: { modelAssetPath: fetchable(modelUrl), delegate: 'CPU' }, runningMode: 'VIDEO', numPoses: 1, outputSegmentationMasks: true }
)
const POINTS = [15, 16, 0] // MediaPipe pose landmarks: the person's left wrist, right wrist, nose
let lastTs = 0

self.onmessage = async (e: MessageEvent<{ px: Uint8Array; w: number; h: number }>) => {
  const { px, w, h } = e.data
  try {
    const p = await pose
    const img = new ImageData(w, h)
    for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4) // GL rows are bottom-up
    const ts = (lastTs = Math.max(performance.now(), lastTs + 1)) // the model needs strictly increasing timestamps
    p.detectForVideo(img, ts, (r) => {
      const lm = r.landmarks[0]
      const m = r.segmentationMasks?.[0]?.getAsFloat32Array()
      const mask = new Uint8Array(w * h * 4)
      if (m?.length === w * h) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) mask.fill(m[y * w + x] * 255, ((h - 1 - y) * w + x) * 4, ((h - 1 - y) * w + x) * 4 + 4)
      self.postMessage({ points: lm ? POINTS.map((i) => [lm[i].x, 1 - lm[i].y]) : null, mask, w, h }, { transfer: [mask.buffer] })
    })
  } catch (err) {
    self.postMessage({ error: String((err as Error)?.message ?? err) })
  }
}
