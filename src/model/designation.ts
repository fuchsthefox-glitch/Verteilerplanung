import { DESIGNATION_PREFIX } from './catalog'
import { allDevices } from './layout'
import { buildTopology, type CircuitNode } from './topology'
import type { DeviceSpec, Distribution, PlacedDevice } from './types'

/** Nächstes freies Betriebsmittelkennzeichen, z. B. "-F3". Leerfelder bekommen keins. */
export function nextDesignation(dist: Distribution, spec: Pick<DeviceSpec, 'category' | 'designationPrefix'>): string {
  const prefix = spec.designationPrefix ?? DESIGNATION_PREFIX[spec.category]
  if (!prefix) return ''
  const pattern = new RegExp(`^-${prefix}(\\d+)$`)
  let max = 0
  for (const d of allDevices(dist)) {
    const m = pattern.exec(d.designation)
    if (m) max = Math.max(max, Number(m[1]))
  }
  return `-${prefix}${max + 1}`
}

function prefixOf(d: PlacedDevice): string {
  return d.spec.designationPrefix ?? DESIGNATION_PREFIX[d.spec.category]
}

/**
 * Nummeriert die Schutzgeräte (-F) nach ihrer Einspeisung:
 * RCD, ÜSS und direkt gespeiste LS zählen -F1, -F2, …;
 * die Geräte hinter einem RCD erhalten dessen Nummer als Vorsatz, z. B. -F1.1, -F1.2.
 * Von Hand vergebene BMK bleiben stehen.
 */
export function renumber(dist: Distribution): Distribution {
  const topo = buildTopology(dist)
  const isF = (n: CircuitNode) => prefixOf(n.device) === 'F'
  const result = new Map<string, string>()
  const manual = (n: CircuitNode) => n.device.designationManual === true
  const bmk = (n: CircuitNode) => result.get(n.device.id) ?? n.device.designation

  // Reihenfolge = Leserichtung im Verteiler (Map-Einfügereihenfolge)
  const nodes = [...topo.nodes.values()].filter(isF)
  const top = nodes.filter((n) => n.parent?.device.spec.category !== 'rcd')
  const used = new Set(top.filter(manual).map((n) => n.device.designation))
  let k = 0
  for (const n of top) {
    if (manual(n)) continue
    do k += 1
    while (used.has(`-F${k}`))
    result.set(n.device.id, `-F${k}`)
  }
  for (const rcd of nodes.filter((n) => n.device.spec.category === 'rcd')) {
    const kids = rcd.children.filter(isF)
    const taken = new Set(kids.filter(manual).map((n) => n.device.designation))
    let i = 0
    for (const c of kids) {
      if (manual(c)) continue
      do i += 1
      while (taken.has(`${bmk(rcd)}.${i}`))
      result.set(c.device.id, `${bmk(rcd)}.${i}`)
    }
  }

  let changed = false
  const fields = dist.fields.map((f) => ({
    ...f,
    rows: f.rows.map((r) => ({
      ...r,
      devices: r.devices.map((d) => {
        const next = result.get(d.id)
        if (next === undefined || next === d.designation) return d
        changed = true
        return { ...d, designation: next }
      }),
    })),
  }))
  return changed ? { ...dist, fields } : dist
}
