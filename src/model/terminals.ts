import { buildTopology, type CircuitNode, type Conductor } from './topology'
import { canPlace } from './layout'
import { crossSectionFor, defaultKind, ratedCurrent, terminalWidthMm, TERMINAL_KINDS, type TerminalKind } from './terminalTypes'
import type { DeviceTemplate, Distribution, PlacedDevice, TerminalEdits } from './types'

/**
 * Klemmenplan: eine Klemmleiste je RCD, Stromkreise ohne RCD auf einer eigenen Leiste.
 * Je Abgang L, N, PE (Drehstrom L1, L2, L3, N, PE); jeder Aktorkanal bekommt eigene Klemmen.
 * Die Belegung wird immer neu erzeugt, Bearbeitungen (TerminalEdits) werden darübergelegt.
 */

export const DIRECT_STRIP = 'direkt'
/** Endplatte und zwei Endhalter in mm. */
export const STRIP_END_MM = 20
const TE_MM = 17.5

export interface Terminal {
  key: string
  /** Fortlaufende Nummer in der Leiste, 1-basiert. */
  number: number
  label: string
  conductor: string
  /** Ziel innen, z. B. "-F1.1". */
  internal: string
  /** Ziel außen, z. B. "Küche Steckdosen". */
  target: string
  auto: boolean
  /** Gerät, das die Klemme speist (nur automatische Klemmen). */
  deviceId?: string
  edited: boolean
  kind: TerminalKind
  crossSectionMm2: number
  /** Querschnitt aus der Absicherung abgeleitet (nicht von Hand gesetzt). */
  crossSectionAuto: boolean
  /** Bemessungsstrom der Absicherung, falls bekannt. */
  protectionA?: number
  /** Bemessungsstrom der Klemme kleiner als die Absicherung. */
  overloaded: boolean
}

type Base = Pick<Terminal, 'key' | 'conductor' | 'internal' | 'target' | 'auto' | 'deviceId' | 'protectionA'> & { cableMm2?: number }

export interface Bridge {
  id: string
  keys: string[]
  /** Positionen (0-basiert) der verbundenen Klemmen. */
  indices: number[]
}

export interface TerminalStrip {
  key: string
  designation: string
  /** BMK des RCD oder "ohne RCD". */
  feeder: string
  terminals: Terminal[]
  bridges: Bridge[]
  removedCount: number
  widthTE: number
}

function stripOf(node: CircuitNode): CircuitNode | null {
  for (let p = node.parent; p; p = p.parent) if (p.device.spec.category === 'rcd') return p
  return null
}

function isOutgoing(node: CircuitNode): boolean {
  const c = node.device.spec.category
  return (c === 'ls' || c === 'rcbo' || c === 'schuetz') && node.children.length === 0
}

/** Breite der Klemmen in mm; mehrstöckige Klemmen teilen sich ein Gehäuse. */
export function terminalsWidthMm(terminals: Pick<Terminal, 'kind' | 'crossSectionMm2'>[]): number {
  let mm = 0
  for (let i = 0; i < terminals.length; ) {
    const t = terminals[i]
    let n = 1
    while (n < TERMINAL_KINDS[t.kind].levels && terminals[i + n]?.kind === t.kind) n += 1
    mm += Math.max(...terminals.slice(i, i + n).map((x) => terminalWidthMm(x.kind, x.crossSectionMm2)))
    i += n
  }
  return mm
}

export function stripWidthTE(widthMm: number): number {
  return Math.max(1, Math.ceil((widthMm + STRIP_END_MM) / TE_MM))
}

