// Set list: switching whole scenes live without a gap (pure; tested in test/setlist.test.ts, driven by ../setlist.ts).
// The live scene's "rig" (Audio In, Output) is never reloaded: the music keeps playing and the screens stay open.
// Everything else of the next scene (its "look") is added beside the current one under fresh ids, so it can warm up
// (cue), then fade in on the Output through a Crossfade (go), and finally the old look is dropped (final).
// Each step is a whole-graph state for Graph.applyState, which only changes what differs.

export type Info = { id: number; type: string; pos: [number, number]; group?: number | null; [k: string]: any }
export type LinkInfo = { id?: number; from: number; out: string; to: number; in: string }
export type State = { nodes: Info[]; links: LinkInfo[]; groups: { id: number; pos: [number, number]; [k: string]: any }[] }

export const RIG = ['audio/Audio In', 'output/Output']
const OUTPUT = 'output/Output'
const isRig = (n?: Info) => !!n && RIG.includes(n.type)
const feedOf = (s: State, outputId: number) => s.links.find((l) => l.to === outputId && l.in === 'in')
const maxId = (s: State) => Math.max(0, ...s.nodes.map((n) => n.id), ...s.groups.map((g) => g.id))
// new links carry no id: the graph numbers them, so they can't clash with wires made while a scene is cued
const fresh = ({ from, out, to, in: inp }: LinkInfo): LinkInfo => ({ from, out, to, in: inp })

export type Prepared = {
  ids: Map<number, number> // scene node id → its id here (a rig node maps onto the live rig node of its type)
  look: Info[] // the scene's own nodes, renumbered, at their saved positions
  lookIds: Set<number>
  links: LinkInfo[] // the scene's wires, renumbered, except those into the rig
  rigLinks: LinkInfo[] // its wires into rig inputs (other than an Output's picture): connected once it's live
  feed: LinkInfo | null // what the scene's first Output showed: shown on every live Output that has no match of its own
  feeds: Map<number, LinkInfo> // live Output id → what the scene's matching Output showed
  groups: State['groups']
  gids: Map<number, number> // scene group id → its id here
  rigAt: Map<number, Info> // live rig id → the scene's rig node it stands in for (its place in the scene)
}

/** Fit a scene to the live one: its rig nodes become the live rig's (by type, in order), the rest get new ids. */
export function prepare(live: State, scene: State): Prepared {
  const ids = new Map<number, number>(), gids = new Map<number, number>(), rigAt = new Map<number, Info>()
  for (const type of RIG) {
    const mine = live.nodes.filter((n) => n.type === type)
    scene.nodes.filter((n) => n.type === type).forEach((n, i) => mine[i] && (ids.set(n.id, mine[i].id), rigAt.set(mine[i].id, n)))
  }
  let next = maxId(live)
  for (const g of scene.groups) gids.set(g.id, ++next)
  for (const n of scene.nodes) if (!ids.has(n.id)) ids.set(n.id, ++next)
  const lookIds = new Set([...ids.values()].filter((id) => !rigAt.has(id)))
  const look = scene.nodes.filter((n) => lookIds.has(ids.get(n.id)!)).map((n) => ({ ...n, id: ids.get(n.id)!, group: n.group != null ? gids.get(n.group) ?? null : null }))
  const liveById = new Map(live.nodes.map((n) => [n.id, n]))
  const links: LinkInfo[] = [], rigLinks: LinkInfo[] = [], feeds = new Map<number, LinkInfo>()
  for (const l of scene.links) {
    const m = { from: ids.get(l.from)!, out: l.out, to: ids.get(l.to)!, in: l.in }
    if (m.from == null || m.to == null) continue
    const into = lookIds.has(m.to) ? null : liveById.get(m.to)
    if (!into) links.push(m)
    else if (into.type === OUTPUT && m.in === 'in') feeds.set(m.to, m)
    else rigLinks.push(m)
  }
  // a scene with no Output of its own still shows: its first Output's picture, or failing that, nothing
  const firstOut = scene.nodes.find((n) => n.type === OUTPUT)
  const firstFeed = firstOut && scene.links.find((l) => l.to === firstOut.id && l.in === 'in')
  const feed = firstFeed ? { from: ids.get(firstFeed.from)!, out: firstFeed.out, to: -1, in: 'in' } : null
  const groups = scene.groups.map((g) => ({ ...g, id: gids.get(g.id)! }))
  return { ids, look, lookIds, links, rigLinks, feed, feeds, groups, gids, rigAt }
}

/** The live scene plus the cued look, set off to the right of it in the editor. */
export function cueState(live: State, p: Prepared): State {
  const right = Math.max(0, ...live.nodes.map((n) => n.pos[0] + 400), ...live.groups.map((g) => g.pos[0] + (g.size?.[0] ?? 0))) + 400
  const left = Math.min(Infinity, ...p.look.filter((n) => n.group == null).map((n) => n.pos[0]), ...p.groups.map((g) => g.pos[0]))
  const dx = right - (isFinite(left) ? left : 0)
  const shift = <T extends { pos: [number, number] }>(o: T): T => ({ ...o, pos: [o.pos[0] + dx, o.pos[1]] })
  return { nodes: [...live.nodes, ...p.look.map((n) => (n.group == null ? shift(n) : n))], links: [...live.links, ...p.links], groups: [...live.groups, ...p.groups.map(shift)] }
}

