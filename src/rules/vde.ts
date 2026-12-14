import { allDevices } from '../model/layout'
import { buildTopology, phaseCount, type CircuitNode, type Topology } from '../model/topology'
import type { Distribution, Phase } from '../model/types'
import { buildTerminalPlan } from '../model/terminals'
import { formatMm2, ratedCurrent } from '../model/terminalTypes'
import { ampacity } from './ampacity'
import type { Finding, Rule } from './types'

/** Leitfähigkeit Kupfer in m/(Ω·mm²). */
const KAPPA_CU = 56
/** Empfohlene Grenze Spannungsfall Zählerplatz → Verbraucher (VDE-AR-N 4100 / DIN VDE 0100-520 Anhang G). */
export const VOLTAGE_DROP_LIMIT_PERCENT = 3

const FINAL_CATEGORIES = new Set(['ls', 'rcbo'])

function finals(t: Topology): CircuitNode[] {
  return [...t.nodes.values()].filter((n) => FINAL_CATEGORIES.has(n.device.spec.category))
}

function hasRcdProtection(node: CircuitNode): boolean {
  const own = node.device.spec
  if (own.category === 'rcbo' && (own.residualCurrentMA ?? Infinity) <= 30) return true
  for (let p = node.parent; p; p = p.parent) {
    if (p.device.spec.category === 'rcd' && (p.device.spec.residualCurrentMA ?? Infinity) <= 30) return true
  }
  return false
}

export function voltageDropPercent(node: CircuitNode): number | undefined {
  const { cableCrossSectionMm2: a, cableLengthM: l } = node.device.circuit
  const i = node.device.spec.ratedCurrentA
  if (!a || !l || !i) return undefined
  const three = phaseCount(node.device.spec) === 3
  const du = ((three ? Math.sqrt(3) : 2) * l * i) / (KAPPA_CU * a)
  return (du / (three ? 400 : 230)) * 100
}

const f = (ruleId: string, severity: Finding['severity'], message: string, deviceIds: string[] = []): Finding => ({
  ruleId,
  severity,
  message,
  deviceIds,
})

const fmt = (n: number, digits = 1) => n.toLocaleString('de-DE', { maximumFractionDigits: digits })

export const leitungsschutz: Rule = {
  id: 'leitungsschutz',
  normReference: 'DIN VDE 0100-430, DIN VDE 0298-4',
  title: 'Schutz bei Überlast (In ≤ Iz)',
  check: (_d, t) =>
    finals(t).flatMap((n) => {
      const { spec, circuit, designation, id } = n.device
      if (!spec.ratedCurrentA) return []
      if (circuit.cableCrossSectionMm2 === undefined) {
        return [f('leitungsschutz', 'info', `${designation}: Querschnitt fehlt, Überlastschutz nicht prüfbar.`, [id])]
      }
      const method = circuit.installationMethod ?? 'C'
      const iz = ampacity(circuit.cableCrossSectionMm2, method, phaseCount(spec) === 3)
      if (iz === undefined) {
        return [f('leitungsschutz', 'info', `${designation}: Für ${fmt(circuit.cableCrossSectionMm2)} mm² liegt kein Tabellenwert vor.`, [id])]
      }
      if (spec.ratedCurrentA > iz) {
        return [
          f(
            'leitungsschutz',
            'fehler',
            `${designation}: In = ${spec.ratedCurrentA} A ist größer als Iz = ${fmt(iz)} A (${fmt(circuit.cableCrossSectionMm2)} mm², Verlegeart ${method}).`,
            [id],
          ),
        ]
      }
      return []
    }),
}

export const spannungsfall: Rule = {
  id: 'spannungsfall',
  normReference: 'DIN VDE 0100-520, VDE-AR-N 4100',
  title: `Spannungsfall ≤ ${VOLTAGE_DROP_LIMIT_PERCENT} %`,
  check: (_d, t) =>
    finals(t).flatMap((n) => {
      const du = voltageDropPercent(n)
      if (du === undefined || du <= VOLTAGE_DROP_LIMIT_PERCENT) return []
      return [
        f(
          'spannungsfall',
          'warnung',
          `${n.device.designation}: Spannungsfall ${fmt(du, 2)} % bei In über ${fmt(n.device.circuit.cableLengthM!)} m (Empfehlung ≤ ${VOLTAGE_DROP_LIMIT_PERCENT} %).`,
          [n.device.id],
        ),
      ]
    }),
}

export const zusatzschutzRcd: Rule = {
  id: 'zusatzschutz-rcd',
  normReference: 'DIN VDE 0100-410 Abschnitt 411.3.3',
  title: 'Zusätzlicher Schutz durch RCD ≤ 30 mA',
  check: (_d, t) => {
    const missing = finals(t).filter((n) => (n.device.spec.ratedCurrentA ?? 0) <= 32 && !hasRcdProtection(n))
    if (missing.length === 0) return []
    return [
      f(
        'zusatzschutz-rcd',
        'fehler',
        `Ohne RCD ≤ 30 mA: ${missing.map((n) => n.device.designation).join(', ')}. Pflicht für Steckdosen bis 32 A und Leuchten in Wohnungen.`,
        missing.map((n) => n.device.id),
      ),
    ]
  },
}

