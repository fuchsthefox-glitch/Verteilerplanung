import type { Distribution } from '../model/types'
import type { Finding } from '../rules/types'
import { VDE_RULES } from '../rules/vde'

interface Props {
  dist: Distribution
  findings: Finding[]
  onSelect: (id: string | null) => void
}

const LABEL = { fehler: 'Fehler', warnung: 'Warnung', info: 'Hinweis' }

export function CheckView({ findings, onSelect }: Props) {
  const counts = { fehler: 0, warnung: 0, info: 0 }
  findings.forEach((f) => (counts[f.severity] += 1))
  return (
    <main className="check">
      <header className="check-head">
        <h2>Prüfung nach VDE</h2>
        <p className="hint">
          Automatische Plausibilitätsprüfung der Planung. Sie ersetzt nicht die Erstprüfung nach DIN VDE 0100-600 durch eine Elektrofachkraft.
          Strombelastbarkeit nach DIN VDE 0298-4 ohne Umrechnungsfaktoren (Häufung, Umgebungstemperatur).
        </p>
        <div className="check-summary">
          <span className="sev fehler">{counts.fehler} Fehler</span>
          <span className="sev warnung">{counts.warnung} Warnungen</span>
          <span className="sev info">{counts.info} Hinweise</span>
        </div>
      </header>
      <ul className="rule-list">
        {VDE_RULES.map((rule) => {
          const own = findings.filter((f) => f.ruleId === rule.id)
          const worst = own[0]?.severity
          return (
            <li key={rule.id} className={`rule ${worst ?? 'ok'}`}>
              <div className="rule-title">
                <span className={`status ${worst ?? 'ok'}`}>{worst ? LABEL[worst] : 'OK'}</span>
                <strong>{rule.title}</strong>
                <span className="norm">{rule.normReference}</span>
              </div>
              {own.length > 0 && (
                <ul>
                  {own.map((f, i) => (
                    <li key={i}>
                      {f.deviceIds.length > 0 ? (
                        <button type="button" className="link" onClick={() => onSelect(f.deviceIds[0])}>
                          {f.message}
                        </button>
                      ) : (
                        f.message
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </main>
  )
}
