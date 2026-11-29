---
name: contao-encore-setup
description: Richtet Webpack Encore (SCSS/JS-Build) in einer Contao-5-Extension über terminal42/contao-build-tools ein oder erweitert ein bestehendes Setup um neue Entries. Verwenden, wenn in einer Contao-Extension Assets, SCSS, JavaScript, package.json, webpack.config.js oder ein neuer Style-/Script-Entry angelegt werden sollen.
---

# Encore in einer Contao-Extension einrichten

## 1. Werte ermitteln

Aus der Tabelle „Projekt-Konfiguration“ der Projekt-`CLAUDE.md` übernehmen:

- Composer-Paketname
- Encore Public Path
- Encore Entry-Name(n)

Fehlt ein Wert, aus `composer.json` ableiten und dem Nutzer zur Bestätigung vorlegen,
bevor Dateien angelegt werden. Der Public Path ist üblicherweise
`bundles/<bundle-name-kleingeschrieben-ohne-"bundle">`.

## 2. Bestandsaufnahme

- Existieren `package.json` oder `webpack.config.js` bereits? Dann **erweitern statt
  überschreiben** und nur die fehlenden Teile ergänzen.
- Ist `terminal42/contao-build-tools` in `composer.json` unter `require-dev`? Falls nicht,
  den Nutzer fragen, ob `composer require --dev terminal42/contao-build-tools` ausgeführt
  werden soll. Die `package.json` verweist auf `./vendor/terminal42/contao-build-tools/webpack`
  und funktioniert ohne das Paket nicht.
- Liegen unter `public/` handgepflegte Dateien (z. B. Icons)? Siehe Schritt 4.

## 3. Dateien anlegen

Vorlagen in diesem Skill-Ordner verwenden und Platzhalter ersetzen:

- `templates/package.json` → `package.json` im Projektroot
- `templates/webpack.config.js` → `webpack.config.js` im Projektroot

Platzhalter:

| Platzhalter | Wert |
|---|---|
| `{{PACKAGE_NAME}}` | Composer-Paketname |
| `{{DESCRIPTION}}` | `description` aus `composer.json` |
| `{{AUTHOR}}` | erster Eintrag unter `authors` in `composer.json` (`Name <email>`) |
| `{{PUBLIC_PATH}}` | Encore Public Path |
| `{{ENTRY}}` | Encore Entry-Name |

Den Entry `backend-css` nur übernehmen, wenn die Extension Backend-Styles braucht.
Nur einen JS- oder nur einen Style-Entry anlegen, wenn nur eins davon benötigt wird.

Quelldateien anlegen, sofern nicht vorhanden:

- `layout/js/{{ENTRY}}.js`
- `layout/scss/{{ENTRY}}.scss`
- `layout/scss/backend.scss`

## 4. Handgepflegte Dateien unter public/ schützen

`yarn build` leert `public/` vor dem Schreiben. Liegen dort Dateien, die nicht aus dem Build
stammen, müssen sie über die `keep`-Option von `cleanupOutputBeforeBuild` ausgenommen werden.
Die genaue Syntax an der installierten Version der Build-Tools bzw. von
`@symfony/webpack-encore` prüfen (`node_modules/@symfony/webpack-encore/index.js`), nicht raten.
Die Ausnahme zusätzlich in der Projekt-`CLAUDE.md` dokumentieren.

## 5. Git

In `.gitignore` sicherstellen:

```
/node_modules/
```

Ob der Build-Output unter `public/` versioniert wird, am bestehenden Projekt ablesen.
Bei Contao-Extensions ist das üblich, da Installationen ohne Node-Build auskommen sollen.
Im Zweifel den Nutzer fragen.

## 6. Bauen und prüfen

```bash
yarn install
yarn build
```

Prüfen, dass unter `public/` die erwarteten Dateien sowie `manifest.json` und
`entrypoints.json` entstanden sind.

## 7. Einbinden

Die Assets nach dem Muster einbinden, das das Projekt bereits verwendet. Gibt es noch keins,
in der Contao-Doku der Zielversion nachsehen, wie Bundle-Assets in Twig-Templates bzw.
Controllern eingebunden werden, und den Ansatz dem Nutzer vorschlagen, bevor er umgesetzt wird.
Keine Inline-Styles oder -Scripts.

## 8. Abschluss

Nicht committen. Zusammenfassen, welche Dateien angelegt oder geändert wurden, und eine
Commit-Message vorschlagen, z. B. `build: encore für scss und js einrichten`.