/** Cueing something else instead: the cued look goes again. */
export const uncueState = (cur: State, p: Prepared): State => ({
  nodes: cur.nodes.filter((n) => !p.lookIds.has(n.id)),
  links: cur.links.filter((l) => !p.lookIds.has(l.from) && !p.lookIds.has(l.to)),
  groups: cur.groups.filter((g) => !p.groups.some((x) => x.id === g.id))
})

/** What each live Output should show once the cued scene is live. */
const feedFor = (p: Prepared, outputId: number) => {
  const f = p.feeds.get(outputId) ?? p.feed
  return f && { ...f, to: outputId }
}

/** The cued look crossfading in: a Crossfade between each live Output and what it shows. Returns their ids. */
export function goState(cur: State, p: Prepared): { state: State; fades: number[] } {
  let next = maxId(cur)
  const nodes = [...cur.nodes], links = [...cur.links], fades: number[] = []
  for (const o of cur.nodes.filter((n) => n.type === OUTPUT)) {
    const to = feedFor(p, o.id), old = feedOf(cur, o.id)
    if (!to) continue
    if (old) links.splice(links.indexOf(old), 1)
    else {
      links.push(to) // nothing on screen yet: no fade needed
      continue
    }
    const x = ++next
    fades.push(x)
    nodes.push({ id: x, type: 'mix/Crossfade', title: 'Set list fade', pos: [o.pos[0] - 260, o.pos[1] + 220], properties: {}, flags: {} })
    links.push({ from: old.from, out: old.out, to: x, in: 'a' }, { from: to.from, out: to.out, to: x, in: 'b' }, { from: x, out: 'out', to: o.id, in: 'in' })
  }
  return { state: { ...cur, nodes, links }, fades }
}

/** Only the rig and the new look remain, laid out as the scene was saved (the rig where the scene had its own). */
export function finalState(cur: State, p: Prepared): State {
  const keep = (id: number) => p.lookIds.has(id) || isRig(cur.nodes.find((n) => n.id === id))
  const nodes = cur.nodes
    .filter((n) => keep(n.id))
    .map((n) => {
      const saved = p.look.find((x) => x.id === n.id) ?? p.rigAt.get(n.id) // the scene's own layout
      return saved ? { ...n, pos: saved.pos, group: saved.group != null ? (p.lookIds.has(n.id) ? saved.group : p.gids.get(saved.group) ?? null) : null } : n
    })
  const outputs = nodes.filter((n) => n.type === OUTPUT)
  const links = [
    ...cur.links.filter((l) => keep(l.from) && keep(l.to) && !(outputs.some((o) => o.id === l.to) && l.in === 'in')),
    ...p.rigLinks.map(fresh),
    ...outputs.flatMap((o) => (feedFor(p, o.id) ? [fresh(feedFor(p, o.id)!)] : []))
  ]
  // a rig input the new look wires replaces the old look's wire (an input takes one wire)
  const seen = new Set<string>()
  const unique = links.reverse().filter((l) => !seen.has(`${l.to}:${l.in}`) && seen.add(`${l.to}:${l.in}`)).reverse()
  return { nodes, links: unique, groups: p.groups }
}

/** The scene's snapshots, keyed by the ids its nodes have here. */
export const remapSnapshots = (snaps: any[] | undefined, p: Prepared) =>
  (snaps ?? []).map((s) => s && Object.fromEntries(Object.entries(s).flatMap(([id, v]) => (p.ids.has(Number(id)) ? [[p.ids.get(Number(id)), v]] : []))))

// ---- auto mode: the scenes in order, each for a set time

/** The scene to play after `live`: the next in the list (the first after the last), skipping `skip`; -1 if none. */
export function nextIndex(paths: string[], live: string | null, skip: Set<string>) {
  const at = paths.indexOf(live!)
  for (let k = 1; k <= paths.length; k++) {
    const i = (at + k) % paths.length
    if (!skip.has(paths[i]) && paths[i] !== live) return i
  }
  return -1
}

/**
 * What auto mode does now, `left` seconds before the change: cue the next scene `lead` seconds ahead (at most half the
 * time each scene plays, so short times still work), then go once the time is up and the cued scene has warmed up.
 */
export function autoAction(left: number, every: number, cued: boolean, warm: boolean, lead = 5): 'cue' | 'go' | null {
  if (!cued) return left <= Math.min(lead, every / 2) ? 'cue' : null
  return left <= 0 && warm ? 'go' : null
}

/** A transition for a fade: `style`, or for "random" any other than the last one used. */
export function pickStyle(style: string, all: string[], last: string | null, rand = Math.random) {
  if (style !== 'random') return style
  const pool = all.filter((s) => s !== last)
  return pool[Math.floor(rand() * pool.length)] ?? all[0]
}
