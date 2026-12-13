import { CATALOG, CATEGORY_LABELS } from '../model/catalog'
import type { DeviceCategory, DeviceTemplate } from '../model/types'
import type { DragPayload } from './drag'

interface Props {
  onDragStart: (payload: DragPayload) => void
  onDragEnd: () => void
  onQuickAdd: (template: DeviceTemplate) => void
}

const categories = Object.keys(CATEGORY_LABELS) as DeviceCategory[]

export function DeviceLibrary({ onDragStart, onDragEnd, onQuickAdd }: Props) {
  return (
    <aside className="panel library" aria-label="Gerätekatalog">
      <h2>Geräte</h2>
      <p className="hint">Auf eine Reihe ziehen oder doppelklicken (erste freie Stelle).</p>
      {categories.map((cat) => (
        <section key={cat}>
          <h3>{CATEGORY_LABELS[cat]}</h3>
          <ul>
            {CATALOG.filter((t) => t.category === cat).map((t) => (
              <li
                key={t.id}
                className={`library-item cat-${t.category}`}
                draggable
                title="Ziehen oder doppelklicken"
                onDragStart={(e) => {
                  e.dataTransfer?.setData('text/plain', t.id)
                  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy'
                  onDragStart({ kind: 'template', template: t, grabTE: 0 })
                }}
                onDragEnd={onDragEnd}
                onDoubleClick={() => onQuickAdd(t)}
              >
                <span>{t.label}</span>
                <span className="te">{t.widthTE} TE</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </aside>
  )
}
