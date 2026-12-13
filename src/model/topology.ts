import type { DeviceCategory, DeviceSpec, Distribution, Phase, PlacedDevice } from './types'

/**
 * Elektrische Struktur des Verteilers: wer speist wen, welche Leiter führt ein Abgang.
 * Grundlage für Übersichts- und Stromlaufplan sowie spätere VDE-Prüfungen.
 */

export type Conductor = Phase | 'N'

export const CONDUCTORS: Conductor[] = ['L1', 'L2', 'L3', 'N']
export const PHASES: Phase[] = ['L1', 'L2', 'L3']

export interface CircuitNode {
  device: PlacedDevice
  parent: CircuitNode | null
  children: CircuitNode[]
  /** Geführte Leiter (ohne PE). */
  conductors: Conductor[]
  /** Davon geschaltete bzw. geschützte Leiter. */
  switched: Conductor[]
  /** Außenleiter bei einphasigen Geräten. */
  phase?: Phase
  feedIsAuto: boolean
  phaseIsAuto: boolean
  /** Aktorkanäle, über die der Stromkreis geschaltet wird (nur gültige). */
  controllers: Controller[]
}

export interface Controller {
  device: PlacedDevice
  channel: number
  description?: string
}

export interface Topology {
  roots: CircuitNode[]
  nodes: Map<string, CircuitNode>
}

/** Geräte, die andere speisen dürfen, je Kategorie des gespeisten Geräts. */
export function allowedFeeders(category: DeviceCategory): DeviceCategory[] {
  if (category === 'hauptschalter') return []
  if (category === 'rcd' || category === 'uess') return ['hauptschalter']
  return ['hauptschalter', 'rcd']
}

/** Anzahl Außenleiter; 0 = kein Teil des Stromkreises (Klemme, Leerfeld). */
export function phaseCount(spec: DeviceSpec): 0 | 1 | 3 {
  if (spec.category === 'klemme' || spec.category === 'leerfeld' || !spec.poles) return 0
  return spec.poles === '1' || spec.poles === '1+N' || spec.poles === '2' ? 1 : 3
}

export function switchesNeutral(spec: DeviceSpec): boolean {
  return spec.poles === '1+N' || spec.poles === '2' || spec.poles === '3+N' || spec.poles === '4'
}

function readingOrder(dist: Distribution): PlacedDevice[] {
  return dist.fields.flatMap((f) => f.rows.flatMap((r) => [...r.devices].sort((a, b) => a.startTE - b.startTE)))
}

export function buildTopology(dist: Distribution): Topology {
  const all = readingOrder(dist)
  const ordered = all.filter((d) => phaseCount(d.spec) > 0)
  const actuators = new Map(all.filter(isActuator).map((d) => [d.id, d]))
  const byId = new Map(ordered.map((d) => [d.id, d]))
  const main = ordered.find((d) => d.spec.category === 'hauptschalter')

  const nodes = new Map<string, CircuitNode>()
  for (const d of ordered) {
    nodes.set(d.id, {
      device: d,
      parent: null,
      children: [],
      conductors: [],
      switched: [],
      feedIsAuto: true,
      phaseIsAuto: true,
      controllers: [],
    })
  }

  // 1. Einspeisung bestimmen
  let lastRcd: PlacedDevice | undefined
  const roots: CircuitNode[] = []
  for (const d of ordered) {
    const node = nodes.get(d.id)!
    const allowed = allowedFeeders(d.spec.category)
    const explicit = d.feedFromId ? byId.get(d.feedFromId) : undefined
    let parent: PlacedDevice | undefined
    if (explicit && explicit.id !== d.id && allowed.includes(explicit.spec.category)) {
      parent = explicit
      node.feedIsAuto = false
    } else if (d.spec.category !== 'hauptschalter') {
      parent = allowed.includes('rcd') && lastRcd ? lastRcd : main
    }
    if (d.spec.category === 'rcd') lastRcd = d
    for (const ctl of d.controlledBy ?? []) {
      const act = actuators.get(ctl.deviceId)
      if (act && ctl.channel >= 1 && ctl.channel <= (act.spec.channels ?? 0)) {
        node.controllers.push({ device: act, channel: ctl.channel, description: ctl.description })
      }
    }
    if (parent) {
      const p = nodes.get(parent.id)!
      node.parent = p
      p.children.push(node)
    } else {
      roots.push(node)
    }
  }

  // 2. Leiter und Phasenlage, in Baumreihenfolge (Eltern vor Kindern)
  let next = 0
  const assign = (node: CircuitNode) => {
    const spec = node.device.spec
    if (phaseCount(spec) === 3) {
      node.conductors = [...PHASES, 'N']
      node.switched = switchesNeutral(spec) ? [...PHASES, 'N'] : [...PHASES]
    } else {
      const parentPhase = node.parent?.phase
      if (parentPhase) {
        node.phase = parentPhase
      } else if (node.device.phase) {
        node.phase = node.device.phase
        node.phaseIsAuto = false
      } else {
        node.phase = PHASES[next % 3]
        next += 1
      }
      node.conductors = [node.phase, 'N']
      node.switched = switchesNeutral(spec) ? [node.phase, 'N'] : [node.phase]
    }
    node.children.forEach(assign)
  }
  roots.forEach(assign)

  return { roots, nodes }
}

/** Bus- oder Smart-Home-Gerät mit Kanälen, das Stromkreise schalten kann. */
export function isActuator(d: PlacedDevice): boolean {
  return (d.spec.category === 'knx' || d.spec.category === 'smarthome') && (d.spec.channels ?? 0) > 0 &&
    (d.spec.channelKind ?? 'ausgang') === 'ausgang' &&
    !d.spec.busSupplyMA
}

/** Alle Aktoren im Verteiler (für Auswahllisten). */
export function actuatorOptions(dist: Distribution): PlacedDevice[] {
  return readingOrder(dist).filter(isActuator)
}

/** Mögliche Einspeisungen für ein Gerät (für Auswahllisten). */
export function feederOptions(dist: Distribution, device: PlacedDevice): PlacedDevice[] {
  const allowed = allowedFeeders(device.spec.category)
  return readingOrder(dist).filter((d) => d.id !== device.id && allowed.includes(d.spec.category))
}
