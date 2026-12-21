<!-- web: everything between these markers is for GitHub only; the in-app help (src/renderer/help.ts) leaves it out.
     Between dev markers: developer notes, left out of the in-app help and the public repo's copy (publish-public.yml). -->
<p align="center"><img src="docs/img/icon.png" width="120" alt="PatchFlow icon" /></p>
<!-- /web -->

# PatchFlow

**Audio-reactive visuals, patched together.**

Node-based, audio-reactive visuals for live shows, streams and installations. Wire audio, video, images and generators through shader effects into output windows, a projector, a recording or another app via Syphon, and play a show as a set list of scenes that fade into each other, by hand, from your phone or on a timer.

<!-- web -->
<p align="center">
  <a href="https://paulcanning.github.io/PatchFlow/"><b>Website</b></a> ·
  <a href="https://paulcanning.github.io/PatchFlow/guide/"><b>Guide</b></a> ·
  <a href="https://github.com/paulcanning/PatchFlow/releases/latest"><b>Download</b></a> ·
  <a href="#first-five-minutes"><b>Quick start</b></a> ·
  <a href="#node-reference"><b>Node reference</b></a> ·
  <a href="#recipes"><b>Recipes</b></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/macOS-12%2B-111?logo=apple" alt="macOS 12 or later" />
  <img src="https://img.shields.io/badge/Windows-10%20%7C%2011-111?logo=windows" alt="Windows 10 and 11" />
  <img src="https://img.shields.io/badge/Linux-AppImage-111?logo=linux&logoColor=white" alt="Linux AppImage" />
  <img src="https://img.shields.io/badge/price-free-E69F00" alt="Free" />
</p>

