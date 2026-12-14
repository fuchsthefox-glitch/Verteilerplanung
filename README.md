# Verteilerplanung

Herstellerneutrale Web-App zur Planung von Elektro-Verteilern. Grundlage sind die
Normen (DIN VDE 0100 ff., DIN 43880 für das TE-Raster), nicht ein Herstellerkatalog.

## Stand

- Verteiler mit Feldern und Reihen (Hutschienen); Reihenbreite je Reihe frei wählbar, nach oben unbegrenzt (Start: 12 TE)
- Generischer Gerätekatalog in aufklappbaren Gruppen: Hauptschalter, LS, RCD, RCBO, SPD, Schütze, Zwischenzähler (direkt und Wandler …/5 A, BMK `-P`), Klemmen, Leerfelder
- Bestückung per Drag-and-drop (oder Doppelklick = erste freie Stelle), Geräte verschiebbar
- Kollisionsprüfung im TE-Raster, automatische BMK (`-Q1`, `-F1`, `-X1` …); Schutzgeräte hinter einem RCD tragen dessen Nummer (`-F1.1`, `-F1.2` …), von Hand vergebene BMK bleiben erhalten
- Stromkreisdaten je Gerät (Bezeichnung, Querschnitt, Länge) als Basis für spätere VDE-Prüfungen
- Automatisches Speichern im Browser, Export/Import als JSON
- **Übersichtsschaltplan (einpolig)** und **Stromlaufplan (allpolig)**, live aus dem Verteiler erzeugt
  (Schaltzeichen nach DIN EN 60617, Darstellung nach DIN EN 61082-1), mit Schriftfeld, Druck/PDF und SVG-Export.
  LS werden automatisch dem davorliegenden RCD zugeordnet, einphasige Abgänge reihum auf L1/L2/L3 verteilt;
  beides ist je Gerät änderbar.

- **Mehrere Verteiler pro Projekt** (anlegen, duplizieren, löschen), Projekt als JSON speichern/öffnen
- **Eigene Geräte** mit generischen Kenndaten anlegen, bearbeiten, löschen; Katalogsuche
- **Stromkreisliste** je Verteiler, druckbar
- **Klemmenplan** als Zeichnung, automatisch erzeugt: je FI eine Klemmleiste, je Abgang L/N/PE (Drehstrom L1–L3/N/PE), je Aktorkanal eigene Klemmen. Bearbeitbar: Klemmen hinzufügen, entfernen, umbenennen, Leiter und Ziel ändern, Brücken (N-Brücke per Klick). Klemmentypen wählbar (Durchgangs-, N-Trenn-, PE-, Doppelstock-, Etagen-, Sicherungsklemme), Querschnitt automatisch aus der Absicherung (Bemessungsstrom nach DIN EN 60947-7-1, mindestens Leitungsquerschnitt), änderbar; Warnung bei zu kleiner Klemme. Klemmleisten lassen sich im Aufbau setzen und belegen dort Platz (Breite je Typ und Querschnitt + 20 mm Endplatte/Endhalter, aufgerundet auf TE)
- **KNX** (offener Standard): Spannungsversorgung, Schalt-/Jalousie-/Dimm-/Heizungsaktoren, Binäreingang, Schnittstellen; Prüfung des Busstroms
- **Aktorkanäle mit Stromkreisen verknüpfen**: ein Stromkreis kann mehrere Kanäle versorgen (je Kanal eigener Verbraucher und Abgang im Plan), Anzeige im Plan, in der Stromkreisliste und als Kanalübersicht am Aktor; Prüfung auf Doppelbelegung und zu schwache Kanäle
- **Smart-Home-Steuerung** neutral (Zentrale, Erweiterungen) und optionaler, abschaltbarer **Herstellerkatalog Loxone** (Maße nach Datenblatt)
- **VDE-Prüfung** (Plausibilität, ersetzt nicht die Prüfung nach DIN VDE 0100-600):
  Überlast In ≤ Iz (DIN VDE 0100-430, Iz nach DIN VDE 0298-4 ohne Umrechnungsfaktoren),
  Spannungsfall ≤ 3 % (DIN VDE 0100-520 / VDE-AR-N 4100), Zusatzschutz RCD ≤ 30 mA (DIN VDE 0100-410),
  Überspannungsschutz (DIN VDE 0100-443/-534), Schaltvermögen ≥ 6 kA, RCD-Belastung, Leiterzuordnung,
  Aufteilung auf mehrere RCD (DIN 18015-1), Phasensymmetrie

## Online

Die App wird bei jedem Merge nach `main` per GitHub Actions gebaut, getestet und auf GitHub Pages veröffentlicht:
https://fuchsthefox-glitch.github.io/Verteilerplanung/

Einmalig nötig: im Repo unter *Settings → Pages → Build and deployment → Source* „GitHub Actions“ wählen.
Daten bleiben im Browser des Nutzers (localStorage) bzw. in der gespeicherten JSON-Datei.

## Starten

Voraussetzung: Node.js 22 oder neuer.

```bash
npm install
npm run dev      # Entwicklungsserver, http://localhost:5173
npm test         # Tests
npm run build    # Produktions-Build nach dist/
```

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `src/model/types.ts` | Datenmodell (Verteiler → Felder → Reihen → Geräte) |
| `src/model/catalog.ts` | Herstellerneutraler Gerätekatalog |
| `src/model/layout.ts` | TE-Raster: Platzprüfung, freie Plätze, Belegung |
| `src/model/distribution.ts` | Reducer für alle Änderungen am Plan |
| `src/model/topology.ts` | Elektrische Struktur: Einspeisung, Zuordnung, Phasenlage |
| `src/schematic/` | Einpoliger und allpoliger Schaltplan (SVG) |
| `src/model/project.ts` | Projekt mit mehreren Verteilern und eigenen Geräten |
| `src/rules/` | VDE-Prüfregeln und Strombelastbarkeitstabelle |
| `src/components/` | Oberfläche (Katalog, Verteileransicht, Eigenschaften) |
