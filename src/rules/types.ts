import type { Distribution } from '../model/types'

/**
 * Schnittstelle für Prüfregeln (z. B. nach DIN VDE 0100).
 * Konkrete Regeln folgen in einem eigenen Schritt.
 */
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
  check(dist: Distribution): Finding[]
}

export const RULES: Rule[] = []

export function runRules(dist: Distribution, rules: Rule[] = RULES): Finding[] {
  return rules.flatMap((r) => r.check(dist))
}
