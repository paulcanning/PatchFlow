import { res, setResolution } from './engine/gl'
import type { Graph } from './engine/graph'
import { loadSnapshots, snapshots } from './snapshots'

// version 2: this app's graph format. Version 1 files hold a litegraph graph; Graph.configure converts those.
export const serialize = (graph: Graph) => JSON.stringify({ version: 2, res: { ...res }, graph: graph.serialize(), snapshots })

export function load(graph: Graph, json: string) {
  const d = JSON.parse(json)
  if (![1, 2].includes(d.version) || !d.graph) throw new Error('Not an PatchFlow scene file')
  setResolution(d.res?.w ?? 1920, d.res?.h ?? 1080)
  loadSnapshots(d.snapshots)
  graph.configure(d.graph) // clears the old graph (nodes get onRemoved), rebuilds; nodes reload media in onConfigure
}