export const ueberspannungsschutz: Rule = {
  id: 'ueberspannungsschutz',
  normReference: 'DIN VDE 0100-443, DIN VDE 0100-534',
  title: 'Überspannungsschutz vorhanden',
  check: (d) =>
    allDevices(d).some((x) => x.spec.category === 'uess')
      ? []
      : [f('ueberspannungsschutz', 'warnung', 'Kein Überspannungsschutz (SPD) vorhanden. In der Regel gefordert, Risikobewertung nach DIN VDE 0100-443.')],
}

export const schaltvermoegen: Rule = {
  id: 'schaltvermoegen',
  normReference: 'VDE-AR-N 4100, DIN EN 60898-1',
  title: 'Schaltvermögen LS ≥ 6 kA',
  check: (_d, t) =>
    finals(t)
      .filter((n) => (n.device.spec.breakingCapacityKA ?? 6) < 6)
      .map((n) =>
        f('schaltvermoegen', 'fehler', `${n.device.designation}: Schaltvermögen ${n.device.spec.breakingCapacityKA} kA, gefordert sind mindestens 6 kA.`, [n.device.id]),
      ),
}

export const rcdBelastung: Rule = {
  id: 'rcd-belastung',
  normReference: 'DIN VDE 0100-530',
  title: 'RCD nicht überlastet',
  check: (_d, t) =>
    [...t.nodes.values()]
      .filter((n) => n.device.spec.category === 'rcd' && n.device.spec.ratedCurrentA)
      .flatMap((rcd) => {
        const rcdIn = rcd.device.spec.ratedCurrentA!
        const out: Finding[] = []
        const over = rcd.children.filter((c) => (c.device.spec.ratedCurrentA ?? 0) > rcdIn)
        if (over.length) {
          out.push(
            f('rcd-belastung', 'fehler', `${rcd.device.designation} (${rcdIn} A): nachgeschaltet ${over.map((c) => c.device.designation).join(', ')} mit größerem Bemessungsstrom.`, [rcd.device.id, ...over.map((c) => c.device.id)]),
          )
        }
        const perPhase: Record<Phase, number> = { L1: 0, L2: 0, L3: 0 }
        for (const c of rcd.children) {
          const i = c.device.spec.ratedCurrentA ?? 0
          if (phaseCount(c.device.spec) === 3) (['L1', 'L2', 'L3'] as Phase[]).forEach((p) => (perPhase[p] += i))
          else if (c.phase) perPhase[c.phase] += i
        }
        const max = Math.max(...Object.values(perPhase))
        if (max > rcdIn * 2.5) {
          out.push(
            f('rcd-belastung', 'warnung', `${rcd.device.designation}: Summe der nachgeschalteten Bemessungsströme je Außenleiter bis ${max} A bei In = ${rcdIn} A. Gleichzeitigkeit prüfen.`, [rcd.device.id]),
          )
        }
        return out
      }),
}

export const leiterzuordnung: Rule = {
  id: 'leiterzuordnung',
  normReference: 'DIN VDE 0100-510',
  title: 'Leiterzuordnung plausibel',
  check: (_d, t) =>
    [...t.nodes.values()]
      .filter((n) => phaseCount(n.device.spec) === 3 && n.parent && phaseCount(n.parent.device.spec) === 1)
      .map((n) =>
        f('leiterzuordnung', 'fehler', `${n.device.designation}: Dreiphasiges Gerät hinter einphasigem ${n.parent!.device.designation}.`, [n.device.id]),
      ),
}

export const rcdAufteilung: Rule = {
  id: 'rcd-aufteilung',
  normReference: 'DIN 18015-1',
  title: 'Stromkreise auf mehrere RCD aufteilen',
  check: (_d, t) => {
    const rcds = [...t.nodes.values()].filter((n) => n.device.spec.category === 'rcd')
    const protectedFinals = finals(t).filter((n) => n.parent?.device.spec.category === 'rcd')
    if (rcds.length === 1 && protectedFinals.length > 2) {
      return [f('rcd-aufteilung', 'info', 'Alle Stromkreise hängen an einem RCD. DIN 18015-1 empfiehlt eine Aufteilung auf mehrere RCD, damit nicht die ganze Wohnung abschaltet.', [rcds[0].device.id])]
    }
    return []
  },
}

