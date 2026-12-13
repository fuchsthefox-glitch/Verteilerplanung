import { createDistribution, isDistribution } from './model/distribution'
import type { Distribution } from './model/types'

const KEY = 'verteilerplanung:aktuell'

export function loadDistribution(): Distribution {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (isDistribution(parsed)) return parsed
    }
  } catch {
    // ungültige Daten ignorieren
  }
  return createDistribution()
}

export function saveDistribution(dist: Distribution): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(dist))
  } catch {
    // Speicher voll oder nicht verfügbar
  }
}