![The PatchFlow editor: an Audio In node's bass, scaled by a Map node, drives the zoom of a Feedback effect on a ring Shape, through Glow into an Output, with a live preview in the corner.](docs/img/editor.jpg)

<table>
  <tr>
    <td width="50%"><img src="docs/img/stage-dive.jpg" alt="Main stage: fractal dive" /><br /><sub><b>Main stage</b> · a fractal dive</sub></td>
    <td width="50%"><img src="docs/img/stage-tunnel.jpg" alt="Main stage: neon tunnel" /><br /><sub><b>Main stage</b> · a neon tunnel, lightning on every snare</sub></td>
  </tr>
  <tr>
    <td><img src="docs/img/stage-mandala.jpg" alt="Main stage: mandala" /><br /><sub><b>Main stage</b> · a flowing mandala</sub></td>
    <td><img src="docs/img/stage-ferro.jpg" alt="Main stage: ferrofluid" /><br /><sub><b>Main stage</b> · ferrofluid in a laser room</sub></td>
  </tr>
  <tr>
    <td><img src="docs/img/particles.jpg" alt="Particle bursts" /><br /><sub><b>Particle bursts</b> · explodes on every kick</sub></td>
    <td><img src="docs/img/retro-text.jpg" alt="Retro TV text" /><br /><sub><b>Retro TV text</b> · your words on a VHS-era screen</sub></td>
  </tr>
</table>
<!-- /web -->

**What's inside**

- 🎧 **Hears everything:** mic, line-in, audio files or the computer's own sound, split into bass / mids / highs, kicks, onsets, pitch and tempo.
- 🎛️ **Patch, don't program:** 28 sources, 6 3D nodes and 66 shader effects, plus any **ISF** shader. Every slider has an input, so anything can drive anything.
- 🥁 **Locked to the beat:** BPM Clock, Trigger and a paintable Sequencer change looks on the bar, not whenever a detector happens to fire.
- 🎬 **Plays a show:** snapshots that morph, a set list with 68 transitions, a phone remote over Wi-Fi, and MIDI learn on any slider.
- 🖥️ **Any screen:** output windows on every display with corner-pin warping, recording to video, and Syphon into OBS, Resolume or MadMapper (Mac).
- 🛟 **Built for long nights:** autosave, crash recovery that reopens your outputs, and only what's on screen is rendered.


## Contents
- [PatchFlow](#patchflow)
  - [Contents](#contents)
  - [First five minutes](#first-five-minutes)
  - [The editor](#the-editor)
  - [How signals drive sliders](#how-signals-drive-sliders)
  - [Toolbar](#toolbar)
  - [Set list](#set-list)
  - [Phone remote and streaming to other devices](#phone-remote-and-streaming-to-other-devices)
  - [Node reference](#node-reference)
    - [audio](#audio)
      - [Audio In](#audio-in)
      - [Band](#band)
    - [control](#control)
      - [LFO](#lfo)
      - [BPM Clock](#bpm-clock)
      - [Trigger](#trigger)
      - [MIDI In](#midi-in)
      - [Sequencer](#sequencer)
    - [signal](#signal)
      - [Map](#map)
      - [Math](#math)
    - [sources](#sources)
      - [Shape](#shape)
      - [Waves](#waves)
      - [Text](#text)
      - [Image](#image)
      - [Video In](#video-in)
      - [Body Tracking](#body-tracking)
      - [Gradient](#gradient)
      - [Noise field](#noise-field)
      - [Oscilloscope XY](#oscilloscope-xy)
      - [Curve](#curve)
      - [Fractal](#fractal)
      - [Cellular](#cellular)
      - [Tunnel](#tunnel)
      - [Dive](#dive)
      - [Metaballs](#metaballs)
      - [Caustics](#caustics)
      - [Aurora](#aurora)
      - [Chladni](#chladni)
      - [Interference](#interference)
      - [Moire](#moire)
      - [Lightning](#lightning)
      - [Laser room](#laser-room)
      - [Ferrofluid](#ferrofluid)
      - [Phyllotaxis](#phyllotaxis)
      - [Spectrogram](#spectrogram)
      - [Custom shader](#custom-shader)
      - [ISF shader](#isf-shader)
      - [Code rain](#code-rain)
    - [3D](#3d)
      - [3D Object](#3d-object)
      - [Particles](#particles)
      - [Plexus](#plexus)
      - [Wireframe](#wireframe)
      - [Synthwave](#synthwave)
      - [Rutt-Etra](#rutt-etra)
    - [effects](#effects)
      - [Effect controls in detail](#effect-controls-in-detail)
    - [mix](#mix)
      - [Blend](#blend)
      - [Crossfade](#crossfade)
      - [Switcher](#switcher)
    - [output](#output)
      - [Output](#output-1)
  - [Recipes](#recipes)
  - [Files, formats and permissions](#files-formats-and-permissions)
  - [Keyboard shortcuts](#keyboard-shortcuts)
  - [For developers](#for-developers)
  - [Long shows and recovery](#long-shows-and-recovery)
  - [Known limits](#known-limits)
  - [Thanks](#thanks)
  - [Licence](#licence)
  - [Long shows and recovery](#long-shows-and-recovery)
  - [Known limits](#known-limits)
  - [Thanks](#thanks)
  - [Licence](#licence)

---

## First five minutes

**Start panel.** At launch, or with **Home** in the toolbar, a panel offers:
- **Continue where you left off**: your last session is always restored behind the panel.
- **New scene** (a blank canvas) and **Open…**.
- **Recent:** your last 5 scenes. One that's been moved or deleted is removed from the list, with a note.
- **Examples:** ready-made scenes to learn from or start with:
  - **Main stage**: a whole show in one scene. Four looks (a Menger-sponge dive, a neon Truchet tunnel, a Contours mandala, ferrofluid in a laser room) change on an 8-bar plan painted on a Sequencer, with burn transitions, lightning on every snare and a zoom punch on every kick. Repaint the Sequencer to change the order. Only the look on screen (and, during a transition, the one it's leaving) is rendered, so it runs at a steady 60 fps at 1080p and has headroom at 4K on an Apple Silicon Mac;
  - **Kick pulse**, **Neon oscilloscope**, **3D spectrum ring**, **Feedback tunnel**;
  - **Beat-switched looks** (BPM clock, Trigger, Switcher, snare Strobe);
  - **Particle bursts**, **Retro TV text**.
  - Sequencer patterns: **Step pattern** (accents and turns on 8th notes), **Sequenced looks** (four looks in a painted 8-bar order), **Fireworks rhythm** (a shell on painted 16th notes), **Palette on the kick** (a painted colour palette stepped by each kick). Repaint the Sequencer's bars to make them your own.

  An example opens as Untitled, so **Save** asks where to put your copy. Choose a source on its **Audio In** node to make it react.

Esc, the ×, or a click outside closes it. Untick **Show at startup** to skip it at launch.


The first time you launch, a starter patch is ready: **Audio In → Map → Shape → Glow → Trails → Output**. The bass from Audio In, scaled by Map, drives the shape's size. After that, **New** gives a blank canvas (right-click to add nodes).

1. On **Audio In**, pick a **source**: your mic or line-in from the dropdown, or **load file**. You can also drag an audio file from Finder onto the node. Turn **monitor** on to hear a file through your speakers.
2. Watch the shape pulse in the **preview** (bottom right). Click any node to preview it instead.
3. On **Output**, pick a **display** and **mode** (`window` or `fullscreen`) and press **open / close**. **Esc** closes it.
4. **Save** with ⌘S. The last session also comes back automatically when you relaunch.

Orange wires carry **images** (textures). Blue wires carry **numbers** (signals: audio levels, LFOs, MIDI, …).

---

## The editor

**Adding nodes.** Right-click empty canvas and type to search (Enter picks the first match). You can also drag a wire out into empty space: the menu then lists only nodes that fit that wire, and the new node arrives already plugged in. To get the matching node with a file loaded, drag a media file from Finder onto empty canvas.

**Wires.**
| You want to… | Do this |
|---|---|
| Make a new wire | Drag from an **output** (right side) to an input. You can also drag from an *empty* input. |
| Move a wire to another input | Hover the wire, then grab the **white dot** just outside the input it plugs into, and drop it on another input. |
| Unplug a wire | Grab that white dot and drop it in empty space, **or** click the wire and press its red **×** (or Delete). |
| Replace an input's wire | Drag a new wire onto it; an input holds one wire. |
| Route a long wire tidily | **Double-click** the wire (or **Alt-click** it) to add a **reroute dot** where you clicked, and drag the dot; the wire passes through it. Double-click a dot (or click it and press Delete) to remove it. Dots are layout only (the wire stays connected), save with the scene and undo like any edit; **Arrange** straightens the wires of the nodes it moves. |

A banner at the top says what releasing will do while you drag. Hovering a wire thickens it, and a selected wire turns white. While nodes are selected, their wires are drawn thicker and the others fade, so you can follow what's plugged into what. The minimap (bottom left) shows the whole patch; drag in it to move around. Wires can't create loops.

**Wire colours.** Wires and the dots they plug into show what they carry, by colour **and** by a pattern or shape, so they read with red-green colour blindness too (the colours are the Okabe–Ito set). Matching ones go together; hover a dot to see what it gives or takes.
| Look | Carries | Typical use |
|---|---|---|
| orange, solid, round dot | a **picture** | sources → effects → Output |
| green, solid, **hollow ring** dot | **sound data**: Audio In's `spectrum` | into `spectrum` inputs (Band, Oscilloscope, Spectrogram, Ferrofluid…) |
| sky blue, solid, round dot | a **signal**: a value that moves (level, bass, LFO, positions) | into any slider's input |
| purple, **dashed**, **square** dot | a **trigger**: a flash on each hit (`beat`, `onset`, `hit`, `pulse`, `gate`) | into `trigger`, `next`, `sync`, `reseed`; or into a slider for a punch per hit |
| yellow, **dotted**, **diamond** dot | the **beat count** (BPM Clock `beats`, which keeps counting up) | into `beats` inputs (LFO, Sequencer); into a slider it would pin it at the top |
| vermillion, **dash-dot**, **triangle** dot | a **3D surface**: points on a 3D Object's shape | 3D Object `surface` → Particles `surface` |

**Selecting and editing.** Click a node to select it. **Drag on empty canvas** to draw a selection box (nodes it touches are selected). Shift-click adds or removes nodes, and **⌘A** selects everything. **Delete / Backspace** removes the selection. **⌘C / ⌘X / ⌘V / ⌘D** copy, cut, paste and duplicate (values and the wires between copied nodes come along). In a text box these keys do the usual text editing instead. Right-click a node to **rename**, **collapse**, **duplicate**, **remove from group** or **delete**. With nodes selected, the same menu can **straighten wires** (Q: each node moves up or down so the wire into it runs flat), **align** their left or top edges, line them up in a row or column, and with three or more **space them evenly**; double-clicking the title also renames it.

**Undo / redo.** **⌘Z** and **⇧⌘Z** (or ⌘Y), or **↶ ↷** in the toolbar. They cover everything you change in the patch: nodes, wires, moves, groups, Arrange, slider values, dropdowns, shader code and warp corners. A slider drag or a node move is one step, and the last 100 steps are kept. Undo only changes what differs, so the rest keeps running: undoing a slider tweak doesn't restart your music or close an output. Recording, Syphon, show fps, edit warp, blackout and flash are never switched by undo. History starts fresh when you open or start a scene.

**Compact nodes.** **Compact all** in the toolbar (or right-click a node › **Compact**) shrinks nodes to just the params that matter: the ones **wired**, **changed from their default**, or **pinned**, with a **+ N more** row that shows the rest. It acts on the selected nodes, or on every node if nothing is selected; press it again to show all params. Right-click a param to **Always show** it on a compact node, or **Hide** it there even when changed (a wired param always shows). Compact nodes keep running and save with the scene.

**Sections.** Nodes with the shared **Colour** controls (colour, hue, sat, bright, alpha) or **3D camera** controls (distance, stereo, eyeSep, wiggle) show them folded into one line; click it to open or fold it again (saved with the scene). A folded section says how many of its controls are wired, and their wires stay plugged in, attached to the section's line.

**Collapsing.** The ▾ on a node's title bar folds it to a pill. **Collapse all / Expand all** in the toolbar acts on the selection, or on every node if nothing is selected. Collapsed nodes keep running.

**Bypass.** The power button on a node's title bar (or **B** for the selected nodes, or right-click ▸ **Bypass**) switches it off without unwiring it. A bypassed node stops running: its first picture input goes straight out of its first picture output, so an effect drops out of the chain and the picture carries on. Anything else it gives is nothing, as if unwired: a bypassed source gives black, and the sliders its numbers fed go back to where they're set. It's drawn faded with a dashed border and its name struck through. Press the button again (or **B**) to turn it back on; bypass saves with the scene and undoes like any edit. Nodes with no outputs (Output, recorders) don't have it.

**Groups.** Select some nodes and press **Group** to put them in a frame. You can drag nodes in or out of a group, drag the frame's edges to resize it, and double-click its title to rename it. **Ungroup** dissolves the selected group and keeps its nodes. Right-click a group for *Ungroup* or *Delete group and its nodes*.

**Prefabs.** A few nodes you reuse, saved to a file of their own and inserted into any scene.
- **Save:** select the nodes (or click a group) and press **Save prefab…** in the toolbar. It asks for a name and saves to *Documents/PatchFlow/Prefabs*, with their settings and the wires between them; wires to nodes you didn't select are left out.
- **Insert:** right-click empty canvas: the menu lists your prefabs under **prefabs** (type to search them along with the nodes). It lands where you clicked, as a group named after the prefab, selected so you can drag it into place, and the scene you have stays. One ⌘Z takes it out again. Dropping any `.patchflow` file onto the canvas inserts it the same way (to *open* a scene instead, use **Open…** or drop it on the Dock icon).
- **Show prefabs folder…** at the end of the list opens the folder in Finder, to rename, delete or share prefabs. A prefab is an ordinary scene file: open it to change it, then save it again with **Save prefab…**.
- **Built in: Speaker.** Three drivers stacked like a speaker cabinet: a woofer, a mid and a tweeter, each a grey rim, a dark cone and a glowing dust cap that punch outwards with their band. Wire your Audio In's `bass`, `mid` and `high` into the Maps titled *Woofer: wire bass in*, *Mid: wire mid in* and *Tweeter: wire high in*, and *Speaker out* into your Output (or a Blend). Each Map's **gain** sets how hard its driver punches; each *place and punch* Transform's **x / y** moves it.

**Layout and view.** **Arrange** lays everything out left to right by signal flow (using ELK), reducing crossings; ⌘Z puts it back. Groups move as whole blocks and keep their insides as you left them (right-click a group › **Arrange contents** to tidy inside it). With nodes or groups selected, only those are arranged, starting where they were; select nodes inside one group to arrange just those within it. **Fit** (or **F**) zooms to show everything. Pan with **two-finger scroll** (or the mouse wheel), **Space-drag** or **middle-drag**. Zoom with **pinch**, **⌘-scroll**, or **− / 100% / +**. The minimap (bottom left) can be dragged and scrolled.

**Live values everywhere.** Number outputs show their current value with a small meter. A slider moved by a wire shows `slider → live` text and a yellow marker at the value actually used. A red dot on a node's title means it has a problem: a file it can't play, a camera that won't open or shader code that won't compile. The node usually says which in a label.

**Preview.** The preview shows the selected node's image, or the Output's when the selection has no image (Audio In's `spectrum` is sound data, not a picture). **Preview** in the toolbar, **P**, or the **×** hides it, and a hidden preview isn't rendered at all. Transparent parts show black; the **bg** button in the preview's corner switches them to white or a checkerboard, so you can see what's actually see-through. It's remembered for each node and saved with the scene, and only changes the preview, never the output. The Output's preview uses its own real background instead.

**Only what's seen is rendered.** Each frame, the nodes that lead to an Output or to the preview run, and pictures nobody is looking at (a Switcher's hidden decks, a generator wired to nothing) are skipped. Audio, MIDI, clocks, signals and anything else that makes numbers always run, so beat detection and LFOs never stall. Selecting a node to preview it brings it, and what feeds it, back to life.

---

## How signals drive sliders

Every slider has an input dot of the same name on the left of the node. Unwired, the slider is simply the value used. Wire a signal into it and the slider becomes the **starting point**, with the signal added on top:

**value used = slider + signal × (slider max − slider min)**, kept within the slider's min and max.

In other words, a 0–1 signal sweeps the slider's whole range, starting from where the slider sits. For example, Shape **size** has the range 0–2:

| slider at | signal | value used |
|---|---|---|
| 0.4 | 0 (silence) | 0.4 |
| 0.4 | 0.3 (a quiet beat) | 0.4 + 0.3 × 2 = 1.0 |
| 0.4 | 1 (full) | 0.4 + 2 = 2.4 → capped at **2** |

**What you see.** While a slider is wired, a **yellow marker** on it shows the value actually being used, moving with the signal, and the label shows both, e.g. `size 0.40 → 1.00` (slider → live). The slider itself stays where you put it and still works: drag it to change the resting point the signal starts from. Count-like sliders round the live value to whole numbers too.

**Getting the amount right.**
- **Rest point:** set the slider to where it should sit in silence, usually low. A slider near its max leaves the signal no room, so it just sits at the cap.
- **Too much movement:** put a **Map** in the wire and lower its **gain** (0.2 = a fifth of the range) or its **max**.
- **Too little:** raise Map's **gain** above 1, or turn on **auto** on the Audio In so signals use the full 0–1.
- **Moving the other way** (shrinking on a beat): wire the signal into a **Math** node's **a**, set **op** to multiply and **b** to −1. Set the slider high, and the now-negative signal pulls it down.
- **Jittery or too snappy:** Map's **attack** / **release** (or Audio In **smooth**) slow the signal down.
- One wire per input. To combine two signals into one slider, use **Math** (add, multiply, max…) first.

**Plain-number nodes.** On **Map**, **Math**, **Audio In**, **Band**, **LFO**, **BPM Clock**, **Trigger** and **MIDI In**, a wired signal is simply added to the slider as a number (not scaled to the range), and only whole-number sliders such as Trigger **every** are capped to their range. That's what you want on these: they're the tools for shaping signals, so +0.5 should mean +0.5 (e.g. a wired `bpm` input of 2 = 2 BPM faster).

**Wires are the only way** audio, video or MIDI moves a slider, so what's driving what is always visible. The one exception is MIDI learn (below): a learned knob moves the slider itself (its position, not the yellow marker), so you can still wire a signal on top.

**Slider handling.**
| | |
|---|---|
| Drag | set the value |
| Double-click | type an exact value |
| **↺** (on hover, when changed) | reset to the default |
| Right-click | *Reset to default*, *Set to 0* (or *Set to min*), *Type a value…*, **MIDI learn**, *Forget MIDI* |
| Focused + **Delete** | reset to default |
| Focused + **0** | set to 0 (or min) |

Count-like sliders (copies, points, sides, repeat, segments, blocks, cells, glow radius, particle count) snap to whole numbers, including wired values.

**Colour.** Shape, Waves, Text, Noise field, Oscilloscope XY, Spectrogram, 3D Object and Particles share the same four colour sliders, plus a **colour: hsb / rgb** switch:

| Slider | hsb mode (default) | rgb mode |
|---|---|---|
| **hue** `[0–1]` | position on the colour wheel: 0 red → 0.17 yellow → 0.33 green → 0.5 cyan → 0.67 blue → 0.83 magenta → 1 red again. Wiring a signal here cycles colours. | **red** amount |
| **sat** `[0–1]` | 0 = white/grey, 1 = full colour | **green** amount |
| **bright** `[0–2]` | 0 = black, 1 = normal. Above 1 is *over-bright*, which Glow picks up strongly and Trails/Feedback hold on to longer. | **blue** amount (up to 2) |
| **alpha** `[0–1]` | opacity: 0 = invisible, so the Output's background (or whatever is under it in a Blend `over`) shows through | same |

Switching mode relabels the sliders and keeps their numbers, so the colour changes. Above each set of colour sliders (also Gradient map's and Gradient's A / B colours, Output's background and ISF colour inputs) a **swatch** shows the colour with its hex value and a plain name (e.g. `#4dc9ff · cyan`, "over-bright" when bright is above 1); click it to pick a colour, which sets the sliders. A folded Colour section shows the swatch's colour and name on its line. Some nodes spread the hue across the picture: Waves shifts hue slightly from left to right, Particles shift it over each particle's life, and Noise field and Spectrogram use **spread** (below). Images are kept premultiplied, so transparency carries through effects and shows the Output's background colour.

**3D camera.** 3D Object, Particles and Spectrogram (in `3d terrain` mode) render through a camera with these controls:
- **distance** `3 [1–10]`: how far the camera is from the centre. Lower = closer, bigger and more perspective; wire bass in for a punch-in zoom.
- **stereo:**
  - `off`;
  - `anaglyph` for red/cyan 3D glasses. The scene is rendered twice from two eye positions, and the two views are merged with a Dubois anaglyph filter (red lens on the left eye);
  - `wiggle`: depth with no glasses, for a whole crowd. The camera flicks between the two eye positions, swinging round the centre of the scene: the middle stays still while nearer and farther things rock against it, like a wigglegram;
  - `sway`: the same swing, gliding smoothly instead of flicking. Gentler; good for slow sections.
- **eyeSep** `0.08 [0–0.4]`: the distance between the two eyes, i.e. how strong the 3D depth is. 0 = flat. For anaglyph around 0.05–0.1 is comfortable (high values pop out more but are harder to fuse); wiggle and sway need more, 0.2–0.4, to read on a big screen. Only used with stereo on.
- **wiggle** `3 [0.5–6]`: swings per second for `wiggle` and `sway`. Wigglegrams read best at 2–4. Fast flicking is hard on the eyes and can be a problem for people with photosensitive epilepsy, so keep it moderate in front of an audience.

**MIDI learn.** Right-click a slider, choose **MIDI learn** and move a knob or fader: that controller now sweeps the slider's full range. Mapped sliders show **ᴹ**, and mappings are saved with the scene. **Forget MIDI** removes a mapping.

---

## Toolbar

| Group | Controls |
|---|---|
| Scene | **Home** (start panel), **Help** (this guide inside the app: ? or F1; contents links jump, Find… searches it, Esc closes), **New** (blank canvas), **Open…**, **Save** (⌘S), **Save As…** (⇧⌘S), **Bundle…** (the scene and its media in one folder / .zip, see *Scene bundles*), **Save prefab…** (the selected nodes as a prefab, see *Prefabs*) |
| History | **↶ / ↷** undo / redo (⌘Z / ⇧⌘Z) |
| Layout | **Arrange**, **Collapse all**, **Compact all**, **Group**, **Ungroup** |
| View | **Fit** (F), **Preview** (P), **Signals** (W: show / hide signal, trigger and beat-count wires, leaving the picture flow), **GPU ms** (each node shows how much GPU time it takes per frame, averaged over a second; the heaviest is marked ▲ and the total sits next to fps. To measure, the GPU works one node at a time, so the frame rate drops while it's on), **Snap** (G: nodes snap to a grid while dragged, shown as a dot grid behind the patch; hold Alt to move freely), **Theme** (below), **UI** (scale of the toolbar, controls, menus and dialogs: 90–150%, this window only), **Wires** (thickness: Auto follows the theme, or Thin / Normal / Thick), **− / 100% / +** |
| Show | **Blackout** (. key): every Output goes black at once, until pressed again. **Flash** (hold, or the , key): every Output full white while held. See *Blackout and flash* under Output |
| Phone remote | shows the QR code for the phone remote (below); shows **(N)** while N phones are connected. **Set list** opens the set list (below) |
| Snapshots | **1–8** and **morph** (below) |
| Project | **Resolution** (the size every image is rendered at; outputs scale to their window), **Quality** (below) |
| Status | a **beat lamp** (a ring that fills and grows on each beat of the first Audio In, else the BPM Clock), the **BPM** (the first BPM Clock's tempo, else the BPM in the first Audio In's file) and **fps**. The lamp and BPM only show when there's something to follow |

The scene's name is in the **window's title bar** ("scene.patchflow — PatchFlow"). On macOS the close button shows a dot while there are unsaved changes; it clears if you undo back to the saved state. ⌘-click the title to see where the file is.

**Theme** sets the editor's look, remembered on this computer:
- **Dark**: the default.
- **Stage (dim)**: darker and lower in brightness, so the laptop doesn't light up a dark booth and the visuals stay the brightest thing in the room.
- **Paper (light)**: the website's paper and ink, for daylight and the studio.
- **High contrast**: black and white with bold edges, thicker wires and bigger focus rings.
- **CRT (amber)**: amber phosphor on a dark tube, in a monospace font, with a soft glow and scanlines over the patch (never over the preview).
- **Swiss**: the website's paper with black rules, square corners and one orange.
- **Follow system**: Paper or Dark, following macOS's light / dark setting.

**UI** scale and **Wires** thickness sit next to it and are remembered too; neither ever changes an output window. Text meets WCAG AA contrast in every theme, and wires keep their meaning: each kind has its own colour, tuned per theme, plus its dash and dot shape. Output windows, the preview and recordings show your visuals and are never themed.

**Quality and render size.** Heavy shaders (Lightning, Contours, Dive, Tunnel, Ferrofluid…) cost the same for every pixel, so drawing them smaller is the big saving at 4K. **Quality** (100 / 75 / 50%, remembered on this computer) draws every node that can at that share of the resolution; outputs stay full size and the smaller pictures are smoothly enlarged, so 50% is softer but about 4× cheaper. Measured at 4K on the Main stage example (M4 Pro): 29 fps at 100%, 51 at 75%, 104 at 50%. Right-click a node › **Render size** to override it for that node: **full** keeps it sharp whatever the Quality (good for Text and images, which are cheap), **½** or **¼** shrinks just that one; **auto** follows Quality. The node's title shows full / ½ / ¼ when set. Pixel-sized settings (blur radius, cell size) keep their look at any size. A few nodes that work on exact pixels (Interlace, Stereogram) always render at full size, as do 3D scenes.

**Snapshots 1–8** store whole "looks" (every slider, dropdown and switch) so you can jump between them in a show.
- **Store:** click an empty slot, or **Shift-click** / **Shift+1–8** to overwrite one. Stored slots are highlighted.
- **Recall:** click a stored slot, or press **1–8**.
- **Clear:** **Alt-click**.
- **morph:** how long a recall takes. *cut* is instant; 0.5–4 s glides sliders from the current look to the stored one (dropdowns and switches change at the start).
- **Left alone:** sources (audio and video inputs, files), output windows, recording and Syphon, so recalling a look never cuts your input or a screen.
- Snapshots are saved with the scene.

---

## Set list

Whole scenes for a show, switched live with a fade. Snapshots change the settings of one scene; the set list changes the scene itself, without stopping the music or blacking the screens. **Set list** in the toolbar opens it (bottom left).

- **Add scenes:** **+ Add scene…** picks a saved scene; **+ This scene** adds the one that's open (save it first). They're numbered in order; **×** removes one. The set list is remembered between sessions.
- **Cue:** click a scene. It loads *beside* the live one (its nodes appear to the right of yours in the editor) and its shaders compile in the background (marked **◆ PREPARING…**, usually well under a second), so the live picture doesn't stutter while you cue. Then it starts running and its thumbnail turns into a small live preview (updated about 10 times a second, a small cost). Nothing on screen changes yet. Pressing **Go** while it's still preparing shows **◆ GO WHEN READY…** and fades it in as soon as it's ready. The cued scene is marked **◆ CUED** with a dashed outline; the live one **● LIVE** with a solid outline. ↑ / ↓ cue the previous / next scene.
- **Go** (or click the cued scene again, or **Enter**): the cued scene fades in on every Output over **fade** (cut, 0.5–8 s) using **style** (any of the 68 Switcher / Crossfade transitions, or **random**: a different one each change, never the same twice running; the Go button shows which while it fades). Then the old scene's nodes are removed and the new one is laid out as it was saved.
- **What stays (the rig):** the live **Audio In** and **Output** nodes are never reloaded. The new scene's own Audio In and Output are replaced by them (the first of each by the first live one, and so on), wired the way the scene wired its own. So the music keeps playing, the beat and lyrics carry on, output windows, warp, recording and Syphon stay as they are, and the scenes don't need matching settings: the live Audio In's source, gain and beat sensitivity apply to every scene. A scene with fewer Outputs than you have open shows its picture on all of them. Anything else a scene has (Video In, its own extra Audio In, MIDI…) comes with it.
- **Snapshots** come with the new scene. Its resolution doesn't: the live one stays.
- **Thumbnails:** a scene saved from this version keeps a small picture of its Output; older scenes get one the first time they're cued.
- **Auto:** tick **auto** and pick **every** (15 s to 30 min) to play the scenes in order on their own: each plays for that long, then the next fades in, back to the first after the last. **next in m:ss** counts down once a scene from the set list is live: until then (auto just switched on with some other scene open) it reads **waiting: Go a scene to start**, and the first Go starts the clock. The next scene is cued about 5 s early (at most half way, for short times) so it's warm when its turn comes. Cue a scene by hand and that one goes next instead; Go by hand and the timer restarts for the new scene. A scene file that can't be read is skipped. Auto is off each time PatchFlow starts, so a show never begins by itself.
- **From the phone remote:** the set list shows at the top of the remote, so you can cue and Go from the floor (see *Phone remote*).
- **Unsaved changes** to the live scene are dropped when another goes live (no question asked mid-show). Saving while a scene is cued saves only the live scene.

---

## Phone remote and streaming to other devices

Both work over your local network (Wi-Fi or Ethernet): the phone, tablet or computer must be on the same network as the Mac running PatchFlow. Nothing goes over the internet, and nothing needs installing on the other device: it's a web page in its normal browser.

**Pairing is a QR code.** Point a phone camera at it and tap the link that appears. On a laptop, click the link under the code to copy it, then paste it into the other machine's browser. The link contains a random key, and PatchFlow refuses any request without it, so other people on the network can't open your remote or stream. The key changes every time PatchFlow starts, so after a restart, scan again (old links say "This link has expired").

The first time, macOS may ask whether PatchFlow may **accept incoming network connections**: choose **Allow**, or other devices can't connect. (If you chose Deny: System Settings › Network › Firewall › Options.)

**Phone remote** (toolbar › **Phone remote**):
- **Choosing controls:** right-click any slider, switch, button or dropdown on a node and choose **Show on phone remote** (again to remove). Controls on the remote have a blue bar on their left edge. The choice is saved with the scene.
- **On the phone:** the controls appear grouped under their node's name, in the same order as the patch.
  - **Sliders** are big bars. Drag sideways anywhere on one; it moves relative to where your finger lands, so touching it never makes the value jump.
  - **Switches** light up when on; **buttons** (tap tempo, load, reset…) press once per tap; **dropdowns** use the phone's own picker.
  - **Snapshots 1–8** recall the snapshots stored in the toolbar, with the toolbar's morph time. Empty slots are greyed out; the remote can't store or clear snapshots.
  - **Set list** (at the top, when it has scenes): tap a scene to cue it, then **Go** (or tap it again) to fade it in, with the set list's fade and style. **Auto** turns auto mode on and off and shows the countdown. The live scene is marked **● LIVE** (solid outline), the cued one **◆ CUED** (dashed). Adding or removing scenes is done in PatchFlow.
- It's two-way: moving a control in the editor, by MIDI or by a snapshot updates the phone within about 0.1 s. While your finger is on a phone control, the phone's value wins.
- Several phones can connect at once. The toolbar button shows how many are connected. The dot at the top of the remote is green while connected; if PatchFlow quits or the Wi-Fi drops, it turns red and reconnects on its own.
- Only the controls you put on the remote can be changed from the network, and only to values they accept.

**Streaming an Output** (Output node › **stream**): see [Output](#output-1). Any browser can watch, including phones, tablets, smart-TV browsers and laptops driving a projector.

---

## Node reference

Controls are listed as `name default [min–max]`. Each slider also has an input of the same name.

### audio

#### Audio In
Microphone, line-in or an audio file, turned into control signals.
- **source:**
  - `none`, or `file`: **load file** opens a picker, or drop a file on the node. Video files work too (their soundtrack). The button shows the loaded file, or why it can't play.
  - `system audio`: whatever the computer is playing (Spotify, a browser, DJ software, Ableton…), with no loopback driver to set up. On macOS it needs Screen Recording permission (the system asks the first time; the menu-bar capture icon shows while it's on), and macOS 13 or later. **monitor** stays off for it: playing the computer's sound back out would feed back.
  - `video: <file> #<n>`: the sound of a Video In in the patch (n is that node's number), so a music video drives the visuals and timed lyrics follow it. Its sound comes out through this node: **monitor** (on when you pick it) is how you hear it.
  - any audio input device (mic, line-in, BlackHole, …).
- **File transport:** a file you load or drop starts playing at once; one in a scene you open (or an example) waits, paused at the start, until you press ▶. A waveform **scrubber** (click or drag to seek; WAVs of any length get a waveform), **⏮ ⏪ ▶/❚❚ ⏹ ⏩** (start, −10 s, play/pause, stop, +10 s), **loop**.
- **monitor:** play it through your speakers. It switches on when you load a file.
- **auto** (on): stretches each signal to its recent loudness range, so outputs swing the full 0–1 at any volume. Each signal remembers its recent quietest and loudest values (they jump to a new extreme at once, then drift back over about 3 s) and is rescaled so quiet = 0 and loud = 1. A steady, unchanging sound (or silence) therefore reads 0, not "full". Turn it off for raw levels, where quiet music gives small numbers.
- **gain** `1 [0–4]`: multiplies `level`, `bass`, `mid` and `high` after auto, capped at 1 (not what you hear). With auto on, gain above 1 makes the signals hit 1 sooner and stay there longer; below 1 caps how high they go.
- **beat sens** `0.5 [0–1]`: how easily `beat` fires. Higher = more beats.
  - **What it listens to:** the kick-drum range (about 40–250 Hz). Hats, vocals and synth stabs don't trigger `beat` (use `onset`, or a Band node, for those); a snare's low body can add to a kick on the same beat.
  - **How it decides:** it watches how much each part of that range just *rose*, compared with how loud it was over the last fifth of a second. A held bass note doesn't rise, so even a loud, sustained bassline adds nothing, and the kick on top of it still stands out (most of all at the top of the range, where a kick's attack sits above most basslines). A beat fires when the rise clearly beats what this music's rises usually look like (their recent average and spread), and is at least about 1 dB. Right after a beat, a kick's own tail or an echo can't fire again.
  - **beat sens** sets how clear that has to be: at 0 only strong, clean hits; at 1, nearly anything that jumps.
  - **What that means in practice:** kicks fire on the beat under a heavy bassline too (tested with a sub bass much louder than the kick: about 3 in 4 kicks or better, and nothing in between). A new bass note can fire a beat (it is a new sound in that range); if you get beats between kicks, lower sens. A steady roar with no music (crowd noise, wind on a mic) can flash it now and then at the default: lower sens to 0 between sets.
  - **It doesn't depend on volume.** It compares the range with itself a moment ago, so quiet and loud playback behave the same, and `gain`, `auto` and `smooth` don't affect it.
  - **When it starts:** it needs about a second of audio to learn what's usual, and fires nothing on silence (under −70 dB).
- **smooth** `0.05 [0–1]`: how slowly `level`, `bass`, `mid` and `high` fall after a peak, in seconds (the time to fall about two-thirds of the way). Rises are always instant. 0 = jittery, 0.3 = a smooth swell.
- **Outputs:**
  - `level` (overall loudness), `bass` (20–250 Hz), `mid` (250 Hz–2 kHz), `high` (2–12 kHz): 0–1.
  - `beat`: a flash on each kick drum (about 15 ms after it): it jumps to 1 the instant a kick is detected, then fades back to 0 (to half in about 0.09 s, to ~0.1 in about 0.3 s). Between kicks it sits at 0, so wired straight into a slider it gives a short punch per kick, not a held value. To see whether it's firing, wire it into a Shape's size or a Strobe. For something that changes once per beat and stays changed, wire it into a Sequencer's `trigger` (with advance = trigger) or into Text's `next`: they step when `beat` crosses 0.5 on its way up.
  - `brightness`: how bright or bassy the sound is (its spectral centroid, the "average" frequency weighted by loudness), on a log scale from 100 Hz (0) to 10 kHz (1). A bass drop pulls it down; hi-hats, cymbals and distorted leads push it up. Goes through auto, gain and smooth like `level`. With auto on, it swings with changes in tone, so a steady sound reads 0.
  - `onset`: any *new* sound at any pitch (spectral flux: how much the spectrum grew since the last frame). It spikes on every note, chord change, snare or clap, not just kicks, and stays near 0 on held notes. Goes through auto, gain and smooth. Wire it into a Trigger or Strobe for hits that `beat` misses.
  - `pitch`: the strongest note right now, as its place in the octave: C = 0, C♯ = 1/12, D = 2/12 … B = 11/12 (A = 0.75), whatever the octave. It's read from a long, fine-grained spectrum (5.9 Hz steps, so even bass notes are told apart) averaged over about 0.3 s, and holds its last value while it's quiet. Made for hue: wire it straight into a hue slider and each note gets its own colour. With chords or full mixes it follows whichever note is loudest overall, so it's steadiest on melodic, sparse music.
  - `strength`: `beat` scaled by how big the hit was, next to the recent big ones: a full hit peaks at 1, a ghost note or soft kick at down to 0.35. Wire it where `beat` would go to make big hits punch harder than small ones. It's under `bpm`.
  - `intensity`: how hard the music is going right now, 0–1: it rises into a drop and sinks through a breakdown. It mixes bass, loudness and how many kicks there were over the last ~2 s, measured against the loudest and quietest of the last minute or so (so it reaches 1 on a quiet mix too), and moves slowly: about 0.7 s to rise, 2.2 s to fall, so it never flickers on single hits. `gain`, `auto` and `smooth` don't affect it. It learns the track as it plays, so for the first minute it compares only with what it has heard so far. It's the last output, under `strength`.
  - `bpm`: the tempo written inside the file's own metadata, as a plain BPM number (140, not 0–1), or 0 when the file has none. FL Studio's WAV exports carry it in an ACID chunk; MP3s use an ID3 `TBPM` or `TXXX` TEMPO tag; FLAC and Ogg use a `BPM` comment. The node shows it as `bpm: 140 (file)`. Wire it into a BPM Clock's `tempo` input and the clock locks to the song's tempo.
  - `spectrum`: image data carrying the spectrum, waveform and left/right channels, for Waves, Oscilloscope, Spectrogram, Band and 3D Object `bands`.

#### Band
Level and hits for any frequency range: snares around 2–5 kHz, hats 8–14 kHz, sub 30–60 Hz.
- **Input:** `spectrum` from Audio In (unwired: both outputs stay 0).
- **low** `2000` / **high** `5000` `[20–16000 Hz]`: the range. If low is above high they're swapped.
- **auto** (on), **gain** `1 [0–4]`, **smooth** `0.05 [0–1]`: as on Audio In. The range's average loudness is auto-levelled, multiplied by gain, capped at 1, then smoothed on the way down.
- **hit sens** `0.5 [0–1]`: how easily `hit` fires: when the range suddenly gets louder than its average over the last second, ×3.6 at 0, ×2.1 at 0.5, ×1.2 at 1, at most 5 a second. Use it for snares and hats that the kick-only `beat` misses.
- **Outputs:** `level` (0–1) and `hit` (jumps to 1 on each onset in that range, then fades).

### control

#### LFO
A repeating wave for movement without audio.
- **shape:**
  - `sine`: smooth up and down, starting at 0.
  - `triangle`: straight up, straight down.
  - `saw`: ramps 0→1, then drops back to 0.
  - `ramp down`: drops 1→0, then jumps back to 1.
  - `square`: 1 for the first half of each cycle, 0 for the second.
  - `random`: a new random value at the start of each cycle, held until the next (sample and hold).
  - `smooth random`: glides from one random value to the next over each cycle.
- **rate** `0.5 [0–8]`: cycles per second (0.5 = one cycle every 2 s). With `beats` wired from a **BPM Clock**, it's cycles per beat instead, locked to the clock: 0.25 = once a bar of 4, 1 = every beat, 2 = twice a beat. A wired input adds to the slider as a plain number.
- **phase** `0 [0–1]`: shifts the wave along by part of a cycle, e.g. two LFOs at phase 0 and 0.5 move in opposite directions.
- **Input `beats`:** the BPM Clock's `beats` output. Unwired, the LFO runs freely on its own timer.
- **Output:** `out` 0–1.

#### BPM Clock
A metronome for visuals. It counts beats at a tempo and puts out signals that line up with the music's beats and bars, so things can change *on* the beat rather than whenever a detector happens to fire. Bars are always 4 beats.

**How it runs.** Every frame the clock advances its beat count by `time since last frame × bpm / 60`, so at 120 BPM it counts 2 beats a second. It never stops or resets on its own. Everything else just keeps that count at the right speed (the tempo) and lined up with the music (the phase):

- **bpm** `120 [40–240]`: the tempo. Set it by dragging, double-clicking to type, tapping, or letting **follow** set it. The slider moves when tap or follow changes the tempo, so you can always see the current tempo. A wired `bpm` input adds to the slider as a plain number (+1 = 1 BPM faster), so wire a Map for small tempo nudges.
- **tap:** click it on the beat, at least twice. The tempo is the *median* gap between your last 8 taps, so one sloppy tap doesn't throw it off. It's rounded to 0.1 BPM and kept within 40–240. Stop for more than 2 s and the next tap starts a fresh count. **Every tap also realigns the phase:** the count snaps to the nearest whole beat, so the tap lands exactly on a beat. Tap once on the "one" of a bar to fix the phase without changing the tempo much. The button shows the tempo and where you are in the bar, e.g. `tap (128.0 BPM · 3/4)`.
- **follow:**
  - `tap / manual` (default): the clock runs at the slider's tempo and ignores `sync`. Steady, and good when you know the tempo or tap it in.
  - `follow sync input`: the clock locks onto hits arriving at `sync`, usually Audio In `beat` or a Band `hit`. On each hit (a rise through 0.5):
    1. it keeps the hits from the last 8 s;
    2. it tries every tempo from 40 to 240 BPM and scores how well the gaps between each hit and the next three fit whole numbers of beats. A missed beat is just a gap of two beats, and a stray hit in between fits nothing, so neither throws it. A fit to one beat counts more than a fit to several, so it picks the real beat rather than half or double it;
    3. once there are at least 4 hits, it sets bpm to the best tempo (fine-tuned to the gaps that fit it);
    4. it snaps the count to the nearest whole beat, so the phase locks to the hit.
    The tempo settles after a few beats of steady music and holds when hits stop (a breakdown), carrying on at the last tempo. A detector that fires on off-beats (8ths) as often as on the beat can make it pick double time: lower **beat sens** on the Audio In.
- **Input `sync`:** the hits to follow. Ignored in `tap / manual` mode.
- **Input `tempo`:** a BPM number, usually Audio In's `bpm` (the tempo tag in a file). While it's above 0 it overrides the slider, clamped to 40–240, so a 140 BPM WAV sets the clock to 140 as soon as it's loaded; the button then reads `auto` instead of `tap`. While an Audio In is playing a file, the beat count follows that file's playhead: the clock sits at beat 1 until you press play, stops when you pause, and stays in step after a scrub or loop. It's a plain tempo, unlike `bpm`, which adds to the slider.
- **Outputs** (with a 4-beat bar, `beats` counting 0, 1, 2…):

| Output | Shape | Use it for |
|---|---|---|
| `beat` | jumps to 1 on each beat, then fades to ~0 halfway through the beat | pulses and flashes on the beat, exactly in time even when the detector misses one |
| `beats` | the running count: 0 → 1 → 2 → … (keeps climbing) | LFO `beats` input, to lock an LFO to the tempo |
| `phase` | ramps 0 → 1 across each beat, then drops back | smooth per-beat motion (a saw locked to the beat) |
| `bar` | ramps 0 → 1 across each 4-beat bar | slow per-bar sweeps: rotation, hue, a Crossfade |
| `step` | 0, ⅓, ⅔, 1: one step per beat of the bar | stepping through 4 positions: wired straight into Switcher `select` (0–1 sweeps its 0–3 range) it shows deck a, b, c, d on beats 1–4; or hue jumps |

**Typical patch.** Audio In `beat` → BPM Clock `sync` (follow sync input), then BPM Clock `beat` → Trigger (`every` 4) → Switcher `select` to change looks every bar. See the *Beat-switched looks* example.

#### Trigger
Turns hits into changes.
- **trigger** `0 [0–1]`: wire a beat, a Band `hit`, a BPM Clock `beat` or a MIDI gate. Each time the value rises through 0.5 counts as one hit; it has to fall back below 0.5 before it can count again. Dragging the slider past halfway fires it by hand.
- **every** `1 [1–16]`: fire on every Nth hit (4 with a beat = once a bar). Hits in between are counted but change nothing.
- **mode:** what `out` does each time it fires:
  - `random`: a new random value 0–1.
  - `step`: the next of **steps** evenly spaced values from 0 to 1, then back to 0 (4 steps: 0, ⅓, ⅔, 1, 0…).
  - `ping-pong`: the same values, but up then back down (0, ⅓, ⅔, 1, ⅔, ⅓, 0…).
  - `toggle`: flips between 0 and 1.
- **steps** `4 [2–16]`: how many values `step` and `ping-pong` move through. Set it to the number of things you're switching between (4 for a Switcher).
- **Outputs:** `out` holds its value until the next fire. `pulse` jumps to 1 when it fires and fades out over about a quarter of a second, e.g. for a flash on every 4th beat.

#### MIDI In
A MIDI controller as signals.
- **learn**, then move a knob or fader or hit a pad. The button shows what it's mapped to, e.g. `CC 21 · ch 1`. The node lists connected MIDI devices.
- **Outputs:** `value` (0–1: CC position or note velocity), `gate` (1 while a note is held or a CC is past halfway), `pitch` (note / 127).
- To map a slider directly, use **MIDI learn** on the slider (see above).

#### Sequencer
A row of up to 16 values played one after another, like a drum machine's step sequencer, for patterns that repeat with the music.
- **Bar editor:** each bar is one step's value (0 at the bottom, 1 at the top). Click or drag across the bars to paint them; a fast drag paints a straight line across the bars it passes, and dragging along the bottom edge sets steps to 0. The playing step is yellow, and every 4th bar is lighter so beats of a bar are easy to see. The pattern is saved with the scene and undo covers it.
- **steps** `8 [1–16]`: how many bars are used.
- **snap:** whether painted values jump between levels. Faint lines show the levels while it snaps.
  - `auto` (default): if `out` is wired into a control with whole-number steps, painting snaps to them. Wired into a Switcher's `select`, you get its four decks, labelled **a b c d**; into Shape `sides`, each number of sides. Wired into anything smooth (size, hue…), or not wired, it paints freely.
  - `off`: always free (to 0.01; the bottom edge still snaps to 0).
  - `2`, `3`, `4`, `5`, `6`, `8`: that many evenly spaced levels from 0 to 1, whatever it's wired to.
  - Choosing a snap moves the bars already painted onto its levels. Opening a scene never changes them.
- **advance:** what moves it to the next step:
  - `clock`: wire a **BPM Clock** `beats` into `beats` and **rate** `1 [0–8]` is steps per beat (1 = a step each beat, 4 = sixteenth notes, 0.5 = every other beat). It's locked to the clock, so step 1 lands on the beat. Unwired, rate is steps per second.
  - `trigger`: one step each time **trigger** rises through 0.5. Wire a beat, a Band `hit`, `onset` or a MIDI gate into it.
- **direction:** `forward`, `backward`, `ping-pong` (there and back, without repeating the ends) or `random` (any step each time).
- **Outputs:**
  - `out`: the current step's value, held until the next step. Wire it into anything: hue, size, Switcher `select`, a Crossfade.
  - `pulse`: jumps to 1 at the start of every step and fades over about a quarter of a second, for flashes in time with the pattern.
  - `step`: which step is playing, 0 (first) to 1 (last).
- Put a **Map** after `out` (attack/release) to glide between steps instead of jumping.

### signal

#### Map
The strength and shape control between a signal and a slider.
It works in this order: `out = clamp(in × gain + offset, min, max)`, then smoothed.
- **in** `0 [0–1]`: wire the signal here. The wire adds to the slider, so leave the slider at 0; unwired, the slider is a manual value (handy as a MIDI-learnable knob).
- **gain** `1 [0–10]`: multiply, i.e. strength. 0.3 = a gentle nudge, 3 = small signals reach full scale.
- **offset** `0 [−1–1]`: add a constant, e.g. offset 0.5 so a slider driven by it rests halfway instead of at 0. Negative offsets ignore quiet parts (−0.3 means only signals above 0.3 get through).
- **min** `0 [−2–2]` / **max** `1 [−2–10]`: clamp the result. A low max limits how far audio can push something.
- **attack** `0 [0–1 s]` / **release** `0.2 [0–2 s]`: how slowly the output rises and falls towards the target (the time to get about two-thirds of the way there). 0 = instant. Attack 0 with release 0.5 makes a kick hit instantly and then fade like a swell; attack 0.3 makes rises lazy.
- **Output:** `out`. Plain numbers in and out (they aren't rescaled to slider ranges).

Because the next node maps 0–1 onto its slider's whole range, Map's gain and max are how you set how much of that range a signal can use.

#### Math
Combines two signals: **op** = add, subtract, multiply, max or min of **a** and **b**. Each slider is used as a fixed value when nothing is wired. For example, `beat` × `level` gives a beat that only hits hard when the music is loud.

### sources

Every source outputs an image (`out`) at the project resolution.

#### Shape
Crisp vector shapes.
- **shape:** circle, polygon, star, ring, cross, grid.
- **size** `0.4 [0–2]`: radius as a fraction of the frame height (1 ≈ fills the height). The classic thing to wire bass into.
- **sides** `5 [3–12]`: corners of a polygon, points of a star.
- **rotation** `0 [0–1]`: fixed angle in turns (0.25 = 90°). **spin** `0.05 [−2–2]`: turns per second on top of that (negative spins the other way).
- **stroke** `0 [0–0.3]`: 0 = filled, otherwise the outline width.
- **repeat** `1 [1–10]`: tiles the shape into a repeat × repeat grid.
- **soft** `0.005 [0–0.5]`: edge blur. Tiny = crisp, 0.2+ = a soft glowing blob.
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above.

#### Waves
Draws the audio.
- **mode:**
  - `waveform`: an oscilloscope line;
  - `bars`: spectrum bars;
  - `radial`: a spectrum ring;
  - `meters`: level / bass / mid / high;
  - `mirror bars`: lows in the middle, mirrored out to both sides, each bar reaching up and down from the centre;
  - `LED bars`: a hi-fi analyser of lit segments, the top ones changing colour;
  - `ribbon`: the waveform and its mirror image with the space between filled;
  - `spectrum line`: the spectrum as a smooth curve with the area under it shaded;
  - `spokes`: bars standing out round a circle, the lows at the top;
  - `ring scope`: the waveform bent round a circle.
  - `analyser`: a hardware spectrum analyser of thin segments, green at the bottom, then yellow, then red at the top, with the top segment part-lit between steps. Its colours are fixed: only **bright** and **alpha** apply.
- **height** `0.6 [0–2]`: how far the wave, bars or ring swing for a given loudness (vertical scale).
- **thickness** `0.01 [0.001–0.1]`: line thickness, or bar width in the bar modes.
- **glow** `0 [0–1]`: a soft glow round the lines and above the bars. In `LED bars` and `analyser` it also shows the unlit segments faintly.
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above. The hue drifts slightly from left to right (+0.2 across the frame), so bars get a gentle rainbow (round the circle in `spokes` and `ring scope`, up the columns in `LED bars`).
- **Input:** `spectrum` from Audio In (unwired: silent).

#### Text
- **text:** type `\n` for a new line. **font:** sans-serif, serif, monospace, Impact, Helvetica Neue, Georgia, Courier New, plus every font installed on this computer once you press **more fonts…** (the list is shared with Curve and Code rain). The list shows each font in its own face (hover a symbol font such as Webdings for its name). The chosen font is saved with the scene; opened on a computer without it, the text is drawn in sans-serif and the dropdown says the font isn't there.
- **load text file:** puts the lines of a `.txt` (or `.md`) file into the text box, joined with `\n` and with blank lines dropped, and switches **show** to one line at a time. The text is saved inside the scene, so the file isn't needed afterwards, and you can edit the lines in the box. The button shows the file and how many lines it had.
- **Timed lyrics and subtitles:** load a `.lrc` (synced lyrics), `.srt` or `.vtt` (subtitles) file and each line shows at its own time in the song instead. They follow the playhead of the Audio In playing a file (the last one, if there are several), so seeking, pausing and looping on its transport stay in sync, and the screen clears in the gaps (an empty LRC line, or the end of a subtitle). With no Audio In playing a file they follow the clock from when the app started. They go into the text box as LRC lines (`[01:02.50]the words`), so you can fix a timing or a word there; **show**, **next** and **order** do nothing while the text is timed. LRC's `[offset:…]` is applied; enhanced LRC's word timings are read as whole lines. Get `.lrc` files for released songs from lrclib.net, or make `.srt` ones from the audio with Whisper (speech-to-text).
- **show:** `all lines` (stacked, centred), or `one line at a time`, which shows a single line and moves on each time **next** fires. Blank lines are skipped.
- **next** `0 [0–1]`: wire a trigger in: BPM Clock `beat` (a new line every beat), a Trigger `out` or `pulse` (every 4th beat…), Audio In `onset`, or a MIDI pad. Each rise through 0.5 shows the next line, and after the last it starts again. Dragging the slider past halfway steps it by hand.
- **order:** `in order`, or `random` (a different line each time, never the same one twice in a row).
- **Placement box:** the frame (dashed) with the text's box on it (solid): drag inside to move, drag a **square corner** to resize (keeping its shape), drag the **round handle** above it to rotate; **reset** (top right) puts it back. It sets the sliders below, so wires and MIDI still move them, and each drag is one undo step.
- **size** `1 [0–4]`: text scale (wire level in to make words pump).
- **x / y** `0 [−1–1]`: position, from the left/bottom edge (−1) to the right/top edge (1).
- **rotation** `0 [−0.5–0.5]`: angle in turns (±0.5 = upside down).
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above. Set sat to 0 for white text.

#### Image
PNG, JPEG, WebP, AVIF, BMP, **animated GIF / WebP**, **SVG** (rendered sharp at 2048 px, ideal for stencils), and **image sequences** (a folder of frames).
- **load image** opens a picker that takes a file **or a folder**. You can also drop either one on the node, or on empty canvas for a new Image node. The button shows the name, the frame count, or `⚠ can't read`.
- **Image sequences:** choose a folder and its PNG, JPEG, WebP, AVIF and BMP files play as frames, in number order (`frame_2` comes before `frame_10`, padded or not), looping. Other files in the folder are ignored. Frames are read from disk just ahead of playback (about 24 at a time), so a sequence of any length uses little memory; 1080p PNGs play at 60 fps. If the disk can't keep up, frames are skipped rather than the picture freezing. Exports from After Effects, Blender, TouchDesigner and the like work as they are. Transparency is kept.
- **playback:** `play` (loops at its own pace) or `position` (frozen at the frame **position** points to).
- **position** `0 [0–1]`: in `position` mode, where you are in the animation or sequence: 0 = first frame, 1 = last. Wire a signal in to scrub with the music: bass jumps forward and falls back, an LFO rocks back and forth, a Sequencer steps through frames, a MIDI fader scratches. Sequences decode the frames around the position first, so scrubbing back and forth stays smooth; until a frame is ready, the last one is held.
- **speed** `1 [0–4]`: playback speed for GIFs, animated WebPs and sequences in `play` mode (0 = freeze, 2 = double speed).
- **fps** `30 [1–60]`: frames per second of an image sequence at speed 1 (GIFs carry their own timing and ignore it).
- **fit:** `cover` (fill the frame, cropping), `contain` (whole image, letterboxed), `stretch`.

#### Video In
A video file, a camera, or a screen or app window.
- **source:** `none`, `file`, cameras, and screens. Choose `screen / window…` to list your displays and app windows (that's when macOS asks for Screen Recording permission), then pick one of the `screen: …` entries that appear. The list stays up to date each time you open the menu. The node warns if permission is missing.
- **load file**, or drop a file. **Transport** as on Audio In: scrubber, ⏮ ⏪ ▶/❚❚ ⏹ ⏩, **loop**.
- **playback:** `play` (normal, with the transport) or `position` (files only): the video pauses and its playhead follows **position**.
- **position** `0 [0–1]`: in `position` mode, where in the file to show: 0 = start, 1 = end. Wire a signal in to scrub, as on Image. Switching back to `play` carries on playing from there. While it moves to a new position the last frame stays on screen.
  - **How smooth it is depends on the file.** Video is compressed so most frames only store changes since an earlier *keyframe* (a complete picture), and showing any frame means decoding forward from the keyframe before it. Phone, camera and download files often have keyframes seconds apart; a 4K 60 fps file with one every 4 s updates only about 6 times a second while scrubbing.
  - **For smooth scrubbing, make a copy where every frame is a keyframe** (about 5–10× bigger, but it updates as fast as you can move it, ~100 new frames a second at 1080p in testing). With [ffmpeg](https://ffmpeg.org) (`brew install ffmpeg`):
    ```
    ffmpeg -i clip.mp4 -an -vf scale=1920:-2 -c:v libx264 -crf 20 -g 1 -pix_fmt yuv420p clip_scrub.mp4
    ```
    `-g 15` instead of `-g 1` (a keyframe every 15 frames) is a middle ground: about a quarter of the size and still smooth (~60 frames a second). Scaling a 4K source to 1080p (`scale=1920:-2`) also makes every jump cheaper. An image sequence on the Image node scrubs smoothly too.
  - ProRes and MJPEG files can't be played at all (the video decoder built into the app doesn't support them). Use H.264, H.265/HEVC, VP9 or AV1.
- **speed** `1 [0–4]`: playback rate (files, `play` mode). **fit** as on Image.
- **cut** `0 [0–1]`: autocut (files, `play` mode). Each time it crosses 0.5 going up, the video jumps to a random moment in the file and keeps playing from there: wire Audio In `beat` or a Trigger in for a cut on every beat or every bar. Unlike `position` mode, which holds one frame, the picture keeps moving between cuts. A cut never lands within 3 s of where the video already is (a quarter of the clip for clips under 12 s), so every cut is a visible jump.
  - **skip start** / **skip end** `0 [0–120]` seconds: keep cuts away from the beginning and end, e.g. a title card or credits. Ignored if they leave less than half a second.
  - How fast a cut shows depends on the file, as with scrubbing: it decodes from the keyframe before the new moment. A file with frequent keyframes (`-g 15` above) cuts instantly; one with keyframes seconds apart may hold the last frame for a moment first.
- **Outputs:** `out` plus `brightness` and `motion` (0–1, how much the picture is changing), so video can drive other things.

#### Body Tracking
Finds a person in any picture wired into **src** (usually Video In with a camera or a file) and turns them into signals and a mask. It uses two of Google's MediaPipe models, which ship with the app and run offline: the pose model for the hands and head, and the selfie segmenter for the mask.
- **Outputs:**
  - `out`: the person cut out of **src**, with everything else transparent. Put it over Feedback, or over a different background with Blend.
  - `mask`: the person in white on transparent, for Blend (mode *mask*) or anything that takes an image.
  - `left hand x / y`, `right hand x / y`, `head x / y`: where they are, 0–1. x runs left → right across the picture and y bottom → top, so raising a hand raises its y. Left and right are the person's own hands, so with an unmirrored camera facing you, your left hand appears on the right of the picture.
  - `present`: 1 while someone is in view, 0 when not. When the person leaves, the positions hold their last place.
- **show points:** draws a ring on `out` at each tracked point: left hand cyan, right hand magenta, head yellow. The rings use the smoothed positions, so they show exactly what the signals send. Turn it off for the show.
- **smoothing** `0.1 [0–1]`: steadies the positions. 0 follows every jitter; 1 glides about a third of a second behind.
- **feather** `0.3 [0–1]`: the mask's edge, from crisp (0) to soft (1). The edge is snapped to the picture's own edges, so a thin arm against the sky doesn't carry a band of sky with it.
- **steady** `0.5 [0–1]`: calms the shimmer along the mask's edge. Only small flickers are smoothed: when someone moves, the mask follows straight away. 0 takes each frame as it comes.
- One person at a time for the hands and head (the most prominent). The mask finds everyone in view. It works on a 384-pixel-wide copy of the picture in the background, about 30 times a second, so it doesn't slow rendering. The mask takes a moment to work out, so `out` shows the frame the mask was made from, a frame or two behind the live picture: that way a moving person and their mask always line up. The signals trail by the same amount.

#### Gradient
Backgrounds, fills and masks.
- **mode:** linear, radial, angular, diamond, solid (colour A only).
- Two colours: **hueA / satA / brightA** and **hueB / satB / brightB** (red/green/blue in rgb mode).
- **angle**, **offset**, **speed** (scrolls the gradient), **repeat** (repeats ping-pong, no seams), **alpha**.

#### Noise field
Animated texture.
- **mode:** fbm (cloudy), ridged (sharp ridges), cells (Voronoi bubbles), plasma, turbulence.
- **scale** `3 [0.2–20]`: how zoomed out the pattern is (bigger = more, smaller blobs).
- **speed** `0.2 [0–3]`: how fast it drifts and morphs.
- **detail** `4 [1–8]`: layers of finer noise stacked on top (octaves). 1 = soft blobs, 8 = crisp, rocky detail. Not used by cells and plasma.
- **contrast** `1 [0.2–4]`: pushes the pattern towards black and full colour; high values give hard-edged islands.
- **spread** `0.3 [0–1]`: how far the hue shifts between the dark and bright parts. 0 = one colour, 1 = a full rainbow.
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above. Dark parts of the pattern fade to black (or to transparent with alpha below 1).

#### Oscilloscope XY
Left vs right channel drawn as a line (Lissajous figures). Stereo sounds make shapes, and mono gives a diagonal line.
- **mode:** `xy` (left = horizontal, right = vertical), `mid / side` (rotated 45° so mono is a vertical line: the classic scope view), `polar` (the left channel's waveform wrapped around a circle).
- **size** `0.8 [0.1–2]`: how big the figure is for a given loudness.
- **thickness** `3 [1–20]`: line width in px at 1080p.
- **beam** `0 [0–1]`: brightness follows the beam's speed, like a real oscilloscope. A real beam spends the same time on every sample, so fast moves leave a faint line and the jumps between shapes all but vanish. 0 = an even line; 1 = full effect.
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above.
- **Input:** `spectrum` from Audio In (unwired: silent). It draws the last 1,024 samples of each channel at full precision (about 21 ms at 48 kHz).
- **Oscilloscope music** (tracks made to draw pictures on a scope, with left = x and right = y): load the track into Audio In, wire it in, set **mode** `xy` and **beam** to about 1. The picture appears, without the lines that jump between its parts.
- Put **Glow** after it for a neon trace (thickness 4–8 glows best), or **Trails** for phosphor persistence.

#### Curve
Line figures drawn as an oscilloscope beam: mathematical curves, or the paths of an SVG file, with the look of oscilloscope music (a picture drawn by sound) while any music plays.
- **Input `spectrum`** (optional): wire Audio In's `spectrum` here and the music shakes the line, like oscilloscope music. The live waveform (the last ~21 ms) is laid along the figure and pushes each point out from the line: bass bends it in slow waves, highs fuzz it, silence leaves it clean. Any audio works: music, a mic, a DJ feed.
- **audio** `0.3 [0–1]`: how hard the sound shakes the line (0 = not at all, even when wired).
- **shape:**
  - `lissajous`: x = sin(a·t + phase), y = sin(b·t). Whole-number a and b close the figure (3:2, 5:4…); the phase turns it.
  - `rose`: petals, ratio a / b (3/1 = 3 petals, 2/1 = 4, 5/2 = 5 doubled).
  - `spirograph`: a wheel of size **b** rolling inside a ring of size **a**, with the pen **c** out from the wheel's centre.
  - `harmonograph`: two slightly detuned pendulums per axis at frequencies **a** and **b**, dying away at rate **c**: the classic swirling pen-on-paper machine.
  - `superformula`: **a** = symmetry (number of points), **b** = pinch (low = spiky), **c** = roundness.
  - `spiral`: **a** turns, with a wobble of frequency **b** and amount **c**.
  - `lorenz`, `aizawa`, `thomas`, `halvorsen`, `rössler`, `chen`, `dadras`, `sprott`: **strange attractors**, the endless never-repeating path of a chaotic system, drawn in 3D and seen slightly from above. **a / b / c** at their defaults (3 / 2 / 0.5) give each one's classic shape; moving them changes its constants (the node shows which), and too far can collapse it to a loop or a point. **phase** and **drift** turn it round in 3D. Lorenz is the butterfly; Aizawa a cored sphere; Thomas a tangle of loops; Halvorsen a three-bladed propeller; Rössler a flat spiral that flicks up into a fin; Chen a denser, twisted butterfly; Dadras a pair of interlocked wings; Sprott a coil threaded through looping ribbons.
  - `text`: the outlines of the words in the **text** box, in the **font** chosen, traced left to right (type `\n` for a new line). Any font installed on the Mac works: Impact, Helvetica Neue, Georgia… (thick, bold fonts trace best).
  - `svg`: the outlines of an SVG file, traced in the order they're drawn in the file.
- **mode:** `line` (the figure as above) or `epicycles`: the figure redrawn by a chain of turning circles, each one riding on the rim of the one before, biggest first. It's the figure's Fourier series: every closed line is a sum of circles turning at whole-number speeds. The tip of the last arm draws the line, so a few circles give a soft blob of the shape and more sharpen it. Works with every shape, best with `text` and `svg`.
  - **circles** `60 [1–2048]`: how many circles. Wire an LFO in to watch the figure come into focus and melt away. Detailed SVGs and text want a few hundred or more; around 1000 is close to the original. The jumps between separate parts are drawn as travel lines, dimmed by **beam** like line mode's jumps.
  - **rings** `0.4 [0–1]`: brightness of the circles and arms (0 = only the drawn line).
  - **trace** sets how many times a second the tip goes round (0 = a slow 0.1), and **tail** how much of its trail stays lit, fading behind it (1 = the whole figure). **draw** and **beam** aren't used.
  - Separate shapes (letters, the parts of an SVG) are joined into one line, so the tip sweeps across between them.
- **text**, **font**: the words and font for the `text` shape.
- **load svg:** picks an SVG (or drop an `.svg` onto the node). Paths, lines, polylines, polygons, rectangles, circles and ellipses are traced; text, fills and images are ignored, so convert text to outlines first (*Object to Path* in Inkscape, *Create Outlines* in Illustrator). The drawing is centred and scaled to fit, keeping its proportions.
- **a / b / c** `3 / 2 [0–16]`, `0.5 [0–1]`: the shape's numbers (the node shows what they mean for the current shape). In-between values morph smoothly: wire an LFO into **b** to watch a figure unfold.
- **phase** `0 [0–1]` and **drift** `0.05 [−1–1]` (turns per second): animate the figure: the Lissajous phase, or the pattern's rotation for rose, spirograph, superformula and spiral. For an SVG, phase moves where along the drawing the beam starts.
- **draw** `1 [0–1]`: how much of the figure is drawn, from its start. Sweep it from 0 to 1 (an LFO in saw, or a Map'd beat) to "write" the figure on.
- **trace** `0 [0–20]` (times round per second) and **tail** `1 [0.02–1]`: a beam head running round the figure, lighting it as it goes. **tail** is how much of the figure stays lit behind the head (1 = all of it, fading). 0 trace = the whole figure, steady. Slow (0.3–1) looks like drawing; fast (10+) flickers like a real scope.
- **beam** `0.6 [0–1]`: as on Oscilloscope XY. Fast parts of the figure are fainter, and for an SVG the jumps between separate shapes disappear.
- **wobble** `0 [0–1]`: jitter, like a noisy scope. Wire `level` or `high` in to fizz with the music.
- **size** `0.8 [0.1–2]`, **rotation** `0 [0–1]` (turns), **spin** `0 [−1–1]` (turns per second), **thickness** `3 [1–20]` (px at 1080p).
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above.
- For the phosphor look: **Glow** after it (thickness 4–8), and **Trails** for persistence.

#### Fractal
The Julia and Mandelbrot sets (and the burning ship), smoothly coloured, zoomable and audio-reactive.
- **mode:** `julia` (a different shape for every **cx / cy**), `mandelbrot` (the map of all Julia sets), `burning ship` (a ship-like cousin; it hangs upside down, so y below 0 looks best).
- **zoom** `0 [0–14]`: magnification in doublings (each step = 2× closer; 10 = 1,024×). Past about 14 the detail breaks into blocks (the GPU's number precision runs out).
- **x / y** `0 [−2–2]`: where you're looking. Mandelbrot is centred on its body at 0 / 0; famous spots to zoom into: x −0.75, y 0.1 (seahorse valley), x −1.77, y 0 (the mini-Mandelbrot on the spike).
- **cx / cy** `−0.8 / 0.156 [−1.5–1.5]`: the Julia constant, the one number that sets its whole shape. Values near the Mandelbrot set's edge give the richest shapes; wire `bass` or an LFO into **cx** and the shape breathes. Not used by mandelbrot or burning ship.
- **iterations** `120 [16–500]`: how much detail (more = finer filaments at high zoom, slower).
- **spread** `1 [0–4]`: how fast the colour cycles out from the set's edge. **speed** `0.05 [−1–1]`: colour cycling over time.
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above. Inside the set is transparent.

#### Cellular
Living patterns, simulated on the GPU: Conway's Game of Life, or reaction-diffusion (two chemicals spreading and reacting into coral, worms and spots).
- **mode:** `life` (cells live or die by their neighbours: square pixels with fading trails) or `reaction-diffusion` (smooth, organic labyrinths that slowly grow and shift).
- **cell** `4 [1–16]`: cell size in px (smaller = finer and more of them; the simulation restarts when it changes).
- **speed** `1 [0–4]`: life: ×15 generations per second; reaction-diffusion: ×10 steps per frame.
- **chaos** `0.1 [0–1]`: random new life (single cells, or drops of chemical) so it never dies out or freezes. Wire `level` or `onset` in for patterns that boil with the music.
- **reseed** `0 [0–1]`: a burst of new life each time it rises through 0.5 (wire `beat`).
- **feed** `0.037 [0.01–0.1]` / **kill** `0.06 [0.045–0.07]` (reaction-diffusion only): the recipe. 0.037 / 0.06 = labyrinth; 0.055 / 0.062 = coral; 0.0367 / 0.0649 = dividing spots; 0.03 / 0.055 = waves. Small changes make big differences.
- **spread** `0.3 [0–1]`: hue change with a cell's age (life) or the chemical's strength.
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above.
- **Input `seed`** (optional): wherever this image is bright, cells are kept alive (life) or chemical keeps flowing (reaction-diffusion). Wire a Text or Shape in and patterns grow out of the letters.

#### Tunnel
The classic VJ tunnel: a patterned wall rushing towards you, vanishing into the distance.
- **style:** `rings`, `lines` (running along the tunnel), `grid`, `dots`, or `truchet` (tiles of quarter-circle arcs, flipped at random: endless winding paths).
- **shape:** `round`, `square` or `hexagon`.
- **speed** `0.5 [−3–3]`: how fast you fly (negative = backwards). Wire `bass` in to surge on the drops; it speeds up smoothly, never jumps.
- **density** `3 [0.5–12]`: rings (or tiles) along the length. **segments** `12 [3–48]`: tiles round the wall.
- **thickness** `0.25 [0.02–0.9]`: line / dot / arc width.
- **twist** `0 [−2–2]`: corkscrews the pattern with depth. **bend** `0.3 [0–1]`: the far end wanders, as if the tunnel curves.
- **fog** `0.5 [0–1]`: how quickly the far end fades to black. **spread** `0.1 [0–0.5]`: hue change from ring to ring (0 = one colour).
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above.
- **Input `map`** (optional): an image on the walls instead of the colour, mirrored round the tunnel so its edges meet without a seam. The style still cuts the pattern (use thickness 0.9 for nearly solid walls).
- The background between the pattern is transparent.

#### Dive
Flying through endless 3D structures (ray-marched, like the demoscene).
- **world:** `menger` (the Menger sponge: square holes inside square holes, forever), `pipes` (a 3D grid of pipes), `lattice` (square beams), `gyroid` (a curved, perforated lattice), `apollonian` (spheres packed inside spheres).
- **speed** `0.5 [−3–3]`: how fast you fly; wire `bass` in to surge. The camera always flies down a clear corridor, so it never hits a wall.
- **turn** `0.05 [−1–1]`: slow roll, turns per second.
- **shape** `0.5 [0–1]`: changes each world: the sponge's hole size, pipe and beam thickness, the gyroid's scale, how the spheres pack.
- **fog** `0.4 [0–1]`: how quickly the distance fades out. **glow** `0.3 [0–1]`: a halo where the view skims past surfaces.
- **spread** `0.3 [0–1]`: colour change with depth and surface direction.
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above.
- It renders every pixel by stepping a ray through the world, one of the heaviest nodes: watch the fps at 4K.

#### Metaballs
Blobs that melt together when they meet and pull apart into droplets.
- **mode:** `2d` (flat shapes) or `3d` (glossy, lit spheres floating in space that bulge into each other like a lava lamp; the background stays transparent).
- **count** `6 [2–12]`, **size** `0.28 [0.05–1]` (wire `bass` in to swell them), **speed** `0.4 [0–3]`.
- **style** (2d): `solid` or `outline` (a line along the edge).
- **soft** `0.15 [0–1]`: 2d: edge softness (outline: line width). 3d: how gooey they are: how far apart two blobs start to bulge towards each other.
- **shine** `0.6 [0–1]` (3d): the glossy highlight and the coloured glow round the edges.
- **spread** `0.3 [0–1]`: each blob gets its own colour, this far apart round the wheel; where blobs melt, their colours blend.
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above.

#### Caustics
The moving web of light on the floor of a swimming pool.
- **look:** `light only` (just the bright web, transparent elsewhere, to lay over anything) or `water` (over a deep version of the colour).
- **scale** `4 [1–20]`: cell size. **speed** `0.5 [0–3]`. **sharpness** `0.6 [0–1]`: soft glow to thin bright lines. **warp** `0.5 [0–1]`: how wobbly the web is.
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above.

#### Aurora
Northern-light curtains: bright along a wavy lower edge, fading upwards, streaked with vertical rays.
- **curtains** `3 [1–6]`, **height** `0.5 [0.1–1]` (how far up they glow), **speed** `0.3 [0–2]`, **rays** `0.5 [0–1]` (streakiness).
- **spread** `0.25 [0–1]`: colour change with height (green at the edge to purple at the top with the default hue 0.38).
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above. Transparent where dark: lay it over a night sky.

#### Chladni
The sand figures on a vibrating metal plate: sand gathers on the lines that stay still.
- **n** `3 [1–12]`, **m** `5 [1–12]`: the plate's two vibration numbers; together they pick the figure. In-between values morph smoothly, so wire an LFO in, or Audio In `pitch` for a figure per note.
- **kind:** `minus` or `plus`: the two families of figures.
- **width** `0.06 [0.01–0.3]`: line width. **grain** `0.4 [0–1]`: sandy speckle. **zoom** `1 [0.3–3]`: the plate fills the height at 1 and repeats beyond.
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above.

#### Interference
Ripples spreading from several points, adding up where crests meet and cancelling where a crest meets a trough.
- **sources** `3 [2–8]`, set round a circle of **radius** `0.5 [0–1.5]` that turns with **spin** `0.05 [−1–1]`.
- **wavelength** `0.08 [0.01–0.5]`, **speed** `1 [0–5]`.
- **look:** `smooth` (glowing crests, sharpened by **contrast** `1 [0.2–4]`) or `bands` (hard black-and-colour stripes).
- **spread** `0.3 [0–1]`: crests and troughs in different colours. **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above.

#### Moire
Two fine patterns laid over each other: where they drift in and out of step, large ghostly waves appear.
- **pattern:** `rings`, `lines` or `dots`. **fineness** `40 [10–200]`: lines per unit (above ~100 the screen's own pixels join in).
- **offset** `0.2 [0–1]`: how far the two copies drift apart. **angle** `0.02 [−0.5–0.5]`: the second copy's tilt (small angles give the biggest waves). **speed** `0.2 [0–2]`.
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above.

#### Lightning
Jagged electric bolts with forks, glowing white-hot at the core.
- **rate** `8 [0–30]`: new bolts per second (a crackling arc). 0 = only on **trigger**.
- **trigger** `0 [0–1]`: strikes a new bolt with a bright flash that fades, each time it rises through 0.5. Wire Audio In `beat` or a Band `hit` in (with rate 0 for strikes only on the hits).
- **bolts** `3 [1–6]`: the main bolt plus forks. **jitter** `0.35 [0–1]`: how jagged.
- **angle** `0.5 [0–1]`: direction (0.5 = top to bottom, 0 = across). **span** `2.2 [0.2–3.5]`: length.
- **width** `2 [0.5–10]`: core thickness in px at 1080p. **glow** `0.5 [0–1]`: the halo.
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above. Transparent round the bolts.

#### Laser room
Laser beams sweeping through haze, reacting to the music.
- **origin:** `bottom` or `top` (a row of emitters along the edge), `centre` (a fan all round), `sides` (from the left and right edges, alternating).
- **pattern:** how the beams move:
  - `sweep`: each beam on its own timer;
  - `scan`: all tilting together, parallel;
  - `fan`: opening and closing from one point;
  - `cross`: neighbours scissoring past each other;
  - `chase`: one beam at a time running along the row.
- **beams** `6 [2–16]`, **sweep** `0.4 [0–1]` (how far they swing), **speed** `0.5 [0–3]`. Wire bass into speed and the beams speed up with it, smoothly.
- **Input `spectrum`:** wire Audio In's `spectrum` in and each beam follows its own frequency band, bass at one end of the row and treble at the other, flaring brighter and wider with it. **react** `1 [0–3]` sets how much. Unwired, every beam stays at full strength.
- **trigger** `[0–1]`: wire a beat, a Band `hit` or a Trigger in. **action** is what each hit does:
  - `flash`: all beams fire brighter;
  - `chase`: the next beam lights, the rest dim;
  - `jump`: the beams snap to new angles;
  - `fan burst`: they spread wide, then settle;
  - `strobe`: a short burst of blinks.
- **lit** `1 [0–1]`: the share of beams switched on, from the centre outwards. Wire **level** in and the room builds with the track: a few beams in quiet parts, all of them when it drops.
- **width** `2 [0.5–10]`: beam thickness in px at 1080p. **haze** `0.4 [0–1]`: the smoky glow round each beam; wire level in and the smoke thickens on loud parts. **dust** `0 [0–1]`: specks drifting through the haze, lit where a beam passes.
- **spread** `0.15 [0–1]`: each beam a different colour. **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above.

#### Ferrofluid
A glossy black liquid-metal blob that grows spikes with the music, like magnetic fluid next to a speaker.
- **Input `spectrum`:** wire Audio In's `spectrum` in. Each spike listens to its own frequency band (mostly the lows, so kicks make the big ones). Unwired, the spikes breathe slowly.
- **spikes** `0.25 [0–1]`: resting spike height. **react** `1 [0–3]`: how much the music lifts them.
- **density** `6 [2–14]`: spikes round the ball (more = finer bristles). **sharpness** `0.5 [0–1]`: broad cones to needle points.
- **size** `0.6 [0.2–1.2]`, **spin** `0.1 [−1–1]`, **shine** `0.7 [0–1]` (how glossy).
- **hue / sat / bright / alpha**, **colour** hsb/rgb: the colour of the light it reflects; the body stays black. Transparent round it.
- Ray-marched in small careful steps (tall spikes need them): one of the heavier sources.

#### Phyllotaxis
Dots packed the way a sunflower packs its seeds: each one a fixed angle round from the last and a little further out. At the golden angle (137.508°) they fill the disc evenly in interlocking spirals; nudge the angle and they break into spokes, arms and spirals within spirals.
- **count** `800 [10–4000]`: how many dots. The disc stays the same size, so more dots pack tighter (lower **dots** to match).
- **angle** `137.508 [120–160]` (degrees): the turn between one dot and the next. Wire a slow LFO in (a degree or two either side) for the classic morphing patterns.
- **sweep** `0 [−1–1]` (degrees per second): drifts the angle on its own; the drift adds up, so leave it low.
- **size** `0.9 [0.1–2]`: radius of the disc. **dots** `12 [1–60]`: dot size (px at 1080p). Wire `level` into **dots** to make it pulse.
- **ripple** `0 [0–1]`: a ring of swollen dots rolling outwards. Wire `beat` in for a ring on every kick.
- **spin** `0.05 [−1–1]` (turns per second).
- **spread** `0.4 [0–1]`: how far the hue moves from the centre to the edge (hsb only; in rgb mode every dot is the one colour).
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above.

#### Spectrogram
Frequency over time (low frequencies on the left, newest at the top or front).
- **mode:** `2d waterfall` or `3d terrain`.
Frequencies are spread so the bass gets more room than the treble. Each frame adds a new row and the oldest of the 128 rows scrolls off.
- **height** `0.6 [0–2]`: how tall loud frequencies stand in `3d terrain` (not used in 2d).
- **spread** `0.5 [0–1]`: how far the hue shifts from quiet to loud. 0 = one colour, 1 = a full rainbow.
- **tilt** `0.35 [0–0.5]`: the 3D camera's angle, from straight on (0) to looking down on the landscape (0.5).
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above. Brightness also follows loudness, so silence is black.
- **distance**, **stereo**, **eyeSep**: see *3D camera* above (3d terrain mode).
- **Input:** `spectrum` from Audio In (unwired: silent).

#### Custom shader
Write your own GLSL.
- Paste a **Shadertoy-style** `mainImage(out vec4 fragColor, in vec2 fragCoord)`, which has `iTime`, `iResolution`, `iChannel0` and `iChannel1`. Or write a plain `main()` using `vUv` and `gl_FragColor`.
- **Every `uniform float name; // min..max = default` line becomes a slider** with an input of the same name, so you can wire audio straight into your shader. Without the comment, the range is 0–1. The sliders change whenever you change those lines: the starter code's **speed** `1 [0–3]` (animation speed), **zoom** `3 [0.5–8]` (pattern scale) and **glow** `1 [0–2]` (brightness) are just its own uniforms, not fixed controls.
- **Inputs** `iChannel0` and `iChannel1` take images.
- The code applies when you click away, or with ⌘/Ctrl+Enter.
- **status** shows `✓ compiled` or the compiler's error; a red dot means it isn't drawing until fixed.

#### ISF shader
Runs **ISF** files (`.fs`, the Interactive Shader Format of isf.video), the shader format VDMX, Resolume, MadMapper and many others share, so the hundreds of free ISF effects, generators and transitions online work here. Vidvox's own collection (github.com/Vidvox/ISF-Files) is a good start: 307 of its 327 files run.
- **load ISF file** (or drop a `.fs` file on the canvas, or onto this node to swap it): the node takes the file's name, and its **inputs become controls**: a number becomes a slider (wireable, like every slider), a list a dropdown, an on/off a 0–1 switch, a colour four sliders (`r g b a`), a point two (`x y`), an *event* a 0–1 slider that fires on each rise (wire a beat in), and an **image** a picture input of the same name (effects call theirs `inputImage`; the 68 transitions in Vidvox's set take `startImage`, `endImage` and a `progress` slider: wire an LFO or a Trigger into progress). Audio inputs follow the last Audio In (spectrum or waveform).
- A file's **multiple passes** and **persistent buffers** (feedback, trails, simulations) work, as do the images it brings along (they must sit next to the `.fs` file) and a vertex shader of the same name (`.vs`).
- The code is saved in the scene, so the file isn't needed afterwards. **status** shows the file's description and credit, or the compiler's error (red dot: not drawing).
- **What doesn't run:** files written for desktop OpenGL that mix whole numbers and decimals (`if (x > 0)` with x a decimal), which WebGL refuses; about 3% of Vidvox's set.

#### Code rain
Columns of glyphs falling down the screen, each with a bright, near-white head and a trail that fades behind it, the glyphs flickering as they change.
- **glyphs:** `katakana` (mirrored half-width kana, digits and symbols: the classic look), `letters`, `digits`, `binary`, `hex`. **font**: as Text.
- **size** `0.04 [0.01–0.2]`: glyph height as a part of the frame height (0.04 = 25 rows).
- **speed** `1 [0–4]`: how fast they fall (each column at its own pace around that). Wire bass or a Map'd level in to rush it on loud parts.
- **trail** `0.4 [0.05–1]`: trail length as a part of the frame height (each column varies).
- **density** `0.7 [0–1]`: how many columns are falling (each has up to two drops).
- **flicker** `2 [0–20]`: how often the glyphs change.
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above (green by default).

### 3D

Both 3D nodes have the camera controls **distance**, **stereo** and **eyeSep** (see *3D camera* above) and the colour sliders (see *Colour*). They render on a transparent background (see Output **bg**).

#### 3D Object
- **shape:**
  - **Solids:** sphere, box, torus, knot, icosahedron, plane, geosphere (best for displace), tetrahedron, octahedron, dodecahedron, cone, cylinder, capsule, spring, star.
  - **Parametric:** starburst, urchin, supershape.
  - **model:** your own 3D model file, or an SVG drawing extruded into 3D (below).
- **load model:** opens a **glTF / GLB**, **OBJ**, **STL** or **SVG** file (or drop one on the node; a model on empty canvas makes a new 3D Object, an SVG makes an Image) and switches shape to `model`. The button shows the file and its triangle count, or `⚠ can't read`. The path is saved with the scene and the model reloads when you open it.
  - Every mesh in the file is merged into one, centred and scaled to the same size as the built-in shapes. Everything else then works on it: copies and layouts, bands, size, spin, displace, the three materials, colour, and a wired `map` image (using the model's own texture coordinates).
  - **The model's colour texture is used** (the button says `textured`): a glTF / GLB material's own texture, an OBJ's `.mtl` colour map (`map_Kd`), or else an image beside the model whose name says it's the colour map (`BaseColor`, `Albedo`, `Diffuse`), as texture packs ship them. Exported `.mtl` files often point at the exporter's own drive or are named differently from the `.obj`; the same file names in the model's folder are tried too. A wired `map` image replaces it. A model with no texture takes the node's colour.
  - Other material settings, extra textures (normal, roughness, metallic, height) and animation aren't used, and only one texture is used for the whole model.
  - **displace** moves vertices, so it needs a detailed (high-polygon) model; a low-poly model's faces split apart.
  - A `.gltf` with separate `.bin` or texture files finds them in the same folder. Draco- or meshopt-compressed glTF files aren't supported: re-export without compression, or use GLB.
  - Very detailed models (millions of triangles) times many copies can slow things down; keep copies low for big models.
- **SVG (logos, lettering):** each filled shape becomes its own 3D piece, so a logo's letters can move on their own. The button shows how many shapes it found. Loading one sets **displace** to 0, for crisp flat faces.
  - Up to 60 pieces: a drawing with more keeps its 60 biggest shapes (the button says `60 biggest of N`). Holes (the inside of an O) are kept.
  - Fills only: strokes (lines with no fill) are skipped, and the drawing's own colours and gradients aren't used; it takes the node's colour, or a wired `map` image laid over the front like a print. Convert text to outlines (paths) before exporting.
  - **depth** `0.2 [0.02–1]`: how thick the pieces are (1 = about half the drawing's height).
  - **dance** `0 [0–1]`: each piece sways, tilts and bobs on its own timing. **scatter** `0 [0–2]`: the pieces fly apart, outwards and to different depths; 0 is the drawing as it is. Wire a beat or a Trigger into either to make the logo burst apart and come back together on the music.
  - These three do nothing for other shapes. The `surface` output shows the pieces where they sit, without dance or scatter.
- **material:** `shaded`, `normals` (rainbow by surface direction), `wireframe`, `depth` (grey by distance: white nearest, black furthest; colour and lighting ignored). Use `depth` to feed a Stereogram, Displace or anything else that reads brightness as depth: shading would read as bumps.
- **size** `1 [0.1–3]`: scale of the object (of each copy, when repeated). Wire bass in to make it pump.
- **spinX / spinY / spinZ** `0 [−2–2]`: turns per second around each axis (X tumbles forwards, Y turns like a turntable, Z rolls like a wheel facing you). Negative spins the other way; 0 stops it where it is.
- **reset turn:** puts the object back face-on (how it starts), whatever spin has turned it to. With spin still on it starts turning again from there.
- **displace** `0.2 [0–2]`: how far a noise pattern pushes the surface in and out. **detail** `2 [0.5–8]`: how fine that pattern is (low = big lumps, high = small bumps).
- **Parametric shapes only:**
  - **points** `12 [2–64]`: number of spikes (supershape: symmetry).
  - **sharpness** `0.6`: fat lobes at 0 → needles at 1.
  - **length** `0.8 [0–2]`: spike length (supershape: bulge).
  - **points2** `0 [0–32]` (supershape): the symmetry from top to bottom, separate from **points** round the middle (0 = the same). 7 / 3, 5 / 2, 8 / 4 give stars, flowers and crystals.
  - **skew** `0 [−1–1]` (supershape): makes each lobe lopsided, one side fuller than the other.
  - Sharpness near 1 with length above 1 gives thin fins and crystals; near 0, soft pebbles. Wire audio in to morph them live.
- **Repeat:**
  - **copies** `1 [1–400]`: how many of the object to draw (cheap: they're drawn in one go).
  - **layout:** `grid` (a flat square-ish grid), `ring` (a circle), `line`, `cube` (a 3D block), `sphere` (spread over a ball), `random` (scattered in a cloud).
  - **spacing** `1.5 [0.1–5]`: roughly the distance between neighbouring copies.
  - **size** scales each copy, not the layout; spin turns the whole group.
- **bands** `0 [0–3]`: each copy grows with its own frequency band, bass → treble across the copies (the first copy follows the bass). A copy's size is multiplied by 1 + bands × its band's loudness, so at 1 a loud band doubles its copy, at 3 it grows ×4. Wire Audio In `spectrum` into the `spectrum` input; unwired, nothing moves. It's meant for many copies: a single copy follows one band around 5 kHz, so for one object wire Audio In `bass` (through a Map) into size instead.
- **Input `map`:** an image wrapped around the object, over its colour. Transparent parts of a PNG or SVG show the colour.
- **hue / sat / bright / alpha**, **colour** hsb/rgb: the object's colour (see *Colour* above). The `normals` material ignores it.
- **Output `surface`:** the object's shape as points, for Particles (wire it into Particles' `surface` and pick its `3D Object` shape). It follows everything that reshapes the object: shape, model, points, sharpness, length, points2, skew, displace, size and spin. Copies, layout and bands aren't included: it's the one object. The work is only done while it's wired.
- **distance**, **stereo**, **eyeSep**: see *3D camera* above.

#### Particles
Thousands of glowing points.
- **mode:** `3d` or `2d`.
- **shape:**
  - `sphere` (burst outward), `fountain`, `vortex`;
  - `rain`: falls through a wide column;
  - `warp`: a tunnel of stars rushing at the camera (spin turns the tunnel);
  - `galaxy`: three spiral arms, tilted towards you, slowly falling inwards;
  - `helix`: a double helix, particles creeping up the strands;
  - `fireworks`: six shells, each bursting at a random spot and drooping, on a steady timer set by **speed**, or one per pulse with **trigger** wired. Random colours in hsb mode, with **hue** shifting the whole set; in rgb mode they're all one colour; with a map wired they take its colours;
  - `swarm`: a churning cloud, each particle looping its own path;
  - `bubbles`: rising from below with a wobble, each its own size, drawn as a thin rim with a highlight; they fade in at the bottom and pop near the top. They're bigger than other particles, so a few hundred to a couple of thousand is plenty;
  - `confetti`: paper rectangles in random colours (hsb) that sway, spin and flip edge-on as they fall. They're drawn over each other like paper, not added like light. With **trigger** wired, each pulse shoots a cloud of them out of the centre to flutter down;
  - `sparks`: hot sparks thrown up out of a spot below the middle, falling and bouncing off a floor at the bottom of the frame, white-hot when new and cooling to the colour, each with a short trail. With **trigger** wired, each pulse throws a burst from a random spot. A few thousand is plenty (each spark is six particles: itself and its trail);
  - `spectrum`: a ring of emitters, bass at the bottom and treble at the top (mirrored left and right), each spraying out by its own band's level. Each particle keeps the level of the moment it left, so a kick rolls out as a ring and quiet bands send nothing. Wire Audio In `spectrum` into the `spectrum` input (unwired, it follows the last Audio In). Best in `2d` with 20,000+ particles at size 3–5;
  - `flow`: particles carried by a slowly churning 3D current (curl noise), so they stream in swirls and sheets without bunching up. This one is simulated: each particle remembers where it is and moves on from there every frame, living a few seconds before being reborn somewhere in the cloud. **speed** is how fast the current flows; pair with **trails**;
  - `boids`: a flock. Each particle steers by the others within reach: keeping a little apart, turning to match their heading and drifting towards their middle, so they gather into murmurations that sweep, fold and split, with a slow wandering lead so the flock never settles. They turn back when they stray too far out. **flock** sets how tightly they school, **predator** sends a hunter through them or pulls them to a spot, and each **trigger** pulse bursts every bunch apart before they gather again (see below). Simulated on the graphics card; it starts afresh each time you pick it. **speed** is how fast they fly, **spread** scales the flock, **burst** blows it outwards (wire Audio In `beat`). In `2d` they flock flat. Up to about 2,000 each one sees the whole flock every frame; above that each sees a different random part of it each frame, so very large flocks are looser. 1,000–5,000 at size 4–8 with some **trails** read best;
  - `model`: a 3D model (glTF / GLB / OBJ / STL, chosen with **load model** or dropped on the node) as a cloud of dust covering its surface. On each **trigger** pulse it blows apart, out along its surfaces with a little scatter, then pulls back together over **reform** seconds. **burst** pushes it apart live as well (wire a Map'd `level` for a breathing model). Nothing shows until a model is loaded. 20,000–50,000 particles at size 3–5 read best;
  - `3D Object`: like `model`, but the dust covers whatever 3D Object is wired into the `surface` input, live: its spikes, supershape, displacement and spin all show, so wire audio into the 3D Object and the cloud morphs with it. **trigger**, **reform** and **burst** blow it apart as for `model`. Nothing shows until a 3D Object is wired, and it only runs the 3D Object while this shape is picked;
  - `map (alpha)`: spawn on the solid parts of the wired image, e.g. a transparent SVG stencil;
  - `map (bright)`: spawn on its bright parts, taking their colours.
Each particle is born at the centre (or on the map), travels out over its life while shrinking and fading, then is reborn. Nothing is simulated (except `flow` and `boids`, on the graphics card), so 50,000 particles are as smooth as 500.
- **count** `5000 [100–50000]`: how many particles.
- **speed** `0.3 [0–3]`: how fast particles live and die (higher = shorter lives, faster flow).
- **spread** `1 [0–4]`: how far they travel before they fade (the size of the cloud).
- **burst** `0 [0–3]`: multiplies the distance travelled by 1 + burst. Wire Audio In `beat` in and the whole cloud jumps outwards on every hit, then falls back as the beat fades.
- **size** `10 [0.5–40]`: point size (bigger up close in 3d mode).
- **spin** `0.1 [−2–2]`: turns per second around the vertical axis (warp, and `boids` in 2d: around the middle of the picture; not used by the map shapes).
- **trails** `0 [0–0.98]`: leaves a fading trail behind every particle (0 = none). How much of the last frame stays each frame: 0.8 is a short smear, 0.95 long streaks. Works with every shape; `flow` and `sparks` look best. The Trails effect after the node does the same with more control.
- **reform** `1.5 [0.1–6]` (seconds): `model` only: how long the model takes to blow apart and pull back together after a trigger. It's out in the first fifth of that time and eases back over the rest.
- **flock** `0.5 [0–1]`: `boids` only: 0 is a loose drifting crowd that barely follows one another, 1 is close-packed schools that turn as one.
- **predator** `0 [−1–1]`: `boids` only. Above 0, a hunter they flee: the flock tears open around it and closes behind. Below 0, a lure that pulls them in to swarm round it. 0 is off. It's invisible; you see it by the hole or the swarm.
- **pred x**, **pred y** `0 [−1–1]`: where the predator is. Left at 0 (and unwired), it wanders through the flock on its own; move or wire either and it stays where they put it (−1–1 is the flock's reach; in 2d, x 1 is right, y 1 is up). To sweep it side to side, set **pred x** to −1 and wire an LFO in.
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above. The hue shifts a little as each particle ages.
- **distance**, **stereo**, **eyeSep**: see *3D camera* above (3d mode).
- **Input `map`:** colours particles from an image, or provides the spawn stencil for the map shapes.
- **Input `spectrum`:** Audio In's `spectrum`, for the `spectrum` shape.
- **Input `surface`:** a 3D Object's `surface`, for the `3D Object` shape.
- **Input `trigger`:** `fireworks`, `confetti`, `sparks`, `model` and `3D Object`. Wire a beat, a Band `hit`, a BPM Clock `beat` or a MIDI gate and each pulse (each rise through 0.5) fires once.
  - `fireworks`: launches the next shell, up to six in the air, instead of the steady timer. Nothing shows until the first pulse. A shell lasts about 1.7 s at speed 0.3; raise **speed** for shorter ones.
  - `confetti` and `sparks`: each pulse fires a burst (up to six at once), instead of the steady stream. Nothing shows until the first pulse.
  - `model` and `3D Object`: blows it apart (see **reform**). A pulse while it's still reforming starts a fresh blast.
  - The other shapes ignore it.

#### Plexus
Dots drifting and bouncing around, with a line between any two that come close: the "constellation" or network look. The web keeps re-forming as they move.
- **mode:** `2d` (across the frame) or `3d` (a cube of dots, turned by **spin**, using the 3D camera).
- **count** `150 [10–500]`: how many dots.
- **link** `0.35 [0.05–1]`: how close two dots must be to join. Lines fade as they stretch towards this distance. Wire Audio In `beat` in and the web flashes denser on each kick.
- **speed** `0.3 [0–3]`: how fast they drift.
- **dots** `4 [0–20]`: dot size (0 = lines only). **lines** `1.5 [0.5–8]`: line thickness, in pixels at 1080p.
- **spin** `0.1 [−2–2]`: turns per second (3d).
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above. Where lines cross they add up and glow brighter.
- **Input `map`:** colours the dots and lines from an image, by where they are on screen (a Gradient gives a smooth colour sweep across the web).
- **distance**, **stereo**, **eyeSep**: see *3D camera* above (3d mode).
- At most 20,000 lines are drawn; with 500 dots and a long link the web is capped there.

#### Wireframe
A spinning wireframe in thick glowing lines: a solid, a mathematical surface, or your own 3D model.
- **shape:**
  - solids: `cube`, `octahedron`, `icosahedron`, `dodecahedron`, or `tesseract` (a 4D cube: it also turns through the 4th dimension, so its inner cube swells outwards and swaps places with the outer one);
  - surfaces, drawn as a mesh of lines that slowly flows along them: `möbius` (a one-sided strip), `klein bottle` (the figure-8 version: a bottle with no inside), `seashell` (a spiral shell), `torus knot` (a tube tied in a trefoil knot), `dini` (a twisted trumpet);
  - `model`: the edges of a 3D model (glTF / GLB / OBJ / STL), chosen with **load model** or dropped on the node. Only edges where the surface bends are drawn (see **edges**), so flat faces stay clean instead of filling with triangles. The node shows how many edges it found.
- **size** `1 [0.2–2.5]`. **spinX** `0.15 [−2–2]` / **spinY** `0.25 [−2–2]`: turns about the two axes. **spin4d** `0.3 [−2–2]` (tesseract): the turn through the 4th dimension.
- **detail** `16 [4–48]` (surfaces): how many lines run each way across the surface.
- **flow** `0.1 [−2–2]` (surfaces): how fast the lines slide along it.
- **edges** `20 [1–90]` (model): how sharp a bend (in degrees) must be to draw an edge. Lower shows more of the model's mesh, higher only its outline and creases. Dense scanned models can have tens of thousands of edges: raise it if the fps drops.
- **thickness** `3 [1–12]`: line width in px at 1080p.
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above. **distance**, **stereo**, **eyeSep**: see *3D camera* above.

#### Synthwave
The 80s neon grid: a wireframe landscape rolling towards you down a valley, with a striped sun setting on the horizon. Near hills hide the lines and the sun behind them, like a solid landscape, but nothing is drawn except the lines and the sun, so it layers over anything with Blend.
- **speed** `1.5 [0–8]`: how fast you fly forwards.
- **height** `0.5 [0–1.5]`: how tall the mountains are.
- **lift** `0 [0–1]`: raises the mountains (never the road). Wire Audio In `beat` or a Map'd `bass` in and the valley walls jump with the kick.
- **valley** `0.9 [0–1]`: 1 = a flat road down the middle with mountains either side; 0 = hills everywhere (the camera flies over them).
- **density** `20 [6–32]`: grid cells per few units (higher = a finer grid; 32 costs about 4 ms of CPU a frame).
- **thickness** `2 [1–8]`: line width in px at 1080p.
- **sun** `0.5 [0–1]`: the sun's size (0 = no sun). It's drawn in the node's colour at the bottom shading to a warm yellow at the top, with bars across its lower half that drift down.
- **camera** `0.35 [0.05–1.5]`: how high above the road you fly. Low is fast and dramatic; high looks down over the hills.
- **hue / sat / bright / alpha**, **colour** hsb/rgb: see *Colour* above (default magenta; try hue 0.55 for cyan). **stereo**, **eyeSep**: see *3D camera* above (there's no **distance**: the camera always rides the road).

#### Rutt-Etra
Any picture as glowing horizontal scanlines in 3D, each line lifted towards you where the picture is bright: the 1970s Rutt/Etra video synthesiser look. Superb on a camera or a face.
- **Input `src`:** the picture (video, camera, image, anything).
- **rows** `80 [8–300]`: how many lines.
- **height** `0.5 [0–2]`: how far the bright parts lift out.
- **thickness** `2 [0.5–8]`: line width in px at 1080p.
- **dark** `0.7 [0–1]`: how much the picture's dark parts fade out (0 = every line at full brightness).
- **tilt** `0.15 [−0.5–0.5]`, **turn** `0 [−0.5–0.5]`: the viewing angle (half-turns); **spin** `0 [−1–1]`: keeps turning (half-turns per second).
- **lines:** `picture colours` or `one colour` (**hue / sat / bright**). **alpha**, **colour** hsb/rgb: see *Colour* above.
- **distance**, **stereo**, **eyeSep**: see *3D camera* above.

### effects

Every effect takes an image in `src` and outputs the processed image. Several can be stacked in a chain.

| Effect | What it does | Key controls |
|---|---|---|
| **Aberration** | RGB channel split (lens fringing) | **amount**, **angle**; **mode** radial / linear |
| **Anamorphic flare** | Long thin streaks from bright points, like cinema lenses (great on particles and text) | **threshold**, **reach**, **intensity**, **hue** (tint), **angle** |
| **ASCII** | Picture made of characters by brightness | **size** (cell px); **colour** source / white / terminal green |
| **Blur** | Soft blur | **amount**; **mode** gaussian / zoom / spin / motion (+ **angle** for motion) |
| **Colour** | Colour correction | **hue** shift, **saturation**, **brightness**, **contrast**, **invert** |
| **CRT** | Old TV screen | **curve**, **scanlines**, **mask** (RGB stripes), **lines** |
| **Datamosh** | The old picture dragged along by the new one's movement, like a video with its keyframes removed | **amount**, **block**, **refresh**; **mode** motion (the classic: smears with the input's movement and stays smeared until blocks refresh; for video) / melt (keeps dragging the old picture until it matches: a cut between still images melts one into the next) |
| **Displace** | Warps `src` using a second image `map` | **amount**; **mode** luma (brightness pushes) / red-green (as x/y) |
| **Dither** | Ordered (Bayer) dithering, retro print look | **levels**, **scale**; **colour** mono / colour |
| **Droste** | The picture inside itself, forever, zooming in (twist for an Escher spiral) | **size**, **speed**, **twist**; **shape** box / circle |
| **Echo** | Earlier frames layered behind the current one, each fainter, hue-shifted and zoomed | **copies**, **delay**, **fade**, **hueShift**, **zoom**; **mode** max / add / behind |
| **Edges** | The outline of whatever's in the image (great on stencils, then Glow or Trails) | **width**, **strength**; **colour** white / source |
| **Feedback** | The previous frame zoomed / turned / drifted / hue-shifted under the new one: endless tunnels and smears | **decay**, **zoom**, **rotate**, **x / y** drift, **hueShift**, **gain**; **mode** max / add / over / difference |
| **Fluid** | Smoky swirling flow | **strength**, **scale**, **decay**, **speed** |
| **Glass** | The picture through fluted (ribbed) glass, glass bricks or frosted glass | **size**, **refraction**, **angle**, **frost**; **mode** fluted / bricks / frosted |
| **Glitch** | Digital block and RGB tearing | **amount** (wire a beat for glitches on hits), **blocks**, **speed** |
| **Glow** | Bloom around bright areas | **intensity**, **threshold** (only brighter parts glow), **radius** |
| **Gradient map** | Recolour by brightness through a palette | **palette** fire / neon / ice / sunset / rainbow / dusk / A → B, **amount**, **shift**, **repeat** |
| **Halftone** | Newspaper dots / lines | **size**, **angle**; **mode** dots / lines / colour dots |
| **Kaleidoscope** | Mirrored segments | **segments**, **rotation**, **zoom**, **spin** |
| **Key** | Makes parts transparent | **mode** luma remove dark / remove bright (**level**, **soft**), or chroma remove a colour (**hue**, **tolerance**), e.g. green screen |
| **Laser beams** | The picture drawn by a laser through haze: a visible beam from a projector point to every edge of it (Curve, Text, Shape, SVG…) | **threshold**, **beams**, **haze**, **flicker**, **wall**, **x / y** (projector) |
| **LED wall** | Round LED dots on a black grid with a little glow, like a stadium screen up close | **size**, **roundness**, **gap**, **glow**; **mode** single dot / RGB sub-pixels |
| **Lens** | Fisheye (amount > 0) / pincushion (< 0) | **amount**, **zoom** |
| **Light rays** | God rays: bright parts streak along lines through a movable centre; the picture stays sharp | **threshold**, **reach**, **intensity**, **x / y** (centre), **decay** |
| **Mirror** | Mirror one half onto the other | **mode** left→right, right→left, top→bottom, bottom→top, quad |
| **Mosaic** | Stained glass (Voronoi cells), hexagons or triangles, each cell one colour, with dark grout | **size**, **grout**, **jitter**; **mode** stained glass / hexagons / triangles |
| **Motion** | Only what moves lights up (difference from an earlier frame), with optional trails: great on a camera | **threshold**, **gain**, **trails**, **gap**, **hue**; **colour** source / white / tint |
| **Noise** | Film grain, TV static, colour noise, smooth noise | **amount**, **scale**, **speed**; **mode** |
| **Oil paint** | A painterly smear (Kuwahara filter) that turns video into brushstrokes | **radius**, **sharpness** |
| **Pixelate** | Big pixels | **cells** (pixel size) |
| **Pixel sort** | Pixels in a brightness range slide into order down / up / across: melting glitch streaks | **low**, **high**, **steps**, **hold**; **direction** |
| **Polar** | Infinite **tunnel** of the image, or wrap into / out of a ring | **mode** tunnel / to polar / from polar; **zoom**, **twist**, **speed** (tunnel travel), **repeat** |
| **Posterize** | Fewer colour levels | **levels**, **gamma** |
| **Relief** | The picture as an embossed surface lit by a light that can orbit, like metal or carved stone | **depth**, **angle**, **height**, **spin**, **shine**; **surface** source / metal / stone |
| **RGB delay** | Red, green and blue each from a different moment, so anything moving splits into colour ghosts | **mode** spread (one knob) / per channel (**red**, **green**, **blue** delays); **offset**, **angle** |
| **Ripple** | Water-like ripples | **amount**, **freq**, **speed**; **mode** radial / horizontal / vertical |
| **Slit-scan** | Each row / column / ring shows a different moment from the last 32 frames: stretchy time-smear, great on camera | **span**; **direction** top→bottom, left→right, centre→out, or by brightness of a second image `map` |
| **Strobe** | Flashes | **trigger** (wire a beat or Band hit) or free **rate** (flashes/s), **duty** (on-time), **amount**; **mode** white / black / invert / colour cycle |
| **Threshold** | Hard black and white cut | **level**, **soft**; **style** white on black / black on white / keep colour |
| **Tile** | A grid of repeats, plain, mirrored or randomly flipped, with brick offset, scrolling and gaps | **tiles**, **offset**, **scroll**, **zoom**, **gap**; **mode** |
| **Tilt-shift** | Sharp in one band, blurred above and below, colours boosted: anything looks like a miniature model | **centre**, **width**, **soft**, **angle**, **blur**, **saturation** |
| **Trails** | Simple motion trails | **decay**, **zoom**, **rotate**, **hueShift** |
| **Transform** | Move, scale, rotate, tile | **scale**, **rotate**, **x / y**, **spin**; **wrap** none / repeat / mirror / clamp |
| **Twirl** | Swirl around the centre | **amount**, **radius** |
| **VHS** | Tape wobble, tracking band, chroma bleed, noise | **amount**, **speed** |
| **Vignette** | Darkened edges | **amount**, **size**, **soft** |
| **Wave warp** | Rows (or columns, or rings) pushed by the live audio waveform: wire Audio In `spectrum` in. Unwired = no change | **amount**, **stretch**; **direction** rows / columns / radial |
| **Contours** | Rainbow bands nested around and inside every shape, with pale lines between them and hand-drawn wobble: a psychedelic topographic map | **density**, **level**, **flow**, **wobble**, **lines**, **hue**, **hueStep**, **sat**; **from** brightness / alpha |
| **Hex kaleidoscope** | The picture mirrored into a honeycomb: every hexagon shows the same slice, six times | **cells**, **rotation**, **zoom**, **x**, **y** (which part of the picture), **spin** |
| **Kaleido tunnel** | The picture mirrored into segments on the walls of a tunnel flying at you | **segments**, **speed** (wire bass in to surge), **twist**, **fog**, **zoom** |
| **Shake** | Hand-held camera jolts, zoomed in a little so no edges show. Wire `beat` into amount for hits | **amount**, **speed**, **rotate** |
| **Iris** | The picture through a shape, transparent outside (or the shape cut out) | **shape** circle / polygon / star / heart / diamond, **show** inside / outside, **size**, **soft**, **sides**, **rotation**, **x**, **y** |
| **Clone** | Copies of the picture round a ring, along a line, or in a grid | **arrange** ring / line / grid, **copies**, **spacing**, **size**, **rotation**, **arc** (how much of the ring), **shrink** (each copy smaller) |
| **Wrap** | The picture on a ball, on a floor and ceiling running to the horizon, or on tunnel walls, mirrored so its edges meet without a seam | **shape** sphere / plane / tunnel, **size** (ball radius, floor height, tunnel width), **speed** (spin or scroll; wire bass in to surge), **tilt** (sphere), **fog**, **repeat** |
| **Hold** | Freezes the picture and grabs a new still on each trigger (wire `beat`, or a Trigger every 4 beats) or every few seconds: stutter and freeze-frame cuts | **amount** (1 = fully frozen, 0 = live), **trigger**, **interval** (seconds between automatic grabs; 0 = only on trigger) |
| **Interlace** | Alternate lines from this frame and the last, swapping every frame: old-TV combing wherever things move | **amount**, **lines** (line height in px) |
| **Shatter** | The picture broken into glass shards that shift and turn, with transparent cracks and a glint on the broken edges. Wire `beat` into scatter for a smash on every kick | **shards** (across the height), **scatter**, **drift** (slow floating), **edge** |
| **Compression** | Blocky codec damage: coarse detail, colour bleeding across blocks, blocks stuck on their neighbour's colour | **amount**, **block** (px), **chroma** (colour bleed), **glitch** |
| **Signal loss** | A weak analogue signal: the picture now and then rolls (with the black sync bar), tears sideways and fills with snow | **roll** (how often, on its own timer; 0 = never), **trigger** (each pulse rolls it once, taking 0.8 s; pulses mid-roll are ignored. Wire a beat or a Trigger; set roll to 0 for rolls only on cue), **tear**, **snow** |
| **Wiggle 3D** | Depth with no glasses for any picture: a depth map slides each pixel sideways by how near it is, rocking back and forth like a wigglegram, near things one way and far ones the other while the **focus** depth stays still. The depth is the picture's own brightness (bright = near), or wire one into `depth`: a 3D Object with material `depth` behind a copy of it, Body Tracking's `mask`, or a Text over a dark background | **amount** (how far it rocks, part of the frame width: 0.01–0.03), **wiggle** (swings per second: 2–4 reads best; keep it moderate for photosensitive viewers), **focus** (the depth that stays still), **soften** (smooths the depth so edges don't tear); **style** wiggle (flick) / sway (glide); input **depth** |
| **Stereogram** | A Magic Eye picture: the input's brightness is depth (bright = near), hidden in repeating random dots or a tiled `pattern` image. Relax your eyes as if looking through the screen (or cross them, with view cross-eyed) and the shape appears in 3D. Works best with bold, simple shapes: Text, Shape, Body Tracking's `mask`, or a 3D Object with material `depth`. View it full size (an Output window): the small preview shrinks the dots to mush. The dots along a near shape's edges are random on purpose: only one eye can see there | **depth**, **strip** (repeat width, part of the frame width: about the distance between your eyes on screen), **dots** (px), **soften** (smooths depth edges), **sat** (dot colour); **view** wall-eyed / cross-eyed; **motion** still dots / new dots every frame (for moving shapes: still dots slide where the shape changes, showing its outline repeated across the picture; new dots shimmer evenly, so only the 3D shape stands out); input **pattern** |
| **Goo** | Any shape turns to liquid: drips hang from its undersides, stretch and let go, and drifting blobs fuse with it when they touch. Drips and blobs take the shape's own colour, with a wet highlight. Best on Text, logos (PNG/SVG) and Body Tracking's `mask` | **blobs**, **size** (blob size), **goo** (how far apart blobs and the shape start to melt together; drips always join with a small rounded neck), **drip** (share of the shape's width that drips), **speed**, **shine**, **level**; **from** alpha / brightness |
| **Zoom blur** | The picture smeared towards a point: a punch-in. Wire `beat` into amount | **amount**, **x**, **y** (the centre) |
| **Spin blur** | The picture smeared round a point | **amount**, **x**, **y** (the centre) |
| **Ridgelines** | The picture as stacked lines lifted by its brightness, nearer lines hiding farther ones (the *Unknown Pleasures* cover) | **lines**, **height**, **thickness**, **soften**; **fill** black / clear, **colour** white / picture |

#### Effect controls in detail

"Per frame" controls (Trails, Feedback, Fluid) apply again every frame, so small values add up fast: at 60 fps a rotate of 0.01 is about a tenth of a turn per second.

**Aberration**
- **amount** `0.01 [0–0.1]`: how far red and blue are pulled apart, as a fraction of the frame (0.01 = 1%). Red moves one way and blue the other, while green stays put.
- **mode:** `radial` splits outward from the centre (none in the middle, full at the edges, like a cheap lens); `linear` splits everything the same amount in one direction.
- **angle** `0 [0–1]`: that direction in turns (linear only).

**ASCII**
- **size** `12 [4–48]`: character cell size in pixels. Each cell becomes one of ` .:-=+*#%@`, chosen by its brightness. Transparent where there's no ink.
- **colour:** `source colour` (each character tinted with the picture), `white`, `terminal green`.

**Blur**
- **amount** `0.3 [0–1]`: blur strength (gaussian reaches about 500 px at 1).
- **mode:** `gaussian` (soft all over), `zoom` (streaks towards the centre, like rushing forwards), `spin` (circular smear around the centre), `motion` (streaks in one direction).
- **angle** `0 [0–1]`: the motion direction in turns (motion only).

**Colour**
- **hue** `0 [−1–1]`: rotates every colour around the colour wheel (±1 = all the way round, so ±0.5 swaps colours for their opposites). Wire an LFO in for colour cycling.
- **saturation** `1 [0–3]`: 0 = black and white, 1 = unchanged, 3 = extra vivid.
- **brightness** `1 [0–3]`: 0 = black, 1 = unchanged.
- **contrast** `1 [0–3]`: 0 = flat grey, above 1 = punchier.
- **invert** `0 [0–1]`: blends towards the negative (1 = full negative, 0.5 = flat grey). Wire a beat in for negative flashes.

**CRT**
- **curve** `0.2 [0–1]`: how much the screen bulges. The corners outside the tube go black.
- **scanlines** `0.5 [0–1]`: how dark the gaps between scanlines are. **lines** `300 [100–1080]`: how many scanlines (fewer = chunkier).
- **mask** `0.3 [0–1]`: strength of the red/green/blue phosphor stripes.
- The result is always opaque (no transparency).

**Displace** (inputs `src` and `map`)
- **amount** `0.05 [0–0.5]`: how far pixels of `src` are pushed, as a fraction of the frame.
- **mode:** `luma`: the brightness of `map` sets both the direction and distance (black = no push). `red-green`: `map`'s red pushes sideways and green pushes up/down, with mid-grey (0.5) meaning no push. Feed a Noise field into `map` for a heat-haze wobble.

**Dither**
- **levels** `2 [2–8]`: shades per colour channel (2 = pure on/off).
- **scale** `2 [1–8]`: dot size in pixels.
- **colour:** `mono` (black and white) or `colour` (per channel).

**Edges** (finds where brightness or transparency changes)
- **width** `2 [0.5–10]`: how far apart (in px) it compares pixels: wider gives thicker outlines.
- **strength** `1 [0–4]`: how bright the outline is. Raise it for faint edges.
- **colour:** `white` or `source` (the outline takes the image's colours).
- Everything except the outline is transparent, so you can lay it over something else with a Blend `over`.

**Feedback** (the previous output is drawn again under the new image, transformed a little each frame)
- **decay** `0.92 [0–0.995]`: how much of the previous frame survives each frame. 0.8 = short smear, 0.98 = trails that last seconds.
- **zoom** `1.02 [0.8–1.2]`: above 1 the old image grows each frame (you fly into a tunnel); below 1 it shrinks into the centre.
- **rotate** `0.01 [−0.2–0.2]`: turn per frame (radians), so the tunnel twists.
- **x / y** `0 [−0.05–0.05]`: drift per frame, so trails flow sideways or up.
- **hueShift** `0.01 [0–0.2]`: hue change per frame, so older copies cycle through the rainbow.
- **gain** `1 [0.5–1.5]`: brightens (above 1) or darkens the old image before decay. Above 1 with a high decay can build up to solid colour.
- **mode:** how the new image combines with the old one. `max` keeps whichever is brighter (clean). `add` adds them (glowing, can blow out to white). `over` puts the new image on top, using its transparency. `difference` gives psychedelic inversions.

**Fluid** (pushes the previous frame along a swirling flow, leaving smoke)
- **strength** `0.5 [0–2]`: how fast the smoke moves. Wire bass in for gusts.
- **scale** `3 [0.5–10]`: swirl size (higher = more, smaller eddies).
- **decay** `0.97 [0.8–0.999]`: how long the smoke lingers (per frame).
- **speed** `0.2 [0–2]`: how fast the flow pattern itself changes. 0 = a fixed current.

**Glitch**
- **amount** `0.3 [0–1]`: how many blocks break up, how far they jump, and how much colour tears. Some blocks also invert. 0 = clean, so wire a beat in for glitches on hits.
- **blocks** `16 [2–64]`: how many blocks across the frame (more = smaller blocks).
- **speed** `10 [0–30]`: how many times per second the pattern changes (0 = frozen).

**Glow**
- **threshold** `0.4 [0–1]`: only brightness above this glows (the threshold is subtracted first). 0 = everything glows; raise it so only highlights do.
- **intensity** `1 [0–4]`: how strong the glow is.
- **radius** `7 [1–10]`: how far the glow spreads; each step roughly doubles the reach (7 ≈ a 128 px halo, 10 ≈ the whole frame).

**Halftone**
- **size** `10 [3–60]`: cell size in pixels. **angle** `0.12 [0–1]`: screen rotation (1 = half a turn).
- **mode:** `dots` (white dots sized by brightness), `lines` (line thickness by brightness), `colour dots`. Output is opaque.

**Kaleidoscope**
- **segments** `6 [2–16]`: number of mirrored slices.
- **rotation** `0 [0–1]`: angle in turns; **spin** `0 [−1–1]`: turns per second.
- **zoom** `1 [0.2–4]`: zooms into the source; above 1 shows a smaller part of it.

**Key** (makes parts of the image transparent; the edges are soft)
- **mode:** `luma (remove dark)`, `luma (remove bright)`, or `chroma (remove hue)` for a coloured background like a green screen.
- **level** `0.1 [0–1]`: the brightness cut-off for the luma modes. **soft** `0.05 [0–0.5]`: width of the soft edge (all modes).
- **hue** `0.33 [0–1]`: the colour to remove (0.33 = green, 0.67 = blue). **tolerance** `0.1 [0–0.5]`: how far from that hue still gets removed. Greys and whites are never removed in chroma mode.

**Lens**
- **amount** `0.5 [−1–1]`: above 0 bulges outward (fisheye, barrel); below 0 pinches (pincushion).
- **zoom** `1 [0.5–2]`: zoom in to crop away the empty corners a strong bulge leaves.

**Mirror**
- **mode:** which half is copied onto the other: `left to right`, `right to left`, `top to bottom`, `bottom to top`, or `quad` (the bottom-left quarter mirrored into all four).

**Noise**
- **amount** `0.2 [0–1]`: strength.
- **scale** `1 [0.1–10]`: grain size (in 2 px units).
- **speed** `1 [0–10]`: how fast it changes (1 = 24 new patterns a second, like film).
- **mode:** `grain` (adds light and dark speckles), `static` (fades towards TV snow), `colour` (coloured speckles), `smooth` (soft, drifting brightness blotches).

**Pixelate**
- **cells** `8 [1–128]`: pixel size in pixels (1 = off).

**Polar**
- **mode:**
  - `tunnel`: flies down an endless tunnel lined with the image.
  - `to polar`: wraps the image into a disc (left-right goes around, bottom-top goes outward).
  - `from polar`: unwraps a disc into a strip (the reverse).
- **zoom** `1 [0.2–4]`: in tunnel mode, how often the image repeats along the tunnel (higher = more, shorter copies); otherwise the scale.
- **twist** `0 [−2–2]`: spirals the image (more twist further out).
- **speed** `0.3 [−3–3]`: travel speed down the tunnel (negative = backwards). Tunnel only.
- **repeat** `1 [1–8]`: copies of the image around the circle.

**Posterize**
- **levels** `4 [2–16]`: shades per colour channel.
- **gamma** `1 [0.3–3]`: shifts where the steps fall. Above 1 puts more steps in the bright areas, below 1 more in the shadows.

**Ripple**
- **amount** `0.02 [0–0.2]`: how far pixels are pushed. **freq** `20 [1–80]`: how many ripples. **speed** `2 [−10–10]`: how fast they travel (negative = the other way).
- **mode:** `radial` (rings from the centre), `horizontal` (waves that shift rows sideways), `vertical` (waves that shift columns up and down).

**Slit-scan** (keeps the last 32 frames, about half a second at 60 fps, at half resolution)
- **span** `1 [0–1]`: how far back in time it reaches (0 = no effect, 1 = the full 32 frames).
- **direction:** which part shows the oldest frames: `top → bottom` (top is now, bottom is the past), `left → right`, `centre → out`, or `by map brightness` (bright parts of the `map` image show the past).

**Strobe**
- **trigger** `0 [0–1]`: flashes for as long as the input is above 0.5. Wire Audio In `beat` or a Band `hit` in.
- **rate** `0 [0–20]`: free-running flashes per second (0 = off, triggers only). **duty** `0.3 [0.05–1]`: the fraction of each cycle the flash is on (rate only).
- **amount** `1 [0–1]`: how strong a flash is (0.5 = half-way to the flash colour).
- **mode:** `white`, `black`, `invert` (negative), or `colour cycle` (a rainbow colour that changes over time). `white` also fills transparent areas.

**Threshold**
- **level** `0.5 [0–1]`: brightness cut point. **soft** `0.02 [0–0.5]`: how gradual the cut is.
- **style:** `white on black`, `black on white`, or `keep colour` (bright parts keep their colour and dark parts become transparent).

**Trails** (a lighter version of Feedback; the new image is always drawn at full strength on top)
- **decay** `0.9 [0–0.99]`: how much of the previous frame survives each frame.
- **zoom** `1 [0.9–1.1]`, **rotate** `0 [−0.05–0.05]`, **hueShift** `0 [0–0.1]`: per frame, as Feedback.

**Transform**
- **Placement box:** a small picture of the frame (dashed) with the image's box on it (solid): drag inside to move, drag a **square corner** to resize (keeping its shape), drag the **round handle** above it to rotate; **reset** (top right) puts it back. It sets the sliders below, so wires and MIDI still move them, and each drag is one undo step.
- **scale** `1 [0.1–5]`: above 1 zooms in, below 1 shrinks.
- **rotate** `0 [−1–1]`: angle in turns. **spin** `0 [−2–2]`: turns per second.
- **x / y** `0 [−1–1]`: move (1 = half the frame).
- **wrap:** what fills the space outside the image when it's shrunk or moved: `none` (transparent), `repeat` (tiles), `mirror` (mirrored tiles, no seams), `clamp` (edge pixels stretched).

**Twirl**
- **amount** `1 [−10–10]`: how far the centre is twisted, in radians (negative = the other way). Strongest in the middle, fading to nothing at the radius.
- **radius** `0.8 [0.05–2]`: how far out the twirl reaches (1 = half the frame height).

**VHS**
- **amount** `0.5 [0–1]`: one knob for everything: line wobble, the rolling tracking band, colour bleed, washed-out colour and noise.
- **speed** `1 [0–5]`: how fast the wobble and tracking band move.

**Vignette**
- **amount** `0.6 [0–1]`: how dark the edges get.
- **size** `0.7 [0.1–1.5]`: where full darkness is reached, measured from the centre (larger = darkening starts further out).
- **soft** `0.5 [0.01–1]`: how wide the fade from clear to dark is.

**Datamosh**
- How it works: each frame, the movement in the new picture is estimated per block (from how its brightness shifted), and the *previous output* is pushed along by that movement instead of being replaced. It starts from the clean picture.
- **mode:**
  - `motion` (the classic): the movement is measured between input frames. Moving video smears the old image into the new motion, and it stays smeared until blocks refresh. With still images (or a cut between them) nothing moves, so the old picture holds and the new one breaks through block by block.
  - `melt`: the movement is measured between the input and the moshed picture, so the old picture keeps being dragged until it matches. A cut between still images (e.g. Images into a Switcher) swirls and melts one into the next over a couple of seconds.
- **amount** `1 [0–4]`: how far the motion drags the old picture.
- **block** `16 [4–64]`: block size in px (big blocks = chunky, classic codec breakup).
- **refresh** `0.03 [0–1]`: the chance per block per frame of snapping back to the real picture (1 = always clean). Wire a beat in to clean up on the hit, or keep it near 0 for long smears.

**Droste**
- **size** `0.5 [0.1–0.9]`: how big each inner copy is compared with the one around it.
- **speed** `0.2 [−2–2]`: levels zoomed per second (negative zooms out).
- **twist** `0 [−1–1]`: turns per level: a spiral staircase of copies.
- **shape:** where one level ends: `box` (the frame's shape) or `circle`.

**Echo**
- **copies** `4 [2–8]`: the current frame plus this many − 1 earlier ones.
- **delay** `4 [1–10]`: frames between copies (copies × delay can reach back about half a second at 60 fps).
- **fade** `0.7 [0–1]`: each older copy's brightness relative to the next newer one.
- **hueShift** `0.08 [0–0.5]`: hue change per copy (0 = same colour). **zoom** `1 [0.8–1.25]`: scale per copy (above 1, older copies grow outwards).
- **mode:** `max` (brightest wins), `add` (glows where they overlap), `behind` (echoes only where the current frame is transparent).
- History is kept at half resolution, so older copies are slightly softer.

**Gradient map**
- **palette:** `fire` (black → red → yellow → white), `neon` (black → magenta → blue → cyan), `ice`, `sunset`, `rainbow`, `dusk` (navy → lavender → cream: faded, cold early-90s video), or `A → B` (two colours of your own: **hueA / satA / brightA** to **hueB / satB / brightB**, hsb or rgb).
- **amount** `1 [0–1]`: mix with the original. **shift** `0 [0–1]`: slides along the palette (wire an LFO to cycle colours). **repeat** `1 [1–8]`: runs through the palette this many times from dark to bright.

**Pixel sort**
- **low / high** `0.25 / 0.85`: only pixels with brightness in this range get sorted; the rest stay put and break the streaks up. Narrow the range for fewer, cleaner streaks.
- **steps** `24 [1–64]`: sorting passes per frame (each moves a pixel at most one place, so more = longer streaks per frame, and more GPU work).
- **hold** `0.7 [0–0.98]`: how much of last frame's sorted picture carries on, so sorting keeps going and streaks grow long. 0 = each frame sorted fresh (short streaks).
- **direction:** where the bright pixels go: down, up, right, left.

**Tile**
- **tiles** `3 [1–16]`: repeats across and down (each tile keeps the frame's shape).
- **offset** `0 [0–1]`: shifts every other row (0.5 = brick pattern). **scroll** `0 [−2–2]`: tiles per second, sideways.
- **zoom** `1 [0.2–3]`: the picture's size inside each tile. **gap** `0 [0–0.5]`: transparent border between tiles.
- **mode:** `repeat`, `mirror` (neighbours flip so edges meet seamlessly), `random flip`.

**Anamorphic flare**
- **threshold** `0.6 [0–1]`: only brightness above this streaks.
- **reach** `0.5 [0.05–1]`: how long the streaks are (1 ≈ the whole frame width). **intensity** `1 [0–4]`: how bright.
- **hue** `0.6 [0–1]`: streak colour (0.6 = the classic blue). **angle** `0 [0–1]`: streak direction in half-turns (0 = horizontal, 0.5 = vertical).
- Large bright areas streak too, but softly clipped so they don't blow the frame out.

**Glass**
- **mode:** `fluted` (vertical ribs, each showing a squeezed copy of a wider strip), `bricks` (glass blocks, each a little lens), `frosted` (a soft, scattered wobble).
- **size** `60 [8–300]`: rib / brick / wobble size in px (at 1080p; scales with the resolution).
- **refraction** `0.5 [0–1]`: how strongly each rib or brick bends the picture, and how strong its highlight and shading are.
- **angle** `0 [0–1]`: turns the ribs / bricks (half-turns). **frost** `0.1 [0–1]`: extra scatter (a frosted surface) in any mode.

**Laser beams**
- Every edge in the picture becomes the end of a visible beam from the projector, the way a show laser draws: a circle from Curve becomes a cone of light, a line a sheet, Text beams spelling the word. Filled shapes get beams to their outline, as a laser would draw them.
- **x / y** `0 / −1 [−1–1]`: where the projector is (−1…1 across and up the frame; the default is bottom centre). Wire an LFO in to swing it.
- **beams** `1 [0–4]`: how bright the beams are. Wire `level` or `bass` in for beams that pump with the music. **haze** `0.3 [0–1]`: the smoke lit round the beams.
- **flicker** `0.3 [0–1]`: each beam flickers on its own, like a scanning laser. **wall** `1 [0–1]`: how much of the picture itself shows where the beams land (0 = beams only).
- **threshold** `0.2 [0–1]`: only brightness above this sends beams. Moving pictures move the beams: a spinning Curve makes the cone spin.

**LED wall**
- **size** `14 [4–64]`: LED spacing in px (at 1080p). Each LED shows its patch of the picture's average colour.
- **roundness** `1 [0–1]`: 1 = round dots, 0 = square. **gap** `0.25 [0–0.9]`: black space between LEDs.
- **glow** `0.4 [0–1]`: a soft halo around each LED.
- **mode:** `single dot`, or `RGB sub-pixels` (each LED is three thin red / green / blue bars, like a real panel up close).
- Where the picture is opaque the LEDs sit on a black grid; where it is transparent (round Text, say) the wall is too, so it layers over a background.

**Light rays** (god rays)
- **threshold** `0.5 [0–1]`: only brightness above this makes rays.
- **x / y** `0 / 0.3 [−1–1]`: the centre the rays line up with (−1…1 across and up the frame). Wire an LFO in to sweep the light.
- **reach** `0.4 [0–1]`: how far rays reach (1 = all the way to the centre). **decay** `0.96 [0.8–1]`: how quickly they fade along their length (1 = no fade).
- **intensity** `1 [0–4]`: how bright the rays are. Only the rays are blurred; the picture itself stays sharp.

**Mosaic**
- **mode:** `stained glass` (irregular Voronoi cells), `hexagons`, `triangles`.
- **size** `40 [6–200]`: cell size in px (at 1080p). Each cell is filled with its area's average colour.
- **grout** `0.15 [0–1]`: width of the dark lines between cells (0 = none).
- **jitter** `0.8 [0–1]`: how irregular the stained-glass cells are (0 = a square grid). Stained glass only.

**Motion** (keeps the last 32 frames at half resolution, like Slit-scan)
- **gap** `1 [1–16]`: compares with this many frames ago. 1 = only fast movement shows; higher catches slow movement too.
- **threshold** `0.08 [0–1]`: how big a change counts (raise it to ignore camera noise). **gain** `4 [0.5–20]`: how bright small movements get.
- **trails** `0 [0–0.98]`: how long movement lingers (per frame).
- **colour:** `source` (moving parts keep their own colours), `white`, or `tint` (one colour, **hue**). Still parts are transparent.

**Oil paint** (generalised Kuwahara filter)
- **radius** `6 [2–24]`: brushstroke size in px (at 1080p). The cost stays the same at any radius.
- **sharpness** `4 [0–8]`: 0 = a plain soft blur; higher = crisper strokes with hard edges between them.

**Relief**
- **depth** `4 [0–20]`: how deep the embossing is. Brighter parts (and solid parts of transparent images) stand out.
- **angle** `0.125 [0–1]`: where the light comes from (turns; 0.125 = top right). **spin** `0 [−1–1]`: the light orbits (turns per second).
- **height** `0.6 [0.05–2]`: how high the light is (low = long raking shadows, high = flatter).
- **shine** `0.3 [0–1]`: glossy highlights.
- **surface:** `source` (the picture's own colours), `metal` (a brushed silver plate), `stone` (grey, grainy). Metal and stone are opaque.

**RGB delay** (keeps the last 32 frames at half resolution; a channel with no delay stays full resolution)
- **mode:** `spread`: one knob; green is **spread** frames behind, red twice that, blue is now. `per channel`: **red**, **green**, **blue** `[0–31]` frames back each.
- **offset** `0 [0–0.05]`: also shifts red and blue apart in space (like Aberration), along **angle** `0 [0–1]` (turns).
- Still images don't change; anything moving splits into colour ghosts.

**Tilt-shift**
- **centre** `0 [−1–1]`: where the sharp band sits (−1 bottom, 1 top). **width** `0.2 [0–1]`: half-height of the sharp band.
- **soft** `0.4 [0.01–1]`: how gradually it blurs away from the band. **blur** `0.5 [0–1]`: the maximum blur.
- **angle** `0 [−0.5–0.5]`: tilts the band (half-turns). **saturation** `1.3 [0–3]`: colour boost for the toy look (1 = unchanged).

**Wave warp** (inputs `src` and `spectrum`: wire Audio In's `spectrum` output in)
- **amount** `0.1 [0–0.5]`: how far the waveform pushes the picture (1 = the frame's width). Silence = no change.
- **stretch** `1 [0.1–4]`: how much of the waveform spans the picture (below 1 = a zoomed-in part, smoother bends; above 1 = it repeats, mirrored).
- **direction:** `rows` (each row shifted sideways), `columns` (each column shifted up / down), `radial` (rings pushed in and out from the centre).

**Contours** — every pixel is coloured by its exact distance to the nearest edge of the shapes in `src`, in bands: rings grow outwards from each shape and inwards inside it, each band a step further round the colour wheel. Works on anything with clear shapes: Shape, Text, an SVG, a Kaleidoscope pattern, a video (by brightness), Body Tracking's `mask`.
- **from:** `brightness` (a pixel is "inside" where it's brighter than **level**; for pictures and video) or `alpha` (where it's solid; for shapes, text and transparent images).
- **level** `0.5 [0.01–0.99]`: the brightness or alpha that counts as inside. On video, move it to choose which bright areas get outlined.
- **density** `6 [1–30]`: bands per quarter screen height. Higher = thinner, more nested bands.
- **flow** `0.3 [−2–2]`: bands per second moving outwards (negative = inwards). Wire a beat or bass in to surge with the music; it speeds up smoothly, never jumps.
- **wobble** `0.3 [0–1]`: hand-drawn shake of the band edges (0 = clean, machine-made lines).
- **lines** `0.2 [0–0.6]`: width of the pale stripe at the start of each band (0 = no stripes, just colour).
- **hue** `0 [0–1]`: starting colour. **hueStep** `0.13 [0–0.5]`: how far round the colour wheel each band moves (small = smooth gradients, 0.5 = alternating complementary colours). **sat** `0.75 [0–1]`: colour strength.
- The output is solid (fills the frame). It runs 14 full-screen passes, so it's one of the heavier effects.

**Ridgelines**
- Each line runs across the picture and rises where the picture under it is bright, so it looks best on dark pictures with bright parts: Shape, Text, a spectrogram, a dark video, Body Tracking's `mask`. On a bright photo every line rises and they pile up.
- **lines** `60 [10–200]`: how many. **height** `0.12 [0–0.5]`: how far full brightness lifts a line (in screen heights).
- **thickness** `1.5 [0.5–6]`: line width in pixels at 1080p. **soften** `0.3 [0–1]`: reads a blurred copy, for smooth hills instead of jagged edges.
- **fill:** `black` (the area under each line is black, hiding the lines behind: the classic look) or `clear` (transparent, for layering over something).
- **colour:** `white` or `picture` (each line takes the colour under it).

### mix

#### Blend
Combines two images `a` and `b`.
- **mode:** `mix`, `add`, `screen`, `multiply`, `difference`, `over` (b layered on top of a, using b's own transparency), `mask` (a only where b is solid), `mask by brightness` (a only where b is bright).
  - **Photo-editor modes**, as in Photoshop or GIMP, with `b` as the top layer:
    - `overlay`: boosts contrast, so a's darks get darker and lights lighter, tinted by b. Good for laying a texture or a colour wash over footage.
    - `soft light`: a gentle overlay.
    - `hard light`: overlay led by b instead of a, so it's punchier.
    - `colour dodge`: brightens a by b, burning out to white where b is bright. Glows and light leaks.
    - `exclusion`: like difference, softer.
    - `lighten` / `darken`: the lighter / darker of the two, colour by colour.
  - These layer `b` on `a` by `b`'s own transparency, like `over`: where `b` is see-through, `a` shows unchanged.
- **opacity** `1 [0–1]`: how much of `b`'s effect is applied. In mix mode 0 shows only `a` and 1 only `b`; in the add/screen/multiply/difference/over and photo-editor modes 0 leaves `a` untouched; in the mask modes 0 turns the mask off (all of `a` shows).
- **Layering one image on another, both at full strength:** use `over` with opacity 1. `b` sits on top exactly as it is (its solid parts cover `a`, its see-through parts show `a`, and half-transparent parts blend at their own strength), and `a` is unchanged underneath. That needs `b` to *have* transparency:
  - Shapes, text, waves, scopes, 3D objects, particles, SVGs and PNGs with transparency all do.
  - Video, JPEGs, Gradient and Noise field are solid everywhere, so `over` simply shows `b`. Either make the parts you don't want transparent first with **Key** (remove dark, remove bright or a colour, e.g. a green screen), or, if `b` is bright things on black (fire, particles, light leaks), use **screen** (or **add** for a hotter look): black disappears and both images stay at full brightness, no transparency needed.
  - `mix` is a crossfade, not layering: in between 0 and 1 both images are partly faded.

#### Crossfade
`a` → `b` by **fade** `0 [0–1]`. Wire an LFO, a MIDI fader or a Trigger into it.
- **style** (the same transitions as Switcher):
  - fades: `mix`, `additive` (both full at the midpoint), `dissolve` (pixel by pixel);
  - wipes: `wipe right`, `wipe up`, `wipe diagonal`, `luma wipe` (the bright parts of a go first), `iris` (a circle opening from the centre), `diamond`, `clock` (a hand sweeping clockwise from 12), `blinds` (8 slats), `blocks` (tiles flip in random order);
  - moves: `slide` (b pushes a off to the left), `push up`, `slices` (strips slide in from alternating sides, staggered), `slices vertical` (columns sliding up and down);
  - effects: `zoom` (flies into a as b settles in), `pixelate` (blocks grow, swap at the peak, shrink back), `ripple` (water rings bend both pictures), `swirl` (a whirlpool), `burn` (a burns away along a glowing ragged edge).
  - from the **gl-transitions** library (github.com/gl-transitions/gl-transitions, MIT; page curl BSD, see `THIRD_PARTY_NOTICES.md`):
    - dips: `dip to black`, `dip to white`, `flash`;
    - motion: `cross zoom` (a zoom-blur punch), `whip pan`, `whip spin`, `warp wipe`, `warp speed`, `speed lines`;
    - 3D: `cube`, `inside cube`, `book flip`, `page curl`, `doorway` (a opens like two doors onto b), `swap`, `globe`, `fold`, `paper tear`, `photo toss`;
    - glitch and video: `glitch`, `glitch displace`, `datamosh`, `bad bytes`, `vhs tracking`, `tv roll`, `tv off`, `static`, `split flap`;
    - liquid and light: `morph`, `ink bleed`, `water drop`, `melt`, `film burn`, `lightning`, `shatter`, `wormhole`, `black hole`, `tunnel`, `kaleidoscope`;
    - patterns and shapes: `code rain`, `hexagons`, `led wall`, `halftone`, `heart`, `star`, `pinwheel`, `polka dots`.

    These use their own built-in settings: **soft**, **count**, **angle** and **x / y** don't change them. **direction** `reverse` plays them backwards (b back to a: a page curls back down, a door closes). Each is compiled the first time it's picked (a few milliseconds).
- **soft** `0.05 [0–0.5]`: how soft the edge of the wipes is (0 = a hard line).
- **count** `8 [2–32]`: how many slats (blinds), strips (slices) or rows of tiles (blocks).
- **angle** `0 [0–1]`: turns the straight wipes and the blinds, in turns: 0.25 makes `wipe right` a wipe down and the blinds vertical, 0.125 diagonal. For `clock`, where the hand starts.
- **x** / **y** `0 [−1–1]`: the centre for iris, diamond, clock, zoom, ripple and swirl (0, 0 = the middle of the frame).
- **direction:** `forward` or `reverse`: wipes from the other side, slides, pushes and slices from the other way, the swirl turning the other way round.

#### Switcher
Four decks `a b c d`.
- **select** `0 [0–3]`: which deck is showing (0 = a, 1 = b, 2 = c, 3 = d). A wired 0–1 signal sweeps the whole range (0.34 → b, 1 → d), and the value is rounded to the nearest deck.
- **time** `0.5 [0–5 s]`: whenever select changes, it plays the transition from the old deck to the new one over this long (0 = a hard cut).
- **style**, **soft**, **count**, **angle**, **x**, **y**, **direction**: the transition and its settings, from fades and wipes to slides, zoom, pixelate, ripple, swirl and burn: see *Crossfade* above.
- Wire a Trigger (step mode, 4 steps) into `select` to change decks on the beat.
- **Only the decks in play are rendered:** the one showing, plus the one it's leaving while a transition plays. Everything that feeds only the hidden decks rests, so four heavy looks cost about the same as one. A deck picks up where it left off when it comes back (a Feedback or Trails chain inside it resumes from its last picture). Crossfade does the same at fade 0 or 1, and Blend skips `b` at opacity 0.

### output

#### Output
Puts an image on a screen, and also records and publishes it.
- **Blackout and flash** (toolbar › Show, or the **.** and **,** keys, in the editor or with an output window in front): instant safety controls for a live show.
  - **Blackout** turns every Output black at once: windows, fullscreen, Syphon and network streams, and a recording records it. Press it again to bring the picture back. The editor's preview keeps showing the patch, so you can get the next look ready in the dark.
  - **Flash** turns every Output full white while held, over blackout too. With **warp** on, the white fills the warped area only.
  - The toolbar shows **■ BLACKOUT** or **□ FLASH** while one is on. They aren't part of the scene: undo, snapshots and the set list never change them, and the app always starts with them off.
- **Display:** **mode** `window` / `fullscreen`, **display** (which monitor), then **open / close**. In the output window, **Esc** closes it and **F** toggles **show fps**. Add more Output nodes for more screens.
- **Background:** **bg colour** (hsb / rgb) and **bg hue / bg sat / bg bright**, shown wherever the image is transparent. Wireable, e.g. bass → bg bright.
- **record:** saves what the output window shows, with the Audio In sound, to **Movies › PatchFlow Recordings** as WebM (VP9 + Opus; YouTube takes it as it is). It opens the output window if it's closed. If nothing is playing, every Audio In and Video In file goes back to the start and plays, so a track (and its timed lyrics) is recorded from the top: open the scene, press record, turn record off at the end. If something is already playing (recording mid-set), nothing is restarted. **recording** shows time and file name. It records in real time at the window's size, so a patch that drops frames on screen drops them in the file.
- **warp:** corner-pin for projectors.
  - Turn on **edit warp** and drag the four corners in the output window to fit a wall, screen or object. Any four-sided shape works, however extreme; a corner stops where dragging it further would fold the shape or cross its edges (that can't be projected).
  - **warp** keeps it applied; **reset warp** restores the full frame.
  - The corners are saved with the scene.
- **syphon** (macOS): publishes this output as a Syphon source "PatchFlow – Output N" for **OBS** (add a *Syphon Client* source), Resolume, VDMX, MadMapper, TouchDesigner…
  - **syphon size:** 960×540 / 1280×720 / 1920×1080.
  - Works without an output window. Unwarped, with the background colour.
- **stream:** watch this output in a web browser on another device on the same network (WebRTC, the technology browsers use for video calls). Turning it on shows a QR code; scan it, or open the link in any browser. See [Phone remote and streaming](#phone-remote-and-streaming-to-other-devices) for pairing.
  - **stream size:** 960×540 / 1280×720 (default) / 1920×1080. Full size and 60 fps from the first second, at up to about 12 Mbit/s per viewer; on weak Wi-Fi the browser automatically drops to a lower resolution, keeping the frame rate.
  - **stream QR code:** shows the code again. **stream status** shows the size and how many are watching.
  - Works without an output window. Unwarped, with the background colour. Picture only: no sound.
  - **Delay:** about 0.1–0.25 s on a typical network. If the music plays from the Mac and the visuals on a remote screen, they'll be slightly behind.
  - **In the browser:** tap or click the picture for fullscreen. If the stream stops (stream switched off, PatchFlow closed, Wi-Fi drops), the page says so and reconnects by itself.
  - The Output encodes only while someone is watching. Each extra viewer costs another encode, so for many screens, a few viewers per output is the comfortable limit.

---

## Recipes

- **Shape that kicks with the drum:** Audio In `bass` → Map (gain 0.8, release 0.3) → Shape `size`. Shape → Glow → Output.
- **Snare flashes:** Audio In `spectrum` → **Band** (low 2000, high 5000). Band `hit` → **Strobe** `trigger` (mode invert, amount 0.6), placed just before the Output.
- **Change look every 4 bars:** Audio In `beat` → **BPM Clock** (follow sync input). Clock `beat` → **Trigger** (every 16, mode step, steps 4) → **Switcher** `select`, with four different chains in a b c d.
- **Tempo-locked motion:** BPM Clock `beats` → **LFO** `beats` (rate 0.25 = one sweep per bar) → Transform `rotate` or Kaleidoscope `rotation`.
- **MilkDrop-style tunnel:** Shape (ring) → **Feedback** (zoom 1.03, rotate 0.02, hueShift 0.02) → Glow. Wire bass into Feedback `zoom`.
- **Logo stencil:** Image (an SVG) → **Edges** → Glow; Image → **Particles** (shape *map (alpha)*, mode 2d); Video In + Image → **Blend** (mode *mask*).
- **3D spectrum ring:** Audio In `spectrum` → **3D Object** `spectrum`, with shape box, copies 32, layout ring, bands 2.
- **Fireworks on the kick:** Audio In `beat` → Particles `trigger`, shape fireworks. Or a BPM Clock `beat` → Trigger (every 4) for one shell a bar.
- **Live camera time-smear:** Video In (camera) → **Slit-scan** (top → bottom) → Colour.
- **Joy Division:** Audio In `spectrum` → **Spectrogram** (mode 2d waterfall) → **Ridgelines** (fill black, soften 0.4): a scrolling mountain range of the music.
- **Psychedelic mandala (UV-poster / festival look):** Shape (grid) → **Kaleidoscope** → **Contours** (density 12, lines 0.3, sat 0.65). Wire Audio In `bass` into Contours `flow` so the bands surge on the drops, and an LFO into Kaleidoscope `rotation`.
- **Dancer controls the visuals:** Video In (camera) → **Body Tracking**. `right hand y` → Twirl `amount`, `left hand x` → Shape `hue`. Body Tracking `out` → **Feedback** for a trail of the dancer, over a Noise field with Blend.
- **Projection mapping:** Output → **edit warp**, drag the corners onto the surface, then turn edit warp off. **warp** stays on.
- **Stream to Twitch / YouTube:** Output → **syphon** on → in OBS add *Syphon Client* "PatchFlow – Output N".
- **Music-video cuts:** Video In (a long clip, a keyframe every 15 frames) with Audio In `beat` → Trigger (every 4) `pulse` → Video In `cut`: a jump to a new moment every bar, playing on between cuts.
- **Scratch a video to the beat:** Video In (an every-frame-keyframe copy, see Video In) with **playback** position. Audio In `bass` → Map (gain 0.5, release 0.4) → `position`. Every kick jumps forward, and the release drifts it back.
- **Lyrics on the beat:** Text → **load text file** (one lyric per line). BPM Clock `beat` → Trigger (every 4) `pulse` → Text `next`: a new line every bar. For lyrics timed to the song itself, load a `.lrc` file instead (see Text).
- **Heavier in the drops:** Audio In `intensity` → **Glitch** `amount` (or Feedback `zoom`, Glow `amount`): calm through the breakdown, wild in the drop. Or `intensity` → **Crossfade** `fade` with a calm chain in `a` and a heavy one in `b`: the look slides over as each drop builds.
- **A melody in colour:** Audio In `pitch` → Shape `hue`. Each note gets its own colour (C red … through the rainbow).
- **Patterned pulses:** BPM Clock `beats` → **Sequencer** `beats` (rate 2, steps 8; paint a rhythm). `out` → Map (release 0.15) → Shape `size`, or `pulse` → Strobe `trigger`.
- **Your logo in 3D:** 3D Object → **load model** (a GLB of your logo), copies 12, layout ring, spinY 0.3, with Audio In `spectrum` → `spectrum` and bands 1.
- **Song moments:** set up a look and **Shift+1**, another and **Shift+2**… then press **1, 2…** live with morph 2 s.

---

## Files, formats and permissions

- **Scenes** are `.patchflow` files (JSON; `.avscene` files from before the rename open too, same format): nodes, wires, groups, slider values, MIDI mappings, phone-remote controls, warp corners, snapshots and resolution. Media files are stored by path and devices by name, then reconnected on load. Scenes saved by the older litegraph version of the app open and convert automatically.
- **Prefabs** are scene files too, kept in *Documents/PatchFlow/Prefabs* (see *Prefabs* under *The editor*). Dropping a `.patchflow` onto the canvas inserts it into the open scene instead of replacing it.
- **Opening from Finder:** double-click a `.patchflow` (or `.avscene`) file, use *Open With › PatchFlow*, or drop one on PatchFlow's Dock icon. It opens in PatchFlow whether or not the app is already running, the same as **Open…**. (This works in the packaged app; macOS learns the file type once the app has been opened from /Applications.) On Windows and Linux, double-clicking a scene while PatchFlow is running opens it in the running copy instead of starting a second one.
- **Scene bundles** (**Bundle…** in the toolbar): copies the scene and every media file it uses into one folder, ready to move to another computer, and (ticked by default) a `.zip` of that folder next to it. The dialog lists each file first: which nodes use it, its size, the total, and any that are missing (those are left out, and their nodes report them on load as before). It saves `Name/Name.patchflow` plus `Name/assets/…`:
  - image sequences keep their folder (only the images in it are copied), a `.gltf` gets its own folder with the `.bin` and textures it points to, an `.obj` its own folder with its `.mtl` and colour texture, and two different files with the same name are renamed (`clip-2.mp4`) so nothing is overwritten;
  - inside a bundle the scene stores paths as `assets/…`, relative to the scene file, so the folder works wherever it's unzipped. Saving a scene that sits next to its `assets` folder keeps those paths relative, so an opened bundle stays a bundle after you edit and save it;
  - the scene you're working on is not changed and stays the open file; a bundle never overwrites an existing folder or .zip.
- **Autosave:** the current session is kept every 5 seconds and restored on launch, so a crash or accidental quit doesn't lose work.
- **Recordings:** `~/Movies/PatchFlow Recordings/PatchFlow <date time>.webm`.
- **Media:**
  - **Audio:** mp3, wav, ogg, flac, m4a, aac, aif, plus the soundtrack of a video file.
  - **Video:** mp4, webm, mov, m4v, mkv, encoded as H.264, HEVC, VP9 or AV1 (not ProRes or MJPEG).
  - **Images:** png, jpg, gif, webp, avif, bmp, svg, or a folder of png / jpg / webp / avif / bmp frames as an image sequence.
  - **SVG as lines:** the Curve node traces an SVG's paths as an oscilloscope beam (dropped on a Curve node; dropped on empty canvas it opens as an Image).
  - **3D models:** glb, gltf (with its .bin and textures alongside), obj (with its .mtl and colour texture alongside), stl.
  - **Text:** txt, md, lrc (Text node, one line per line).
  - Every file dialog also has **All files**; a node tells you if it can't play something.
  - Drag files (or an image folder) from Finder onto a node, or onto empty canvas to create the right one.
- **macOS permissions** are asked for only when something needs them, never at launch:
  - **Microphone:** when you pick a mic or line-in as an Audio In source (audio files need nothing).
  - **Camera:** when you pick a camera as a Video In source.
  - **Screen Recording:** when you choose `screen / window…` on Video In, or `system audio` on Audio In. Without it macOS sends black frames; allow it in System Settings › Privacy & Security.
  - Each new build of the app is ad-hoc signed, so macOS treats it as a new app and asks once more after you install an update.
  - **MIDI**: works without asking.
  - **Incoming network connections:** when you first use the phone remote or **stream** (macOS firewall, if it's on).

---

## Keyboard shortcuts

On Windows and Linux read **⌘** as **Ctrl** and **⇧⌘** as **Ctrl+Shift**; the menus, toolbar tooltips and right-click items say which key this machine uses.

| Key | Where | Does |
|---|---|---|
| ⌘S / ⇧⌘S / ⌘O | anywhere | save / save as / open |
| F | editor | fit everything in view |
| P | editor | show / hide preview |
| B | editor | bypass the selected nodes (again: turn them back on) |
| W | editor | show / hide signal wires |
| Q | editor | straighten the wires into the selected nodes (moves them up or down) |
| ⌘F | editor | find a node by name or type: Enter jumps to the next match (⇧Enter: previous), Esc closes |
| G | editor | snap to grid on / off (hold Alt while dragging to move freely) |
| . | editor, output windows | blackout on / off: every Output goes black |
| , (hold) | editor, output windows | flash: every Output goes full white while held |
| 1–8 / Shift+1–8 | editor | recall / store snapshot |
| ⌘Z / ⇧⌘Z (⌘Y) | anywhere | undo / redo (in a text box: text undo) |
| ⌘A | editor | select all nodes |
| ⌘C / ⌘X / ⌘V / ⌘D | editor | copy / cut / paste / duplicate nodes (in a text box: text) |
| drag on empty canvas | editor | box-select |
| two-finger scroll, Space-drag, middle-drag | editor | pan |
| pinch, ⌘-scroll | editor | zoom |
| Delete / Backspace | editor | delete selected nodes or wires (on a focused slider: reset it) |
| 0 | focused slider | set to 0 |
| Shift + click | editor | add / remove a node from the selection |
| ⌘/Ctrl + Enter | Custom shader code | apply |
| Esc | output window | close it (leaving fullscreen properly) |
| F | output window | toggle fps readout |
| 1–8 / Shift+1–8 | output window | recall / store snapshot (so you can switch looks with a fullscreen output focused) |
| Enter | set list open | go: fade the cued scene in |
| ↑ / ↓ | set list open | cue the previous / next scene |

---


---

## Long shows and recovery

PatchFlow is built to run unattended for hours or days:
- **The display never sleeps while an output window is open** (macOS's display sleep is held off; it's released when the last output closes). The Mac's own lock screen or a scheduled shutdown still apply.
- **If the graphics driver resets** (it can happen when displays are plugged in or out mid-show), the picture is rebuilt automatically, usually within a second. If the GPU doesn't come back within 3 seconds, the editor reloads itself.
- **If the editor page crashes or is reloaded**, the patch comes back from the autosave (at most 5 seconds old) and **the output windows that were open reopen on their screens**, without the start panel. It gives up after 3 recoveries in a minute rather than looping. Feedback trails and simulations restart from empty.
- **Time-based animation stays smooth indefinitely:** the shaders' clock wraps every 4 hours (one tiny jump each time), because 32-bit time turns steppy after about a day. Sliders, LFOs and the BPM Clock use full-precision time and never jump.
- **Measured on an M4 Pro:** a 10-minute soak of a 17-node stress patch held steady memory (JavaScript heap 30 MB, renderer process about 260 MB), and loading scenes 56 times in a row leaves nothing behind.

## Known limits

- **NDI isn't supported.** The only Node binding is unmaintained and needs NewTek's SDK. Syphon covers macOS app-to-app.
- **Each screen copies the image once per frame.** Every output window and the preview gets a full-resolution GPU copy. Several 4K outputs at once may need a faster machine.
- **Frame history is half resolution** (32 frames; Slit-scan, Echo, RGB delay, Motion), to save memory.
- **Fluid** swirls the previous frame with noise rather than simulating real fluid.
- **Compressed audio files over 300 MB** get a plain progress bar instead of a waveform (WAVs of any size are fine).
- **Screen capture and system audio need macOS Screen Recording permission** (system audio also needs macOS 13 or later).
- **Set list:** while a scene is cued it runs beside the live one (about 10 preview frames a second, plus anything it computes), so a very heavy scene can cost some fps until it goes live. Its videos start playing when it's cued.
- **MIDI has only been tested with simulated messages here.**
- **3D models** keep their shape and one colour texture: other materials and textures, animation and skinning are dropped, and compressed (Draco / meshopt) glTF isn't decoded.
- **Scrubbing video** (Video In position mode) is only as smooth as the file's keyframes allow: files with keyframes seconds apart update a few times a second. An every-frame-keyframe copy (`ffmpeg … -g 1`, see Video In) or an image sequence scrubs smoothly.
- **ProRes and MJPEG video can't be played**; use H.264, HEVC, VP9 or AV1.
- **Phone remote and streams are local-network only** (no internet relay), and the pairing link changes each launch. Venue Wi-Fi that isolates devices from each other ("client isolation", common on guest networks) blocks them; use your own router or the Mac's Ethernet.
- **Streams are video only** and use VP8. They've been tested with Chromium browsers; Safari on iPhone / iPad should work (it has the same WebRTC support) but hasn't been tested here.
- **Body Tracking** follows one person's wrists and nose only: no fingers, face expressions or multiple people. It needs the person reasonably visible; dark rooms and very small figures lose them. Its mask is worked out at 256 pixels, so fine detail like loose hair is approximate, and where clothes match the background closely the edge can take a little of it.
- **Audio In `pitch`** follows the loudest note, which suits melodies and sparse music better than dense mixes. It isn't chord or key detection.

## Thanks

- **[Lite5h4dow](https://github.com/Lite5h4dow)**:
  - reading the tempo written inside audio files (Audio In's `bpm` output and the BPM Clock locking to the song), new in 1.2.0;
  - shortcuts that use Ctrl on Windows and Linux, and the File menu, new in 1.4.0;
  - the Linux build's scene file types and testing, and the Nix flake, new in 1.4.0.

## Licence

Copyright © 2026 Paul Canning. **All rights reserved.** PatchFlow is proprietary: it may not be copied, modified, reverse-engineered or redistributed without written permission. See [`LICENSE`](LICENSE). Third-party components keep their own licences: see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