export const phasenSymmetrie: Rule = {
  id: 'symmetrie',
  normReference: 'VDE-AR-N 4100',
  title: 'Gleichmäßige Aufteilung auf L1, L2, L3',
  check: (_d, t) => {
    const sum: Record<Phase, number> = { L1: 0, L2: 0, L3: 0 }
    for (const n of finals(t)) if (phaseCount(n.device.spec) === 1 && n.phase) sum[n.phase] += n.device.spec.ratedCurrentA ?? 0
    const values = Object.values(sum)
    const max = Math.max(...values)
    const min = Math.min(...values)
    if (max - min > 32) {
      return [f('symmetrie', 'info', `Ungleiche Aufteilung der einphasigen Abgänge: L1 ${sum.L1} A, L2 ${sum.L2} A, L3 ${sum.L3} A (Summe In).`)]
    }
    return []
  },
}

export const knxBusstrom: Rule = {
  id: 'knx-busstrom',
  normReference: 'KNX-Spezifikation (ISO/IEC 14543-3)',
  title: 'KNX-Busstrom ausreichend',
  check: (d) => {
    const knx = allDevices(d).filter((x) => x.spec.category === 'knx')
    if (knx.length === 0) return []
    const supply = knx.reduce((s, x) => s + (x.spec.busSupplyMA ?? 0), 0)
    const load = knx.reduce((s, x) => s + (x.spec.busLoadMA ?? 0), 0)
    if (supply === 0) {
      return [f('knx-busstrom', 'fehler', 'KNX-Geräte ohne KNX-Spannungsversorgung im Verteiler.', knx.map((x) => x.id))]
    }
    if (load > supply * 0.8) {
      return [
        f(
          'knx-busstrom',
          load > supply ? 'fehler' : 'warnung',
          `KNX-Busstrom der Geräte im Verteiler ${load} mA bei ${supply} mA Versorgung. Reserve für Busteilnehmer im Feld (Taster, Sensoren) einplanen.`,
          knx.filter((x) => x.spec.busSupplyMA).map((x) => x.id),
        ),
      ]
    }
    return []
  },
}

export const aktorkanaele: Rule = {
  id: 'aktorkanaele',
  normReference: 'DIN VDE 0100-430, Herstellerangaben',
  title: 'Aktorkanäle richtig belegt',
  check: (_d, t) => {
    const out: Finding[] = []
    const byChannel = new Map<string, CircuitNode[]>()
    for (const n of t.nodes.values()) {
      if (n.controllers.length === 0) continue
      for (const ctl of n.controllers) {
        const key = `${ctl.device.id}:${ctl.channel}`
        byChannel.set(key, [...(byChannel.get(key) ?? []), n])
        const chA = ctl.device.spec.channelCurrentA
        const lsIn = n.device.spec.ratedCurrentA
        if (chA !== undefined && lsIn !== undefined && lsIn > chA) {
          out.push(
            f('aktorkanaele', 'warnung', `${n.device.designation} (${lsIn} A) schaltet über ${ctl.device.designation} Kanal ${ctl.channel} mit nur ${chA} A. Kanal kann überlastet werden.`, [n.device.id, ctl.device.id]),
          )
        }
      }
      if (phaseCount(n.device.spec) === 3 && n.controllers.length === 1) {
        out.push(f('aktorkanaele', 'warnung', `${n.device.designation} ist dreiphasig, ein Aktorkanal schaltet in der Regel nur einen Außenleiter.`, [n.device.id]))
      }
    }
    for (const [key, nodes] of byChannel) {
      if (nodes.length > 1) {
        const ctl = nodes[0].controllers.find((c) => `${c.device.id}:${c.channel}` === key)!
        out.push(
          f('aktorkanaele', 'fehler', `${ctl.device.designation} Kanal ${ctl.channel} ist mehrfach belegt: ${nodes.map((n) => n.device.designation).join(', ')}.`, nodes.map((n) => n.device.id)),
        )
      }
    }
    return out
  },
}

export const klemmen: Rule = {
  id: 'klemmen',
  normReference: 'DIN EN 60947-7-1',
  title: 'Klemmen passend zur Absicherung',
  check: (d) =>
    buildTerminalPlan(d).flatMap((strip) =>
      strip.terminals
        .filter((t) => t.overloaded)
        .map((t) =>
          f(
            'klemmen',
            'warnung',
            `${strip.designation}:${t.label} (${formatMm2(t.crossSectionMm2)}, ${fmt(ratedCurrent(t.crossSectionMm2) ?? 0)} A) ist kleiner als die Absicherung ${t.protectionA} A.`,
            t.deviceId ? [t.deviceId] : [],
          ),
        ),
    ),
}

export const VDE_RULES: Rule[] = [
  leitungsschutz,
  spannungsfall,
  zusatzschutzRcd,
  ueberspannungsschutz,
  schaltvermoegen,
  rcdBelastung,
  leiterzuordnung,
  rcdAufteilung,
  phasenSymmetrie,
  knxBusstrom,
  aktorkanaele,
  klemmen,
]

export function checkDistribution(dist: Distribution): Finding[] {
  const t = buildTopology(dist)
  const order = { fehler: 0, warnung: 1, info: 2 }
  return VDE_RULES.flatMap((r) => r.check(dist, t)).sort((a, b) => order[a.severity] - order[b.severity])
}
