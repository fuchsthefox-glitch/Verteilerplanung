import type { CircuitNode, Conductor, Topology } from '../model/topology'

/**
 * Geometrie der Schaltpläne. Baumdarstellung von oben nach unten:
 * Einspeisung → Hauptschalter → RCD → Endstromkreise, jede Ebene ein Band.
 */

export type PlanMode = 'einpolig' | 'allpolig'

export const SUPPLY_H = 70
export const BAND_H = 170
export const TEXT_H = 170

export interface Geometry {
  mode: PlanMode
  colW: number
  marginLeft: number
}

export function geometry(mode: PlanMode): Geometry {
  return mode === 'einpolig' ? { mode, colW: 84, marginLeft: 20 } : { mode, colW: 124, marginLeft: 50 }
}

const SLOT_ORDER: (Conductor | 'PE')[] = ['L1', 'L2', 'L3', 'N', 'PE']

/** x-Position eines Leiters in einer Spalte. Einpolig: alle Leiter auf einer Linie. */
export function slotX(g: Geometry, left: number, c: Conductor | 'PE'): number {
  return g.mode === 'einpolig' ? left + 16 : left + 12 + SLOT_ORDER.indexOf(c) * 11
}

/** Rechte Spalte für Zusatzsymbole (I>, IΔ, Spule) und Beschriftung. */
export function attachX(g: Geometry, left: number): number {
  return g.mode === 'einpolig' ? left + 26 : left + 66
}

/** y-Lage einer Sammelschiene eines Leiters relativ zur Basis. */
export function busOffset(g: Geometry, c: Conductor | 'PE'): number {
  return g.mode === 'einpolig' ? 0 : SLOT_ORDER.indexOf(c) * 8
}

export function bandTop(depth: number): number {
  return SUPPLY_H + (depth - 1) * BAND_H
}

export interface Placed {
  node: CircuitNode
  depth: number
  left: number
  /** Linke Kante der letzten Kindspalte (für die Sammelschiene). */
  lastChildLeft?: number
}

export interface Layout {
  g: Geometry
  placed: Placed[]
  rootsLeft: number[]
  maxDepth: number
  width: number
  yTerm: number
  yTextEnd: number
  yPE: number
  height: number
}

export function computeLayout(topo: Topology, mode: PlanMode): Layout {
  const g = geometry(mode)
  const placed: Placed[] = []
  let maxDepth = 1
  let cursor = g.marginLeft

  const place = (node: CircuitNode, depth: number): number => {
    maxDepth = Math.max(maxDepth, depth)
    const left = cursor
    const entry: Placed = { node, depth, left }
    placed.push(entry)
    if (node.children.length === 0) {
      cursor += g.colW * Math.max(1, node.controllers.length)
    } else {
      let last = left
      node.children.forEach((c) => {
        last = place(c, depth + 1)
      })
      entry.lastChildLeft = last
    }
    return left
  }

  const rootsLeft = topo.roots.map((r) => place(r, 1))
  const hasControl = [...topo.nodes.values()].some((n) => n.controllers.length > 0)
  const yTerm = bandTop(maxDepth) + (hasControl ? 250 : 128)
  const yTextEnd = yTerm + TEXT_H
  const yPE = yTextEnd + 14
  const width = Math.max(cursor + 20, 760)
  const height = yPE + 100
  return { g, placed, rootsLeft, maxDepth, width, yTerm, yTextEnd, yPE, height }
}
