import * as THREE from 'three'
import { clock, globals } from '../engine/gl'
import { devices, fileLabel, mediaUrl } from '../engine/media'
import { AVNode, register } from '../engine/node'
import { addTransport } from '../engine/transport'
import { playhead } from '../engine/lyrics'
import { AutoLevel, BeatDetector, bandPower, bands, beatThreshold, brightness, chroma, dbToPower, rms, smooth, spectralFlux } from '../engine/signal'

let actx: AudioContext
const audioCtx = () => (actx ??= new AudioContext())
export const sampleRate = () => audioCtx().sampleRate
/** Every Audio In's sound mixed into one stream (recordings get the audio the visuals react to). */
let recDest: MediaStreamAudioDestinationNode
export function recordingAudio() {
  if (!recDest) {
    const a = audioCtx()
    recDest = a.createMediaStreamDestination()
    // constant silence keeps samples flowing: with nothing playing the recorder would otherwise wait for audio forever
    const hush = a.createConstantSource()
    hush.offset.value = 0
    hush.connect(recDest)
    hush.start()
  }
  audioCtx().resume()
  return recDest
}

const SYSTEM = 'system audio' // everything the computer plays (Spotify, a browser, DJ software...), no loopback driver needed
// a media element can be wired into Web Audio only once, ever: keep its source node for the next Audio In that wants it
const elementSources = new WeakMap<HTMLMediaElement, MediaElementAudioSourceNode>()
/** The Video In nodes an Audio In can listen to, as `video: <file> #<node id>`. */
const videoNodes = (graph: any) => (graph?.nodes ?? []).filter((n: any) => n.constructor.type === 'sources/Video In')
const videoLabel = (n: any) => `video: ${fileLabel('', n.properties.path).replace(/…? \(none\)$/, 'Video In')} #${n.id}`

class AudioIn extends AVNode {
  static def = { type: 'audio/Audio In', raw: true, params: { gain: [1, 0, 4] as const, 'beat sens': [0.5, 0, 1] as const, smooth: [0.05, 0, 1] as const } } as any
  analyser: AnalyserNode
  beatAnalyser: AnalyserNode // unsmoothed: smoothing blunts the kick's attack
  beatFreq = new Uint8Array(512)
  splitter: ChannelSplitterNode
  lr: AnalyserNode[] = []
  lrWave = new Uint8Array(1024)
  lrFloat = [new Float32Array(1024), new Float32Array(1024)] // full-precision left / right, for Oscilloscope XY
  signals = { level: 0, bass: 0, mid: 0, high: 0, brightness: 0, onset: 0 }
  auto = { level: new AutoLevel(), bass: new AutoLevel(), mid: new AutoLevel(), high: new AutoLevel(), brightness: new AutoLevel(), onset: new AutoLevel() }
  prevFreq = new Uint8Array(512) // last frame's spectrum, for onset (spectral flux)
  pitchAnalyser: AnalyserNode // long FFT (5.9 Hz bins at 48 kHz): semitones apart even in the bass
  pitchDb = new Float32Array(4096)
  chromaAvg = new Float32Array(12)
  chromaNow = new Float32Array(12)
  pitch = 0
  srcNode: AudioNode | null = null
  el: HTMLAudioElement | null = null
  vid: HTMLVideoElement | null = null // a Video In's video, when that's the source
  stream: MediaStream | null = null
  freq = new Uint8Array(512)
  wave = new Uint8Array(1024)
  beat = new BeatDetector()
  spec = new THREE.DataTexture(new Uint8Array(2048), 512, 4, THREE.RedFormat) // rows: spectrum, wave, left, right
  setTransportFile: (path: string) => void

