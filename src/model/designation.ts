import { DESIGNATION_PREFIX } from './catalog'
import { allDevices } from './layout'
import type { DeviceSpec, Distribution } from './types'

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
