import { editorApi } from './editor/Editor'
import { blit, clock, globals, renderer, res } from './engine/gl'
import { createNode, registry, type Graph } from './engine/graph'
import { handleMidi, midi } from './engine/midi'
import { load, serialize } from './scenes'
import { recallSnapshot, storeSnapshot } from './snapshots'
import { createHistory } from './history'
import { EXAMPLES, buildExample } from './examples'
import { BUILT_IN, insertPrefab } from './prefabs'

const frame = () => new Promise((r) => setTimeout(r, 50))

/** `npm run selftest`: build every node type, run frames, check the editor, round-trip scenes, report to the main process. */
export async function selftest(graph: Graph, step: () => void) {
  const errors: string[] = []
  const origError = console.error
  console.error = (...a) => (errors.push(a.map(String).join(' ')), origError(...a))
  renderer.debug.onShaderError = (gl, program, vs, fs) =>
    errors.push(`shader: ${gl.getProgramInfoLog(program)} ${gl.getShaderInfoLog(vs)} ${gl.getShaderInfoLog(fs)}`)

  try {
    const types = [...registry.keys()]
    const source: any = graph.add(createNode('sources/Shape'))
    const nodes = types.map((t) => {
      const n: any = graph.add(createNode(t))
      n.inputs.forEach((inp, i) => inp.type === 'texture' && source.connect(0, n, i))
      return n
    })
    // lazy: the app's own stepping, where only what reaches an Output (or the preview) runs
    const lazy = () => graph.step((n, e) => console.error(`${n.title}:`, e), [null])
    const run = (frames: number, s = step) => {
      for (let i = 0; i < frames; i++) {
        clock.t += 1 / 60
        globals.uTime.value = clock.t
        s()
      }
    }
    run(30)
    // every 3D Object shape and layout, every particle shape builds and renders
    const obj = nodes.find((n) => n.type === '3d/3D Object')
    for (const shape of obj.def.combos.shape) (obj.w.shape.value = shape), run(1)
    obj.w.copies.value = 50
    for (const st of obj.def.combos.stereo) (obj.w.stereo.value = st), run(2)
    obj.w.stereo.value = 'off'
    for (const layout of obj.def.combos.layout) (obj.w.layout.value = layout), run(1)
    const parts = nodes.find((n) => n.type === '3d/Particles')
    for (const shape of parts.def.combos.shape) (parts.w.shape.value = shape), run(1)
    const xf = nodes.find((n) => n.type === 'mix/Crossfade')
    xf.w.fade.value = 0.5
    for (const style of xf.def.combos.style) for (const dir of xf.def.combos.direction) (xf.w.style.value = style), (xf.w.direction.value = dir), run(1) // every transition compiles
    // ISF: a two-pass file (a persistent buffer that fills up over frames, then shown tinted by a colour input)
    const isf: any = nodes.find((n) => n.type === 'sources/ISF shader')
    isf.properties.code = `/*{ "INPUTS": [ { "NAME": "tint", "TYPE": "color", "DEFAULT": [1, 0.5, 0.25, 1] }, { "NAME": "gain", "TYPE": "float", "DEFAULT": 0.5 } ],
      "PASSES": [ { "TARGET": "acc", "PERSISTENT": true, "WIDTH": "$WIDTH / 4", "HEIGHT": "$HEIGHT / 4" }, {} ] }*/
    void main() {
      if (PASSINDEX == 0) gl_FragColor = IMG_NORM_PIXEL(acc, isf_FragNormCoord) + vec4(gain * 0.1);
      else gl_FragColor = IMG_THIS_NORM_PIXEL(acc) * tint;
    }`
    isf.build()
    run(25) // +0.05 a frame: full after 20
    {
      const p = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
      p.canvas.width = 8
      p.canvas.height = 8
      blit(isf.getOutputData(0), p)
      const [r, g, b] = p.getImageData(4, 4, 1, 1).data
      if (isf.boxcolor || !(r > 200 && g > 100 && g < 160 && b > 50 && b < 90)) errors.push(`ISF shader: expected the buffer to fill to ~(255, 128, 64), got (${r}, ${g}, ${b}) ${isf.status.label}`)
    }
    const curve = nodes.find((n) => n.type === 'sources/Curve')
    curve.w.trace.value = 2
    for (const shape of curve.def.combos.shape) (curve.w.shape.value = shape), run(1) // svg with no file: draws nothing, no error
    for (const n of nodes) n.outputs.forEach((o, i) => o.type === 'texture' && !n.getOutputData(i) && errors.push(`${n.type}: no texture output`))
    const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    probe.canvas.width = 64
    probe.canvas.height = 36
    blit(source.getOutputData(0), probe)
    if (!probe.getImageData(0, 0, 64, 36).data.some((v, i) => i % 4 !== 3 && v > 0)) errors.push('Shape rendered black: GL output is not reaching the screen')
    if (graph.nodes.some((n) => n.boxcolor === '#f33')) errors.push('a node threw during execution (see above)')

    // Video In: changing source must keep its texture's frame-update loop alive (dispose() used to kill it: black video)
    const vid: any = nodes.find((n) => n.type === 'sources/Video In')
    await vid.connectSource()
    if (!vid.texture._requestVideoFrameCallbackId) errors.push('Video In: texture stopped updating after a source change')

    // MIDI: a learned slider follows its CC; MIDI In learns a pad; LFO moves; BPM Clock counts
    const glowNode: any = nodes.find((n) => n.type === 'effects/Glow')
    glowNode.w.intensity.midi = { ch: 1, cc: 21 }
    handleMidi([0xb0, 21, 127])
    if (glowNode.w.intensity.value !== glowNode.w.intensity.options.max) errors.push('MIDI: mapped slider did not follow its CC')
    const mi: any = nodes.find((n) => n.type === 'control/MIDI In')
    mi.w.learn.callback()
    handleMidi([0x99, 36, 100]) // a drum pad on channel 10
    run(1)
    if (mi.properties.map?.num !== 36 || mi.properties.map?.ch !== 10 || mi.getOutputData(1) !== 1) errors.push('MIDI In: learn / gate failed')
    if (midi.learning) errors.push('MIDI: still learning after a message')
    const lfoNode: any = nodes.find((n) => n.type === 'control/LFO'), clk: any = nodes.find((n) => n.type === 'control/BPM Clock')
    const l0 = lfoNode.getOutputData(0), b0 = clk.getOutputData(1)
    run(20)
    if (lfoNode.getOutputData(0) === l0 || !(clk.getOutputData(1) > b0)) errors.push('LFO / BPM Clock not moving')
    // Sequencer: one step per trigger; Text: one line at a time steps on `next`; Audio In: the timbre / pitch outputs
    const sq: any = nodes.find((n) => n.type === 'control/Sequencer')
    sq.w.advance.value = 'trigger'
    sq.w.steps.value = 4
    run(1)
    ;(sq.w.trigger.value = 1), run(1), (sq.w.trigger.value = 0), run(1) // in step with the triggers first: where clock mode left it depends on how long the test has run
    const seqSteps = [sq.cur]
    for (let i = 0; i < 5; i++) (sq.w.trigger.value = 1), run(1), (sq.w.trigger.value = 0), run(1), seqSteps.push(sq.cur)
    if (seqSteps.some((s, i) => i && s !== (seqSteps[i - 1] + 1) % 4)) errors.push(`Sequencer: trigger steps ${seqSteps.join(',')}`)
    const txt: any = nodes.find((n) => n.type === 'sources/Text')
    txt.w.text.value = 'a\\nb'
    txt.w.show.value = 'one line at a time'
    run(1)
    const k1 = txt.key
    ;(txt.w.next.value = 1), run(1), (txt.w.next.value = 0), run(1)
    if (!k1.startsWith('a') || !txt.key.startsWith('b')) errors.push('Text: one line at a time did not step')
    const auIn: any = nodes.find((n) => n.type === 'audio/Audio In')
    if (!['brightness', 'onset', 'pitch', 'spectrum'].every((o) => auIn.outputs.some((x) => x.name === o))) errors.push('Audio In: missing outputs')
    const auSrc: string[] = auIn.w.source.options.values()
    if (!auSrc.includes('system audio') || !auSrc.some((v) => /^video: .* #\d+$/.test(v))) errors.push(`Audio In: system audio / Video In sound missing from source: ${auSrc}`)

    // undo / redo: a value change and a deleted node come back, and the surviving node is the same live object
    const hist = createHistory(graph, () => {})
    const glowU: any = nodes.find((n) => n.type === 'effects/Glow'), victim: any = nodes.find((n) => n.type === 'effects/Twirl')
    glowU.w.threshold.value = 0.77
    hist.checkpoint()
    graph.remove(victim)
    hist.checkpoint()
    hist.undo()
    hist.undo()
    if (glowU.w.threshold.value === 0.77 || !graph.nodes.some((n) => n.type === 'effects/Twirl') || graph.getNodeById(glowU.id) !== glowU) errors.push('undo did not restore')
    hist.redo()
    if (glowU.w.threshold.value !== 0.77) errors.push('redo did not reapply')
    nodes.splice(nodes.indexOf(victim), 1, graph.nodes.find((n) => n.type === 'effects/Twirl'))
    run(2)

    // snapshots: store, change, recall (cut) restores sliders and dropdowns
    storeSnapshot(graph, 0)
    const shapeIn: any = source
    const was = [shapeIn.w.size.value, shapeIn.w.shape.value]
    shapeIn.w.size.value = 1.9
    shapeIn.w.shape.value = 'grid'
    recallSnapshot(graph, 0, 0)
    if (shapeIn.w.size.value !== was[0] || shapeIn.w.shape.value !== was[1]) errors.push('snapshot recall did not restore values')

    // the editor shows every node and wire, with real controls
    await frame(), await frame()
    const q = (sel: string) => document.querySelectorAll(sel).length
    if (q('.react-flow__node-av') !== graph.nodes.length) errors.push(`editor shows ${q('.react-flow__node-av')} of ${graph.nodes.length} nodes`)
    if (q('.react-flow__edge') !== graph.links.size) errors.push(`editor shows ${q('.react-flow__edge')} of ${graph.links.size} wires`)
    if (!q('.w-slider input[type=range]') || !q('.w-combo select') || !q('.w-custom')) errors.push('editor: sliders / dropdowns / canvas widgets missing')

    // Arrange (ELK) runs in this page (and its CSP) and moves things
    const before = JSON.stringify(graph.nodes.map((n) => n.pos))
    await editorApi.arrange()
    if (JSON.stringify(graph.nodes.map((n) => n.pos)) === before) errors.push('arrange did not move anything')

    // a node saved before widgets were stored by name (position-based values) still lands in the right widgets
    const old: any = graph.add(createNode('audio/Audio In'))
    const val = (name: string) => old.widgets.find((w) => w.name === name).value
    old.configure({ ...old.serialize(), wv: undefined, widgets_values: [2.5, 1.2, 0.3, 'none', null, true, null, null, false] })
    if (val('gain') !== 2.5 || val('monitor') !== true || val('loop') !== false || val('source') !== 'none')
      errors.push('legacy Audio In scene restored values into the wrong widgets')
    old.configure({ ...old.serialize(), wv: undefined, widgets_values: [2.5, 1.2, 0.3, 'none', null, true] }) // before the transport existed
    if (val('gain') !== 2.5 || val('monitor') !== true || val('loop') !== true || val('smooth') !== 0.3) errors.push('legacy (pre-transport) Audio In scene restored wrong values')
    graph.remove(old)

    // Body Tracking: its worker, runtime and model load in the built app (file:// → media://) and answer. Checked late so
    // the loading overlaps the tests above; a busy machine (another PatchFlow running) can take 10 s or more.
    const bt: any = graph.nodes.find((n) => n.type === 'sources/Body Tracking')
    for (let i = 0; i < 400 && bt.maskTex.image.width < 2 && !bt.boxcolor; i++) run(1), await frame()
    if (bt.maskTex.image.width < 2) errors.push('Body Tracking: the model never answered (see above)')

    // save → load keeps nodes, wires and values
    const free = (n: any) => n.widgets.find((w) => w.type === 'slider' && !n.def?.params?.[w.name]?.[3]) // not a whole-number slider
    nodes.forEach((n) => free(n) && (free(n).value = 0.123))
    const count = graph.nodes.length, links = graph.links.size
    const marked: any = nodes.find((n) => n.type === 'effects/Glow')
    marked.w.intensity.remote = true // phone-remote marks are saved with the scene
    load(graph, serialize(graph))
    if (!(graph.getNodeById(marked.id) as any)?.w.intensity.remote) errors.push('round-trip: phone-remote mark lost')
    run(5)
    if (graph.nodes.length !== count) errors.push(`round-trip: ${count} nodes became ${graph.nodes.length}`)
    if (graph.links.size !== links) errors.push('round-trip: wire count changed')
    if (graph.nodes.filter((n) => free(n)?.value === 0.123).length !== nodes.filter((n) => free(n)).length) errors.push('round-trip: widget values lost')

    // a scene saved by the litegraph editor (version 1) opens with its wires
    load(graph, JSON.stringify({
      version: 1,
      res: { w: 1920, h: 1080 },
      graph: {
        nodes: [
          { id: 1, type: 'sources/Shape', pos: { 0: 0, 1: 0 }, outputs: [{ name: 'out', type: 'texture', links: [5] }], wv: { size: 0.7 } },
          { id: 2, type: 'effects/Glow', pos: { 0: 300, 1: 0 }, inputs: [{ name: 'src', type: 'texture', link: 5 }], outputs: [{ name: 'out', type: 'texture' }] }
        ],
        links: [[5, 1, 0, 2, 0, 'texture']],
        groups: [{ title: 'FX', bounding: [250, -50, 400, 300] }]
      }
    }))
    run(2)
    const glow: any = graph.getNodeById(2)
    if (graph.links.size !== 1 || !glow?.getInputDataByName('src')) errors.push('litegraph scene: wire lost')
    if ((graph.getNodeById(1) as any)?.w.size.value !== 0.7) errors.push('litegraph scene: values lost')
    if (graph.groups.length !== 1 || glow?.group !== graph.groups[0]?.id) errors.push('litegraph scene: group lost')

    // Set list: cue a saved scene, Go: it fades in through a Crossfade, then only the live rig and the new look remain.
    // The Audio In and Output are the same objects throughout (nothing reloaded: the music and the screens carry on).
    try {
      graph.clear()
      const bAudio: any = graph.add(createNode('audio/Audio In')), bNoise: any = graph.add(createNode('sources/Noise field')), bOut: any = graph.add(createNode('output/Output'))
      bAudio.connect(0, bNoise, bNoise.inputs.findIndex((i) => i.type === 'number'))
      bNoise.connect(0, bOut, 0)
      const file = `${new URLSearchParams(location.search).get('tmp')}/patchflow-selftest-setlist.patchflow`
      await window.av.saveScene(serialize(graph), file)
      graph.clear()
      const audio: any = graph.add(createNode('audio/Audio In')), shape: any = graph.add(createNode('sources/Shape')), out: any = graph.add(createNode('output/Output'))
      audio.connect(1, shape, 0)
      shape.connect(0, out, 0)
      run(3, lazy)
      const sl = await import('./setlist')
      await sl.cue(file)
      const noise = graph.nodes.find((n) => n.type === 'sources/Noise field')
      if (graph.nodes.length !== 4 || !noise) errors.push(`set list: cue should add just the Noise, got ${graph.nodes.map((n) => n.type)}`)
      if (out.getInputData(0) !== shape.getOutputData(0) && (run(1, lazy), out.getInputData(0) !== shape.getOutputData(0))) errors.push('set list: cueing changed what the Output shows')
      if (![...graph.links.values()].some((l) => l.from === audio.id && l.to === noise?.id)) errors.push('set list: the cued look does not hear the live Audio In')
      sl.go()
      const fade: any = graph.nodes.find((n) => n.type === 'mix/Crossfade')
      if (!fade) errors.push('set list: no fade')
      let mid = false
      for (const t0 = performance.now(); performance.now() - t0 < 4000 && graph.nodes.includes(fade); ) {
        sl.tickSetlist(), run(1, lazy)
        mid ||= fade.w.fade.value > 0.1 && fade.w.fade.value < 0.9
        await new Promise((r) => setTimeout(r, 30))
      }
      if (!mid) errors.push('set list: never saw the fade half way')
      if (graph.nodes.length !== 3 || !graph.nodes.includes(audio) || !graph.nodes.includes(out) || !graph.nodes.includes(noise)) errors.push(`set list: after Go expected Audio In, Output, Noise (same nodes), got ${graph.nodes.map((n) => n.type)}`)
      run(1, lazy)
      if (out.getInputData(0) !== noise?.getOutputData(0)) errors.push('set list: the Output does not show the new look')
    } catch (e) {
      errors.push(`set list: ${(e as Error)?.stack ?? e}`)
    }

    // every built-in example builds (names, settings, wires all valid) and runs cleanly
    for (const ex of EXAMPLES) {
      try {
        buildExample(graph, ex)
        run(5, lazy)
        if (graph.nodes.some((n) => n.boxcolor)) errors.push(`example "${ex.title}": a node is in error`)
        if (!graph.nodes.some((n) => n.type === 'output/Output' && n.getInputData(0))) errors.push(`example "${ex.title}": nothing reaches the Output`)
      } catch (e) {
        errors.push(String(e?.message ?? e))
      }
    }

    // every built-in prefab inserts into a scene (keeping what's there) and draws something
    for (const p of BUILT_IN) {
      try {
        graph.clear()
        const kept = graph.add(createNode('sources/Gradient'))
        const { nodes } = insertPrefab(graph, p.json, p.name, [0, 0])
        if (!graph.nodes.includes(kept) || nodes.length !== JSON.parse(p.json).graph.nodes.length) errors.push(`prefab "${p.name}": nodes lost`)
        const o: any = graph.add(createNode('output/Output')), last = nodes.find((n) => n.outputs[0]?.type === 'texture' && ![...graph.links.values()].some((l) => l.from === n.id))
        last?.connect(0, o, 0)
        run(5, lazy)
        if (graph.nodes.some((n) => n.boxcolor)) errors.push(`prefab "${p.name}": a node is in error`)
        if (!o.getInputData(0)) errors.push(`prefab "${p.name}": nothing reaches the Output`)
      } catch (e) {
        errors.push(`prefab "${p.name}": ${e?.message ?? e}`)
      }
    }

    // Stereogram: decoding it (for each pixel, the shift back that matches it best) gives the shape and no echoes of it
    {
      graph.clear()
      const disc: any = graph.add(createNode('sources/Shape')), st: any = graph.add(createNode('effects/Stereogram'))
      disc.w.size.value = 0.4, disc.w.soft.value = 0
      disc.connect(0, st, 0)
      run(2)
      const W = res.w, rows = 8, y0 = (res.h >> 1) - rows / 2, px = new Uint8Array(W * rows * 4)
      renderer.readRenderTargetPixels(st.out[0], 0, y0, W, rows, px)
      const s0 = Math.round(st.w.strip.value * W), smin = Math.round(s0 * (1 - st.w.depth.value)) - 1, r = disc.w.size.value * res.h / 2
      const v = (x: number, y: number) => px[(y * W + x) * 4] + 2 * px[(y * W + x) * 4 + 1] + px[(y * W + x) * 4 + 2]
      let echoes = 0, far = 0, hits = 0, inside = 0
      for (let x = s0 + 4; x < W - 4; x++) {
        let best = Infinity, bs = s0
        for (let sh = smin; sh <= s0; sh++) {
          let e = 0
          for (let y = 0; y < rows; y++) for (let k = -3; k <= 3; k++) e += Math.abs(v(x + k, y) - v(x + k - sh, y))
          if (e < best) (best = e), (bs = sh)
        }
        const d = Math.abs(x - bs / 2 - W / 2), near = bs < (s0 + smin) / 2 // the pair's centre, from the middle
        if (d > r + 40) (far++, near && echoes++)
        if (d < r - 40) (inside++, near && hits++)
      }
      if (echoes > far * 0.03 || hits < inside * 0.9) errors.push(`stereogram decodes wrong: ${echoes} of ${far} far columns read near, ${hits} of ${inside} near ones do`)
    }

    // only what's seen runs: a Switcher's hidden deck rests, and cutting to it runs it that same frame
    graph.clear()
    const sw: any = graph.add(createNode('mix/Switcher')), out: any = graph.add(createNode('output/Output')), ran = [0, 0]
    ;[0, 1].forEach((i) => {
      const d: any = graph.add(createNode('sources/Shape')), f = d.onExecute.bind(d)
      d.onExecute = () => (ran[i]++, f())
      d.connect(0, sw, i)
    })
    sw.connect(0, out, 0)
    sw.w.time.value = 0
    run(2, lazy)
    if (ran.join() !== '2,0') errors.push(`visible-only: decks ran ${ran} times, want 2,0`)
    sw.w.select.value = 1
    run(1, lazy)
    if (ran.join() !== '2,1') errors.push(`visible-only: after the cut decks ran ${ran} times, want 2,1`)

    const glErr = renderer.getContext().getError()
    if (glErr) errors.push(`gl error ${glErr}`)
    console.log(`selftest: ${types.length} node types`)
  } catch (e) {
    errors.push(String(e?.stack ?? e))
  }
  window.av.selftestDone(errors)
}