export function buildTerminalPlan(dist: Distribution): TerminalStrip[] {
  const topo = buildTopology(dist)
  const edits: TerminalEdits = dist.terminals ?? {}
  const changed = edits.changed ?? {}

  // Leisten in Leserichtung der RCDs, Leiste ohne RCD zuletzt
  const order: { key: string; feeder: string }[] = []
  const auto = new Map<string, Base[]>()
  for (const node of topo.nodes.values()) {
    if (node.device.spec.category === 'rcd') {
      order.push({ key: node.device.id, feeder: `FI ${node.device.designation}` })
      auto.set(node.device.id, [])
    }
  }
  order.push({ key: DIRECT_STRIP, feeder: 'ohne RCD' })
  auto.set(DIRECT_STRIP, [])

  for (const node of topo.nodes.values()) {
    if (!isOutgoing(node)) continue
    const strip = stripOf(node)?.device.id ?? DIRECT_STRIP
    const outputs = node.controllers.length > 0 ? node.controllers : [null]
    const three = node.conductors.includes('L2') && node.conductors.includes('L3')
    outputs.forEach((ctl, i) => {
      const bmk = outputs.length > 1 ? `${node.device.designation}.${i + 1}` : node.device.designation
      const target = ctl?.description || node.device.circuit.description
      const roles = three ? ['L1', 'L2', 'L3', 'N', 'PE'] : ['L', 'N', 'PE']
      for (const role of roles) {
        const conductor: Conductor | 'PE' = role === 'L' ? (node.phase ?? 'L1') : (role as Conductor | 'PE')
        const internal =
          role === 'PE' ? 'PE-Schiene' : role === 'N' && !node.switched.includes('N') ? `N ${stripOf(node)?.device.designation ?? 'Schiene'}` : bmk
        auto.get(strip)!.push({
          key: `${node.device.id}/${i}/${role}`,
          conductor,
          internal: ctl ? `${internal}${role.startsWith('L') ? ` über ${ctl.device.designation}/${ctl.channel}` : ''}` : internal,
          target,
          auto: true,
          deviceId: node.device.id,
          protectionA: node.device.spec.ratedCurrentA,
          cableMm2: node.device.circuit.cableCrossSectionMm2,
        })
      }
    })
  }
  const strips: TerminalStrip[] = []
  for (const { key, feeder } of order) {
    let removedCount = 0
    const list: Base[] = []
    for (const t of auto.get(key)!) {
      if (changed[t.key]?.removed) removedCount += 1
      else list.push(t)
    }
    for (const x of (edits.extra ?? []).filter((e) => e.stripKey === key)) {
      const t: Base = { key: x.key, conductor: x.conductor ?? '', internal: '', target: x.target ?? '', auto: false }
      const at = x.afterKey ? list.findIndex((e) => e.key === x.afterKey) : -1
      if (at >= 0) list.splice(at + 1, 0, t)
      else list.push(t)
    }
    if (list.length === 0) continue
    const terminals: Terminal[] = list.map((t, i) => {
      const c = t.auto ? changed[t.key] : (edits.extra ?? []).find((e) => e.key === t.key)
      const conductor = (t.auto && c?.conductor) || t.conductor
      const kind = c?.kind ?? defaultKind(conductor)
      const autoMm2 = crossSectionFor(t.protectionA, t.cableMm2, kind)
      const crossSectionMm2 = c?.crossSectionMm2 ?? autoMm2
      const { cableMm2: _cable, ...rest } = t
      return {
        ...rest,
        number: i + 1,
        label: c?.label || String(i + 1),
        conductor,
        target: c?.target ?? t.target,
        kind,
        crossSectionMm2,
        crossSectionAuto: c?.crossSectionMm2 === undefined,
        overloaded: t.protectionA !== undefined && (ratedCurrent(crossSectionMm2) ?? Infinity) < t.protectionA,
        edited:
          t.auto &&
          !!c &&
          (c.label !== undefined || c.conductor !== undefined || c.target !== undefined || c.kind !== undefined || c.crossSectionMm2 !== undefined),
      }
    })
    const pos = new Map(terminals.map((t, i) => [t.key, i]))
    const bridges: Bridge[] = (edits.bridges ?? [])
      .filter((b) => b.stripKey === key)
      .map((b) => ({ id: b.id, keys: b.keys.filter((k) => pos.has(k)), indices: b.keys.flatMap((k) => (pos.has(k) ? [pos.get(k)!] : [])).sort((a, c) => a - c) }))
      .filter((b) => b.indices.length >= 2)
    strips.push({ key, designation: '', feeder, terminals, bridges, removedCount, widthTE: stripWidthTE(terminalsWidthMm(terminals)) })
  }
  strips.forEach((s, i) => (s.designation = `-X${i + 1}`))
  return strips
}

/** Katalogeintrag, mit dem eine Klemmleiste im Aufbau gesetzt wird. */
export function stripTemplate(strip: TerminalStrip): DeviceTemplate {
  return {
    id: `strip-${strip.key}`,
    category: 'klemme',
    label: `Klemmleiste ${strip.designation} (${strip.terminals.length} Klemmen)`,
    widthTE: strip.widthTE,
  }
}

/** Leisten ohne entfernte Klemmen, um entfernte wiederherzustellen. */
export function removedKeys(dist: Distribution, stripKey: string): string[] {
  const changed = dist.terminals?.changed ?? {}
  const all = buildTerminalPlan({ ...dist, terminals: { ...dist.terminals, changed: {} } }).find((s) => s.key === stripKey)
  return all ? all.terminals.filter((t) => t.auto && changed[t.key]?.removed).map((t) => t.key) : []
}

/**
 * Gleicht die im Aufbau gesetzten Klemmleisten mit dem Klemmenplan ab:
 * BMK, Bezeichnung und Breite (soweit Platz ist). Andere Klemmen mit gleichem BMK werden umbenannt.
 */
export function syncStrips(dist: Distribution): Distribution {
  const hasStripDevice = dist.fields.some((f) => f.rows.some((r) => r.devices.some((d) => d.stripKey)))
  const strips = buildTerminalPlan(dist)
  const byKey = new Map(strips.map((s) => [s.key, s]))
  const reserved = new Set(strips.map((s) => s.designation))
  const otherX = dist.fields.flatMap((f) => f.rows.flatMap((r) => r.devices)).filter((d) => !d.stripKey && /^-X\d+$/.test(d.designation))
  if (!hasStripDevice && !otherX.some((d) => reserved.has(d.designation))) return dist

  const used = new Set([...reserved, ...otherX.map((d) => d.designation)])
  let n = strips.length
  let changed = false
  const fields = dist.fields.map((f) => ({
    ...f,
    rows: f.rows.map((row) => ({
      ...row,
      devices: row.devices.map((d): PlacedDevice => {
        if (!d.stripKey) {
          if (!reserved.has(d.designation) || d.spec.category !== 'klemme') return d
          do n += 1
          while (used.has(`-X${n}`))
          used.add(`-X${n}`)
          changed = true
          return { ...d, designation: `-X${n}` }
        }
        const strip = byKey.get(d.stripKey)
        if (!strip) {
          const label = 'Klemmleiste (nicht mehr im Klemmenplan)'
          if (d.spec.label === label) return d
          changed = true
          return { ...d, spec: { ...d.spec, label } }
        }
        const fits = canPlace(row, d.startTE, strip.widthTE, d.id)
        const widthTE = fits ? strip.widthTE : d.spec.widthTE
        const label = stripTemplate(strip).label
        if (d.designation === strip.designation && d.spec.widthTE === widthTE && d.spec.label === label) return d
        changed = true
        return { ...d, designation: strip.designation, spec: { ...d.spec, widthTE, label } }
      }),
    })),
  }))
  return changed ? { ...dist, fields } : dist
}
