---
name: blaettsche-news
description: Bereitet das wöchentliche Word-Dokument „Unser Blättsche!" des SV Vorwärts Kleinostheim für die Übernahme nach Contao auf – zerlegt es in Beiträge und Spielberichte (Bericht, Aufstellung, Auswechselspieler, Torfolge, Schiedsrichter, Zuschauer) und liefert sauberes HTML ohne Word-Formatierung. Verwenden, sobald eine Blättsche-/KW-Datei (.docx) genannt oder ein Ordner wie SVV/<Jahr>/KW<nn> übergeben wird, oder wenn ein Vereinstext aus Word oder einer Mail für svv10.de aufbereitet werden soll.
---

# Blättsche → Contao

Ziel: eine Datei, aus der sich Feld für Feld in Contao kopieren lässt – ohne Word-Formatierung
im Zwischenspeicher und ohne jede Woche neu zu überlegen, was wohin gehört.

**Quelle ist allein das Dokument.** Nicht in der Datenbank nachsehen, wo etwas gelandet ist oder
ob ein Beitrag schon existiert – die lokale DB ist nur ein Abzug, gepflegt wird auf dem
Produktivsystem. Archivzuordnungen in der Ergebnisdatei sind Vorschläge; geprüft und eingetragen
wird im Backend.

## Ablauf

1. **Ordner ansehen.** Neben dem `.docx` liegen die Bilder der Woche. Im Text stehen sie als
   `BILD: <Dateiname>` (oft mit einem Pfeilzeichen davor). **Dateinamen gegen den Ordner
   prüfen** – sie weichen regelmäßig ab oder sind schlicht falsch (zweimal derselbe Name für
   zwei verschiedene Bilder). Abweichungen unten vermerken, nicht stillschweigend ersetzen.
2. **Text holen:** `pandoc -f docx -t gfm --wrap=none <datei>.docx -o <scratchpad>/kw.md`
   Logo und Trennlinien-Grafik aus dem Dokument sind Layout, keine Inhalte.
   Kommt der Text stattdessen aus einer Mail, entfällt dieser Schritt.