  constructor() {
    super()
    this.properties.path = ''
    this.spec.magFilter = this.spec.minFilter = THREE.LinearFilter
    ;(this.spec.image.data as Uint8Array).fill(128, 512) // silent waveforms sit mid-screen
    const values = () => ['none', 'file', SYSTEM, ...videoNodes(this.graph).map(videoLabel), ...devices.audio.map((d) => d.label)]
    this.w.source = this.addWidget('combo', 'source', 'none', (v: string) => {
      this.w.monitor.value = v === 'file' || v.startsWith('video: ') // hear files and videos; not inputs (feedback)
      this.connectSource()
    }, { values })
    this.w.load = this.addWidget('button', 'load file', null, () => void (async () => {
      const p = await window.av.pickFile('audio')
      if (p) this.loadFile(p)
    })())
    this.w.monitor = this.addWidget('toggle', 'monitor', false, () => this.applyMonitor())
    this.w.auto = this.addWidget('toggle', 'auto', true, () => {})
    this.setTransportFile = addTransport(this, () => this.el)
    this.w.loop = this.addWidget('toggle', 'loop', true, (v: boolean) => this.el && (this.el.loop = v))
    for (const o of ['level', 'bass', 'mid', 'high', 'beat', 'brightness', 'onset', 'pitch']) this.addOutput(o, 'number')
    this.addOutput('spectrum', 'texture')
    const order = ['source', 'load file', 'scrub', 'transport', 'loop', 'monitor', 'auto', 'gain', 'beat sens', 'smooth']
    ;(this as any).widgets.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name))
    this.size = this.computeSize()
  }
  static legacyOrder = ['gain', 'sens', 'smooth', 'source', 'load file', 'monitor', 'play / pause', 'restart', 'loop']

  onConfigure(info) {
    super.onConfigure(info)
    this.connectSource(false) // a scene that's just been opened stays quiet until ▶ is pressed
  }

  loadFile(path: string) {
    this.properties.path = path
    this.w.source.value = 'file'
    this.w.monitor.value = true
    this.connectSource()
  }

  /** play: start a file at once (a file picked or dropped); false leaves it paused at the start, ready on the transport. */
  async connectSource(play = true) {
    this.teardown()
    const a = audioCtx()
    await a.resume()
    if (!this.analyser) {
      this.analyser = a.createAnalyser()
      this.analyser.fftSize = 1024
      this.analyser.smoothingTimeConstant = 0.5 // spectrum look only; output smoothing is the `smooth` slider
      // left / right waveforms (Oscilloscope XY)
      this.splitter = a.createChannelSplitter(2)
      this.lr = [a.createAnalyser(), a.createAnalyser()]
      this.lr.forEach((an, i) => ((an.fftSize = 1024), this.splitter.connect(an, i)))
      this.beatAnalyser = a.createAnalyser()
      this.beatAnalyser.fftSize = 1024
      this.beatAnalyser.smoothingTimeConstant = 0
      this.beatAnalyser.maxDecibels = 0 // default -30 dB clips loud bass: kick and bassline both read 255, so no jump and no beats
      this.pitchAnalyser = a.createAnalyser()
      this.pitchAnalyser.fftSize = 8192
      this.pitchAnalyser.smoothingTimeConstant = 0
    }
    const src = this.w.source.value
    this.boxcolor = null
    this.w.load.label = fileLabel('load file', this.properties.path)
    try {
      if (src === 'file' && this.properties.path) {
        const el = (this.el = new Audio())
        el.crossOrigin = 'anonymous'
        el.loop = this.w.loop.value
        el.src = mediaUrl(this.properties.path)
        el.addEventListener('playing', () => this.el === el && this.boxcolor === '#f33' && ((this.boxcolor = null), (this.w.load.label = fileLabel('load file', this.properties.path)))) // plays after all: drop the warning
        this.setTransportFile(this.properties.path)
        this.srcNode = a.createMediaElementSource(el)
        if (play) await el.play()
      } else if (src === SYSTEM) {
        // the main process answers with the screen plus loopback audio; only the audio is kept
        this.stream = await navigator.mediaDevices.getDisplayMedia({ audio: true, video: true })
        this.stream.getVideoTracks().forEach((t) => (t.stop(), this.stream!.removeTrack(t)))
        if (!this.stream.getAudioTracks().length || (await window.av.capturePermission()) !== 'granted') {
          this.w.load.label = '⚠ allow Screen Recording (it covers system audio): System Settings › Privacy & Security'
          throw new Error('no system audio')
        }
        this.srcNode = a.createMediaStreamSource(this.stream)
      } else if (src.startsWith('video: ')) {
        const node = videoNodes(this.graph).find((n: any) => n.id === Number(/#(\d+)$/.exec(src)?.[1]))
        if (!node) throw new Error(`Video In not found: ${src}`)
        const vid: HTMLVideoElement = (this.vid = node.video)
        vid.muted = false // its sound now goes through here (monitor decides if you hear it), not straight out
        this.srcNode = elementSources.get(vid) ?? elementSources.set(vid, a.createMediaElementSource(vid)).get(vid)!
      } else if (src !== 'none' && src !== 'file') {
        const dev = devices.audio.find((d) => d.label === src)
        if (!dev) throw new Error(`device not found: ${src}`)
        if (!(await window.av.mediaAccess('microphone'))) {
          this.w.load.label = '⚠ allow the microphone: System Settings › Privacy & Security › Microphone'
          throw new Error('microphone access denied')
        }
        this.stream = await navigator.mediaDevices.getUserMedia({
          audio: { deviceId: { exact: dev.deviceId }, echoCancellation: false, noiseSuppression: false, autoGainControl: false }
        })
        this.srcNode = a.createMediaStreamSource(this.stream)
      }
    } catch (e) {
      const abort = (e as Error)?.name === 'AbortError' // interrupted by a newer load or a pause: not a failure
      if (!abort) console.error('Audio In:', e), (this.boxcolor = '#f33') // red dot on the node: source failed
      if (src === 'file' && !abort) this.w.load.label = `⚠ can't play ${fileLabel('', this.properties.path)}`
    }
    this.srcNode?.connect(this.analyser)
    this.srcNode?.connect(this.beatAnalyser)
    this.srcNode?.connect(this.pitchAnalyser)
    this.srcNode?.connect(this.splitter)
    this.srcNode?.connect(recordingAudio())
    this.applyMonitor()
  }

  applyMonitor() {
    if (!this.srcNode) return
    try {
      this.srcNode.disconnect(audioCtx().destination)
    } catch {}
    if (this.w.monitor.value && this.w.source.value !== SYSTEM) this.srcNode.connect(audioCtx().destination) // system audio back out of the speakers would feed back
  }

  teardown() {
    if (playhead.el && playhead.el === (this.el ?? this.vid)) playhead.el = null
    this.setTransportFile('')
    this.el?.pause()
    this.el?.removeAttribute('src')
    this.stream?.getTracks().forEach((t) => t.stop())
    this.srcNode?.disconnect()
    this.el = this.vid = this.stream = this.srcNode = null
  }

  onRemoved() {
    this.teardown()
    this.spec.dispose() // its GPU copy, or every deleted Audio In (or scene switch) leaves one behind
  }

  onExecute() {
    if (this.el ?? this.vid) playhead.el = this.el ?? this.vid // timed lyrics (Text) follow the song
    if (!this.analyser) return this.setOutputData(this.outputs.findIndex((o) => o.name === 'spectrum'), this.spec) // silent until a source is chosen
    this.analyser.getByteFrequencyData(this.freq)
    this.analyser.getByteTimeDomainData(this.wave)
    const b = bands(this.freq, audioCtx().sampleRate)
    const raw: Record<string, number> = { level: Math.min(1, rms(this.wave) * 2), ...b }
    // beats: linear power of the kick range (~45-150 Hz) jumping above its running average
    this.beatAnalyser.getByteFrequencyData(this.beatFreq)
    const kick = bandPower(this.beatFreq, audioCtx().sampleRate, 45, 150, this.beatAnalyser.minDecibels, this.beatAnalyser.maxDecibels)
    const beat = this.beat.update(kick, clock.t, beatThreshold(this.param('beat sens')))
    // timbre and onsets from the unsmoothed spectrum
    const bf = this.beatFreq, ba = this.beatAnalyser, hzPerBin = audioCtx().sampleRate / 2 / bf.length
    const power = Float32Array.from(bf, (b) => dbToPower(ba.minDecibels + (b / 255) * (ba.maxDecibels - ba.minDecibels)))
    raw.brightness = brightness(power, hzPerBin)
    raw.onset = spectralFlux(bf, this.prevFreq)
    this.prevFreq.set(bf)
    // pitch: the strongest pitch class over the last ~0.3 s, held while it's quiet (no note to read)
    this.pitchAnalyser.getFloatFrequencyData(this.pitchDb)
    chroma(this.pitchDb, audioCtx().sampleRate, this.chromaNow)
    const k = 1 - Math.exp(-clock.dt / 0.3)
    for (let i = 0; i < 12; i++) this.chromaAvg[i] += (this.chromaNow[i] - this.chromaAvg[i]) * k
    if (raw.level > 0.02) this.pitch = this.chromaAvg.indexOf(Math.max(...this.chromaAvg)) / 12
    const gain = this.param('gain'), auto = this.w.auto.value, fall = this.param('smooth')
    for (const k in raw) {
      const x = Math.min(1, (auto ? this.auto[k].update(raw[k], clock.dt) : raw[k]) * gain)
      this.signals[k] = smooth(this.signals[k], x, 0, fall, clock.dt)
    }
    const { level } = this.signals
    const d = this.spec.image.data as Uint8Array
    d.set(this.freq)
    for (let i = 0; i < 512; i++) d[512 + i] = this.wave[i * 2]
    this.lr.forEach((an, c) => {
      an.getFloatTimeDomainData(this.lrFloat[c])
      an.getByteTimeDomainData(this.lrWave)
      for (let i = 0; i < 512; i++) d[1024 + c * 512 + i] = this.lrWave[i * 2]
    })
    this.spec.needsUpdate = true
    this.spec.userData.lr = this.lrFloat // Oscilloscope XY reads these (the image's 8-bit copy is too coarse for scope art)
    // shared uniforms (last Audio In wins): the spectrum an unwired Waves node falls back to
    globals.uLevel.value = level
    globals.uBass.value = this.signals.bass
    globals.uMid.value = this.signals.mid
    globals.uHigh.value = this.signals.high
    globals.uBeat.value = beat
    globals.uSpectrum.value = this.spec
    ;[level, this.signals.bass, this.signals.mid, this.signals.high, beat, this.signals.brightness, this.signals.onset, this.pitch, this.spec].forEach((v, i) => this.setOutputData(i, v))
  }
}
register(AudioIn)

/** Scale / offset / clamp / smooth a signal: the "strength" control between a source and a param. */
class MapNode extends AVNode {
  static def = {
    type: 'signal/Map',
    raw: true,
    params: { in: [0, 0, 1], gain: [1, 0, 10], offset: [0, -1, 1], min: [0, -2, 2], max: [1, -2, 10], attack: [0, 0, 1], release: [0.2, 0, 2] }
  } as any
  y = 0
  constructor() {
    super()
    this.addOutput('out', 'number')
  }
  onExecute() {
    const x = Math.min(this.param('max'), Math.max(this.param('min'), this.param('in') * this.param('gain') + this.param('offset')))
    this.y = smooth(this.y, x, this.param('attack'), this.param('release'), clock.dt)
    this.setOutputData(0, this.y)
  }
}
register(MapNode)

const OPS = { add: (a, b) => a + b, subtract: (a, b) => a - b, multiply: (a, b) => a * b, max: Math.max, min: Math.min }
class MathNode extends AVNode {
  static def = { type: 'signal/Math', raw: true, params: { a: [0, -10, 10], b: [0, -10, 10] }, combos: { op: Object.keys(OPS) } } as any
  constructor() {
    super()
    this.addOutput('out', 'number')
  }
  onExecute() {
    this.setOutputData(0, OPS[this.w.op.value](this.param('a'), this.param('b')))
  }
}
register(MathNode)
