import type { Topology } from '../model/topology'
import type { Distribution } from '../model/types'

/** Prüfregeln, z. B. nach DIN VDE 0100. Konkrete Regeln: siehe vde.ts. */
export type Severity = 'info' | 'warnung' | 'fehler'

export interface Finding {
  ruleId: string
  severity: Severity
  message: string
  /** Betroffene Geräte (PlacedDevice.id). */
  deviceIds: string[]
}

export interface Rule {
  id: string
  /** Normbezug, z. B. "DIN VDE 0100-410". */
  normReference: string
  title: string
  check(dist: Distribution, topology: Topology): Finding[]
}