3. **Zerlegen und einsortieren** – jeder Abschnitt ist A, B oder C (siehe unten).
4. **Bilder umbenennen** (siehe „Bilder" weiter unten) – vor dem Schreiben der
   Ergebnisdatei, damit darin schon die neuen Namen stehen.
5. **Ergebnisdatei schreiben** als `KW<nn>-<jahr>-contao.md` neben das Word-Dokument,
   gegliedert in A / B / C, am Ende ein Abschnitt „Bitte prüfen".
6. **Daten für das Userscript schreiben** als `KW<nn>-<jahr>.json` daneben (siehe unten).

Jeder Wert, der in Contao in ein eigenes Feld gehört, steht in der Ergebnisdatei in einem
**eigenen Codeblock** – das ist der Sinn der Datei, ein Block = ein Feld = einmal kopieren.

## A – Neue Beiträge

Vereinsthemen, Abteilungsberichte, Einladungen, Aufrufe.

| Feld | Regel |
| --- | --- |
| Archiv | Vorschlag nach der Zuordnung unten |
| Titel | die fette Überschrift, 1:1 |
| Untertitel | kurzes Schlagwort (`Herren`, `Jugend`, `SOMA`) – optional |
| Datum | Erscheinungsdatum aus dem Dokumentkopf (Freitag) |
| Bild + Alt-Text | Datei aus dem Ordner; Bild **ansehen** und den Alt-Text selbst schreiben |
| Teaser | der erste Absatz |
| Text | ```html-Block für das Textelement |

Mehrere aufeinanderfolgende Überschriften zum selben Thema werden **ein** Beitrag, die
Folgeüberschriften als `<h3>`. Wenn die Trennung strittig ist: so ausgeben, dass sich der
Beitrag an einer `<h3>` auftrennen lässt, und unten vermerken.

## B – Spielberichte

Spielberichte sind in Contao **keine eigenen Beiträge**: Zu jedem Spiel gibt es bereits einen
importierten Beitrag (`Fußball | Herren I: …`, `Kegeln | 3. Mannschaft: …`) mit einem Element
„Spielbericht" (`bfv_game_report` / `hkbv_game_report`). Der Blättsche-Text wird dort in
einzelne Felder eingetragen – deshalb jedes Feld als eigener Block:

| Blättsche | Feld |
| --- | --- |
| Mannschaft, Datum, Begegnung, Ergebnis | nur als Überschrift der Ergebnisdatei, damit das Spiel auffindbar ist |
| Fließtext des Berichts | **Bericht** (HTML, nur `<p>`) |
| „Aufstellung: …" | **Aufstellung** (ohne das Wort „Aufstellung:", ohne Trainer) |
| „- Auswechselspieler: …" | **Auswechselspieler** |
| „Torfolge: …" | **Torfolge** |
| „SR / Schiedsrichter: …" | **Schiedsrichter** |
| „ZS / Zuschauer: …" | **Zuschauer** (nur die Zahl) |

Ohne Feld und deshalb nicht übernommen: die Schlagzeile über dem Bericht („Spiel auf Augenhöhe
unglücklich verloren"), der Trainer, das Autorenkürzel (`KHS`, `FS`, `BA`). In der
Ergebnisdatei unter dem Bericht kurz nennen, damit die Entscheidung bewusst fällt.

Fotos zu einem Spielbericht kommen als eigenes **Bild-Element** darunter (Größe
`_svv_image_side`, Ausrichtung oben); das Listenbild des Spielbeitrags bleibt das
Platzhalterbild der Altersklasse.

Für Mannschaften ohne eigenes Archiv (z. B. Kegeln 6. Mannschaft) als offenen Punkt ausgeben.

## C – Nichts zu tun

Spielvorschauen, „Unsere nächsten Spiele", der graue Kasten „Vorwärts – Junioren am Ball",
Ergebnisübersichten, Verbandstabellen: alles aus dem bfv-/hkbv-Import. Ebenso der
Blättsche-Kopf (Adresse, Abgabetermin, Telefonnummern, „Leitung: …").

Ausnahme: **Turniere und Vereinsfeiern** stehen nicht im Import. Die als Terminliste für den
Kalender ausgeben: Datum, Zeit, Mannschaft, Titel, Ort.

## HTML-Regeln

- Nur `<p>`, `<h3>`, `<em>`, `<ul>/<li>`, `<table>` mit `<th scope="col">`.
  Keine `class`, kein `style`, keine `<span>`, keine `<br>` als Absatztrenner, kein `&nbsp;`
  als Leerabsatz, kein `<strong>` zur Betonung einzelner Wörter.
- **Autorenangaben werden nicht übernommen.** Am Textende stehen im Blättsche Kürzel wie
  `NG`, `KHS`, `FS`, manchmal auch ausgeschriebene Namen, teils mit Funktion
  („Max Mustermann / Fahnenobmann"). Das gehört nicht auf die Website und darf weder in der
  Ergebnisdatei noch im JSON auftauchen – auch nicht auskommentiert.
  Unter „Bitte prüfen" wird nur vermerkt, **dass** etwas entfernt wurde und was, damit die
  Entscheidung sichtbar bleibt und sich eine Angabe im Einzelfall zurückholen lässt.
  Namen *im* Fließtext bleiben selbstverständlich stehen – es geht nur um die Signatur.
- Word-Reste glattziehen: `...` → `…`, gerade Anführungszeichen → `„ "`, Bindestrich zwischen
  Zahlen → `–`, doppelte Leerzeichen und harte Umbrüche raus. Emojis bleiben.
- Nummerierte Listen, die Word nur wegen kaputter Absatzformate erzeugt hat (sichtbar als `1.`
  vor einer Überschrift), sind keine Listen.
- Inhalte **nie** erfinden oder umschreiben: Zahlen, Namen, Uhrzeiten bleiben wie im Original.
  Eindeutige Tippfehler korrigieren und unten vermerken, alles Unklare nur vermerken.

## Zuordnung Rubrik → News-Archiv (Vorschlag)

| Blättsche | Archiv |
| --- | --- |
| Verein, Vorstand, Allgemeines | Allgemeine News |
| Aktive, beide Mannschaften betreffend | Fußball: Herren I |
| nur 2. Mannschaft | Fußball: Herren II |
| Jugend, mannschaftsübergreifend | Fußball: Jugend Allgemein |
| einzelne Jugendmannschaft | Fußball: <Mannschaft> (G-, F1-, F2-, E1-, E2-, D1-, D2-, C1-, C2-, B-, A-Jugend) |
| Soma | Fußball: SOMA |
| Kegeln, allgemein | Kegeln: Allgemein |
| Kegeln, einzelne Mannschaft | Kegeln: 1.–5. Mannschaft, Frauen, Jugend |

## Bilder

Die Bilder im KW-Ordner werden **umbenannt**, bevor sie nach Contao hochgeladen werden –
mit `mv` im Ordner selbst, nicht nur im Text.

Regeln für den Dateinamen:

- Endung immer klein, `.jpeg` wird zu `.jpg`, `.png` bleibt `.png`. Alles andere unverändert
  lassen und unter „Bitte prüfen" melden.
- Erlaubt sind nur `a–z`, `0–9`, Bindestrich und Unterstrich.
- Umlaute ausschreiben: `ä`→`ae`, `ö`→`oe`, `ü`→`ue`, `ß`→`ss`. Andere Akzente auf den
  Grundbuchstaben zurückführen (`é`→`e`).
- Leerzeichen, Klammern, Punkte und sonstige Zeichen werden zu einem Bindestrich; mehrere
  Bindestriche zu einem zusammenziehen, am Anfang und Ende keine.
- Sagt der Name nichts (`DSC00170`, `IMG_1234`, `P1010101`, reine Ziffernfolgen), einen neuen
  aus dem zugehörigen Beitrag bilden: drei bis fünf Wörter, Thema statt Satz, zum Beispiel
  `vereinsfahne-1924-restaurator`. Ein sprechender Name wird nur normalisiert, nicht ersetzt.
- Nie eine vorhandene Datei überschreiben: bei Namensgleichheit `-2`, `-3` anhängen.
- macOS unterscheidet im Dateisystem keine Groß- und Kleinschreibung: ändert sich nur diese
  (`Soma-Ausflug.jpg` → `soma-ausflug.jpg`), bricht `mv` ab. Dann über einen Zwischennamen
  umbenennen.

In der Ergebnisdatei stehen nur die neuen Namen. Die Zuordnung alt → neu kommt unter
„Bitte prüfen", damit nachvollziehbar bleibt, welches Bild aus dem Blättsche gemeint war.

## Daten für das Userscript

`contao-fill.user.js` (Tampermonkey) füllt die Felder im Backend aus einer JSON-Datei, die
im Panel über **JSON-Datei wählen …** ausgewählt wird:

```json
[
  { "label": "KW48 · Herren I 18.10.",
    "fields": { "bfvGameReport": "<p>…</p>", "bfvGameLineup": "…", "bfvGameAudience": "50" } }
]
```

Schlüssel ist der Contao-Feldname, das Skript sucht auf der offenen Maske nach `ctrl_<name>`.
Gebräuchlich: `headline`, `subheadline`, `teaser`, `date` (Nachricht) · `text` (Textelement) ·
`bfvGameReport`, `bfvGameLineup`, `bfvGameSubstitutes`, `bfvGameGoalSequence`, `bfvGameReferee`,
`bfvGameAudience` (Spielbericht, bei Kegeln `hkbv…`).

Felder der Nachricht und Felder eines Inhaltselements **in getrennte Einträge** legen und im
Label kennzeichnen (`… (Beitrag)` / `… (Text)`). Sonst schreibt ein Klick auf der Maske des
Inhaltselements die Nachrichten-Überschrift in die Element-Überschrift.

## Einfügen in Contao (steht so in der Ergebnisdatei)

Ohne Userscript: Textelement → Quellcode-Ansicht (`</>`) → HTML-Block einfügen. Bilder nach
`files/svv/img/news/<jahr>/<bereich>/…` hochladen, Alt-Text im Dateimanager eintragen.
Bei A-Beiträgen das Bild im Beitrag **und** im Textelement setzen, Größe `_svv_image_side`,
Ausrichtung rechts.

## Pflege

Quelle ist `blaettsche-news/` im Repository `cgoIT/claude-skills`; `~/.claude/skills/blaettsche-news`
verweist per Symlink darauf. Nach Änderungen am Userscript `@version` erhöhen, committen und pushen.
