---
name: sg-strietwald-news
description: Bereitet das Word-Dokument mit den Spielberichten der SG Strietwald (Dateiname meist „SGInternet Verbandsspiele …docx") für das Contao-Backend von sg-strietwald.de auf – pro Spiel Titel, Datum, Teaser und HTML-Text als Datei und als JSON für das Tampermonkey-Userscript. Verwenden, wenn eine solche Datei oder ein Ordner wie SG/<Jahr>/KW<nn> übergeben wird oder ein Text für sg-strietwald.de aufbereitet werden soll. Nicht für den SV Vorwärts Kleinostheim / svv10.de (dafür blaettsche-news).
---

# SG Strietwald → Contao

Ziel: pro Spiel ein Nachrichtenbeitrag mit einem Textelement, mit möglichst wenig Handarbeit.
**Quelle ist allein das Dokument.** Im Backend wird nichts angelegt oder gespeichert –
das macht der Anwender.

## Ablauf

1. Ordner ansehen. Text holen: `pandoc -f docx -t gfm --wrap=none "<datei>.docx"`
2. Dokument in Spiele zerlegen. Jedes Spiel beginnt mit zwei fetten Zeilen:
   `Sa., 07.11.2026 - A-Klasse Aschaffenburg 2` und `TSV Rothenbuch - SG 0:3`.
   Danach: Bericht, „Die Mannschaftsaufstellung:", „Die Tore:", „SR:", „Zuschauer:".
3. `KW<nn>-<jahr>-contao.md` und `KW<nn>-<jahr>.json` neben das Word-Dokument schreiben.
4. JSON prüfen: `python3 -I -m json.tool KW<nn>-<jahr>.json`

Die KW kommt aus dem Ordnernamen. Enthält das Dokument etwas anderes als Spielberichte,
Archiv „News" vorschlagen und unter „Bitte prüfen" melden.

## Felder je Spiel

| Feld | Regel |
| --- | --- |
| Archiv | `SG 2` spielt → **Fußball - Herren 2. Mannschaft**, sonst **Fußball - Herren 1. Mannschaft** |
| `headline` | Begegnung mit Ergebnis, Halbgeviertstrich: `TSV Rothenbuch – SG 0:3` |
| `date` | Spieldatum `TT.MM.JJJJ` (Uhrzeit bleibt, wie Contao sie vorbelegt) |
| `teaser` | die ersten drei Sätze des Berichts (höchstens ca. 450 Zeichen, nur ganze Sätze) in `<p>` |
| `text` | der vollständige Bericht **inklusive** der Teasersätze, Aufbau siehe unten |

Die Liga-Zeile, die Schlagzeilen-Formatierung und die Wochentage haben kein Feld.

Aufbau von `text` (Absätze ohne Wert weglassen, nichts ergänzen):

```html
<p>Bericht …</p>
<p><strong>Die Mannschaftsaufstellung:</strong> …</p>
<p><strong>Die Tore:</strong> …</p>
<p><strong>SR:</strong> …</p>
<p><strong>Zuschauer:</strong> 50</p>
```

Hat der Bericht im Dokument mehrere Absätze, bleiben es mehrere `<p>`. Sonst keine anderen
Tags, keine `class`/`style`, kein `<br>`, kein `&nbsp;`.

## Textregeln

- Eindeutige Tippfehler korrigieren (Großschreibung bei Namen, fehlende oder doppelte Kommas,
  verwaiste Klammern, Grammatik) und jede Korrektur unter „Bitte prüfen" auflisten.
- Zahlen, Minuten, Namen und Ergebnisse **nie** ändern. Widersprüche (Minute im Bericht
  ≠ Minute bei den Toren, zwei Schreibweisen eines Namens, Tore fehlen trotz erzielter
  Treffer, Ergebnis passt nicht zur Torfolge) nur melden.
- Autorenkürzel am Textende nicht übernehmen, aber unter „Bitte prüfen" erwähnen.
- Gerade Anführungszeichen → `„ "`, `...` → `…`, doppelte Leerzeichen raus.

## Ergebnisdatei

Je Spiel eine Überschrift mit Archiv, darunter **ein Codeblock pro Feld** (Titel, Datum,
Teaser, Text). Am Ende „Bitte prüfen" und der Abschnitt „Eintragen":

Einmal pro Woche: im Panel „SG Strietwald" **JSON-Datei wählen …** und `KW<nn>-<jahr>.json` auswählen.

1. Nachrichten → Archiv öffnen → **Neu**.
2. Im Panel „SG Strietwald" das Spiel anklicken (füllt Titel, Datum, Teaser, Bild,
   „veröffentlicht"), prüfen, **Speichern und Kindelemente bearbeiten**.
3. Neues Inhaltselement vom Typ **Text** anlegen, im Panel dasselbe Spiel anklicken,
   speichern, dann ✓ im Panel.

## JSON für das Userscript

Ein Eintrag je Spiel, genau diese vier Schlüssel. Das Skript entscheidet selbst, was auf
welche Maske gehört. `label` muss eindeutig sein und das Archiv erkennen lassen.

```json
[
  { "label": "H1 · 07.11. TSV Rothenbuch – SG 0:3",
    "fields": { "headline": "…", "date": "07.11.2026", "teaser": "<p>…</p>", "text": "<p>…</p>" } }
]
```

## Userscript

`contao-fill.user.js` in diesem Ordner, in Tampermonkey installieren. Bild (`banner3.jpg`),
Bildgröße 400 × 150 und Ausrichtung stehen als Konstanten im Skript – bei einem Wechsel dort
ändern. Nach Änderungen `node test.js` ausführen, `@version`
erhöhen, committen und pushen.
