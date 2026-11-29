# claude-skills

Skills für Claude Code und Tampermonkey-Userscripts.

| Ordner | Zweck | Userscript |
| --- | --- | --- |
| [`sg-strietwald-news`](sg-strietwald-news/SKILL.md) | Spielberichte aus Word für sg-strietwald.de aufbereiten | [installieren](https://raw.githubusercontent.com/cgoIT/claude-skills/main/sg-strietwald-news/contao-fill.user.js) |
| [`blaettsche-news`](blaettsche-news/SKILL.md) | „Unser Blättsche!“ für svv10.de aufbereiten | [installieren](https://raw.githubusercontent.com/cgoIT/claude-skills/main/blaettsche-news/contao-fill.user.js) |
| [`contao-encore-setup`](contao-encore-setup/SKILL.md) | Webpack Encore in einer Contao-5-Extension einrichten | – |

## Weitere Userscripts

| Skript | Zweck | |
| --- | --- | --- |
| [Scheine für Vereine](userscripts/scheine-fuer-vereine.user.js) | Vereinsscheine per Handscanner zuordnen | [installieren](https://raw.githubusercontent.com/cgoIT/claude-skills/main/userscripts/scheine-fuer-vereine.user.js) |

## Skills einbinden

Je Skill ein Symlink (das Ziel darf noch nicht existieren):

```bash
ln -s ~/Devel/claude/skills/sg-strietwald-news ~/.claude/skills/sg-strietwald-news
```

## Userscripts aktualisieren

Tampermonkey holt neue Stände über `@updateURL`, aber nur bei höherer `@version`.
Also: ändern, `@version` erhöhen, committen, pushen.

**Das Repository ist öffentlich:** keine Zugangsdaten, keine Wochendateien, keine Namen Dritter.
Was auf `main` liegt, läuft im eingeloggten Backend – das GitHub-Konto per
Zwei-Faktor-Anmeldung schützen.
