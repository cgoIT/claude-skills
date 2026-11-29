// ==UserScript==
// @name         SG Strietwald → Contao
// @namespace    sg-strietwald.de
// @version      1.2
// @description  Füllt Nachricht und Textelement im Contao-Backend aus den aufbereiteten Spielberichten
// @match        https://sg-strietwald.de/contao*
// @updateURL    https://raw.githubusercontent.com/cgoIT/claude-skills/main/sg-strietwald-news/contao-fill.user.js
// @downloadURL  https://raw.githubusercontent.com/cgoIT/claude-skills/main/sg-strietwald-news/contao-fill.user.js
// @noframes
// @run-at       document-idle
// @grant        none
// ==/UserScript==

/*
 * Die Daten einer Woche werden einmal als JSON-Datei ausgewählt und im Browser gespeichert.
 * Format: [{ "label": "…", "fields": { "headline", "date", "teaser", "text" } }]
 * Ein Eintrag ist ein Spiel und wird zweimal angeklickt: auf der Nachrichtenmaske
 * (Titel, Datum, Teaser, Bild, veröffentlicht) und auf der Maske des Textelements (Text).
 * Gespeichert wird nichts – Speichern bleibt Handarbeit.
 */

(function () {
    'use strict';

    // Dateiwähler und andere Contao-Dialoge laufen als iframe oder Popup unter derselben
    // Adresse. Dort hat das Panel nichts zu suchen. @noframes deckt den iframe schon ab,
    // die Prüfung greift zusätzlich bei echten Popup-Fenstern.
    if (window.top !== window.self || /[?&]popup=1/.test(location.search)) {
        return;
    }

    const KEY = 'sg-daten';
    const KEY_ERLEDIGT = 'sg-erledigt';
    const KEY_ZU = 'sg-zugeklappt';
    const PREFIX = 'ctrl_';

    // Alle Spielbeiträge nutzen dasselbe Bild (files/sg-strietwald/img/banner3.jpg),
    // 400 × 150 „Exaktes Format", Ausrichtung oben.
    const BILD = 'd5c174b4-597a-11e6-83ee-aa0000f461f4';

    // --- Daten ---------------------------------------------------------------

    function validate(data) {
        if (!Array.isArray(data)) {
            return 'Erwartet wird eine Liste von Einträgen: [ { "label": …, "fields": … } ]';
        }
        for (let i = 0; i < data.length; i++) {
            const e = data[i];
            if (!e || typeof e !== 'object') return `Eintrag ${i + 1} ist kein Objekt.`;
            if (typeof e.label !== 'string' || !e.label) return `Eintrag ${i + 1} hat kein "label".`;
            if (!e.fields || typeof e.fields !== 'object') return `Eintrag ${i + 1} hat kein "fields"-Objekt.`;
            for (const [k, v] of Object.entries(e.fields)) {
                if (typeof v !== 'string') return `Eintrag ${i + 1}, Feld "${k}": Wert ist kein Text.`;
            }
        }
        return null;
    }

    function load() {
        try {
            const data = JSON.parse(localStorage.getItem(KEY) || '[]');
            return validate(data) ? [] : data;
        } catch (e) {
            return [];
        }
    }

    function save(raw) {
        let data;
        try {
            data = JSON.parse(raw);
        } catch (e) {
            return 'Kein gültiges JSON: ' + e.message;
        }
        const problem = validate(data);
        if (problem) return problem;
        localStorage.setItem(KEY, JSON.stringify(data));
        localStorage.removeItem(KEY_ERLEDIGT); // neue Woche, nichts ist erledigt
        return null;
    }

    // Erledigte Einträge werden über ihr Label gemerkt.
    function erledigt() {
        try {
            const l = JSON.parse(localStorage.getItem(KEY_ERLEDIGT) || '[]');
            return Array.isArray(l) ? l : [];
        } catch (e) {
            return [];
        }
    }

    function merkeErledigt(label) {
        const l = erledigt();
        if (!l.includes(label)) l.push(label);
        localStorage.setItem(KEY_ERLEDIGT, JSON.stringify(l));
    }

    // --- Felder --------------------------------------------------------------

    function editor(name) {
        return window.tinymce ? window.tinymce.get(PREFIX + name) : null;
    }

    function exists(name) {
        return !!document.getElementById(PREFIX + name);
    }

    function hasContent(name) {
        const rte = editor(name);
        if (rte) return rte.getContent({ format: 'text' }).trim() !== '';
        const el = document.getElementById(PREFIX + name);
        return !!el && String(el.value).trim() !== '';
    }

    function setField(name, value) {
        const el = document.getElementById(PREFIX + name);
        const rte = editor(name);
        if (rte) {
            rte.setContent(value);
            rte.save(); // sonst steht im abgeschickten Feld noch der alte Inhalt
        } else {
            el.value = value;
        }
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
    }

    // Bild und Häkchen „veröffentlicht" auf der Nachrichtenmaske.
    async function setImage() {
        const box = document.getElementById('opt_addImage_0');
        if (!box) return 'Bildfeld nicht gefunden – Bild von Hand setzen.';
        // click() statt checked: nur so lädt Contao die Bildfelder nach.
        if (!box.checked) box.click();

        let src = null;
        for (let i = 0; i < 50 && !(src = document.getElementById('ctrl_singleSRC')); i++) {
            await new Promise((r) => setTimeout(r, 100));
        }
        if (!src) return 'Bildfelder wurden nicht geladen – Bild von Hand setzen.';
        if (src.value) return 'Vorhandenes Bild beibehalten.';

        src.value = BILD;
        setField('size_0', '400');
        setField('size_1', '150');
        setField('size_3', 'crop');
        const oben = document.querySelector('input[name="floating"][value="above"]');
        if (oben) oben.checked = true;
        return 'Bild gesetzt (Vorschau erst nach dem Speichern).';
    }

    async function fill(entry) {
        // Auch das Textelement hat ein Feld „headline" – dort darf nur der Text hin.
        const textMaske = exists('text');
        const wanted = textMaske ? ['text'] : ['headline', 'date', 'teaser'];
        const here = wanted.filter((n) => n in entry.fields && exists(n));

        if (!here.length || (!textMaske && !exists('teaser'))) {
            return { ok: false, text: 'Hier ist weder eine Nachricht noch ein Textelement offen.' };
        }

        // Das Datum ist bei neuen Beiträgen vorbelegt und zählt deshalb nicht.
        const used = here.filter((n) => n !== 'date' && hasContent(n));
        if (used.length) {
            const go = confirm(
                'Diese Felder sind nicht leer und werden überschrieben:\n\n' +
                used.join(', ') +
                '\n\nFortfahren?'
            );
            if (!go) return { ok: false, text: 'Abgebrochen.' };
        }

        here.forEach((n) => setField(n, entry.fields[n]));
        let text = here.length + ' Feld(er) gefüllt: ' + here.join(', ') + '.';

        if (!textMaske) {
            text += ' ' + (await setImage());
            const pub = document.getElementById('opt_published_0');
            if (pub) {
                pub.checked = true;
                text += ' „Veröffentlicht" angehakt.';
            }
        }
        return { ok: true, text: text + ' Nicht gespeichert.' };
    }

    // --- Oberfläche ----------------------------------------------------------

    const css = `
        #sgfill { position: fixed; right: 12px; bottom: 12px; z-index: 99999;
            width: 280px; font: 13px/1.4 system-ui, sans-serif; color: #111;
            background: #fff; border: 1px solid #999; border-radius: 4px;
            box-shadow: 0 2px 8px rgba(0,0,0,.25); }
        #sgfill h2 { margin: 0; padding: 7px 10px; font-size: 13px; background: #00693c;
            color: #fff; border-radius: 3px 3px 0 0; cursor: pointer; display: flex;
            justify-content: space-between; }
        #sgfill .body { padding: 8px 10px 10px; max-height: 60vh; overflow: auto; }
        #sgfill button { display: block; width: 100%; margin: 0 0 4px; padding: 6px 8px;
            text-align: left; font: inherit; background: #f3f3f3; border: 1px solid #bbb;
            border-radius: 3px; cursor: pointer; }
        #sgfill button:hover { background: #e8e8e8; }
        #sgfill button:focus-visible { outline: 3px solid #0b57d0; outline-offset: 1px; }
        #sgfill .note { margin: 6px 0 0; color: #555; }
        #sgfill .note.err { color: #c80000; }
        #sgfill .link { background: none; border: 0; padding: 4px 0; width: auto;
            color: #0b57d0; text-decoration: underline; }
        #sgfill .zeile { display: flex; gap: 4px; }
        #sgfill .zeile button { margin-bottom: 4px; }
        #sgfill .weg { flex: 0 0 32px; text-align: center; }
    `;

    function build() {
        const box = document.createElement('div');
        box.id = 'sgfill';
        box.innerHTML =
            '<h2><span>SG Strietwald</span><span data-toggle>–</span></h2>' +
            '<div class="body"><div data-list></div>' +
            '<button class="link" data-edit>JSON-Datei wählen …</button>' +
            '<input type="file" accept=".json,application/json" data-file hidden>' +
            '<p class="note" data-note></p></div>';
        document.body.appendChild(box);

        const list = box.querySelector('[data-list]');
        const note = box.querySelector('[data-note]');
        const file = box.querySelector('[data-file]');
        const body = box.querySelector('.body');

        function say(text, isError) {
            note.textContent = text || '';
            note.classList.toggle('err', !!isError);
        }

        function render() {
            const data = load();
            const weg = erledigt();
            list.textContent = '';

            if (!data.length) {
                say('Noch keine Daten geladen.');
                return;
            }

            const offen = data.filter((e) => !weg.includes(e.label));
            offen.forEach((entry) => {
                const zeile = document.createElement('div');
                zeile.className = 'zeile';

                const b = document.createElement('button');
                b.textContent = entry.label;
                b.addEventListener('click', async () => {
                    say('Fülle …');
                    const res = await fill(entry);
                    say(res.text, !res.ok);
                });

                const x = document.createElement('button');
                x.className = 'weg';
                x.textContent = '✓';
                x.title = 'Erledigt – ausblenden';
                x.setAttribute('aria-label', 'Erledigt: ' + entry.label);
                x.addEventListener('click', () => {
                    merkeErledigt(entry.label);
                    render();
                    say(entry.label + ' ausgeblendet.');
                });

                zeile.append(b, x);
                list.appendChild(zeile);
            });

            const versteckt = data.length - offen.length;
            if (versteckt) {
                const zurueck = document.createElement('button');
                zurueck.className = 'link';
                zurueck.textContent = `${versteckt} erledigt – wieder einblenden`;
                zurueck.addEventListener('click', () => {
                    localStorage.removeItem(KEY_ERLEDIGT);
                    render();
                    say('');
                });
                list.appendChild(zurueck);
            }

            if (!offen.length) say('Alles erledigt.');
        }

        function klappe(zu) {
            body.hidden = zu;
            box.querySelector('[data-toggle]').textContent = zu ? '+' : '–';
            localStorage.setItem(KEY_ZU, zu ? '1' : '0');
        }

        box.querySelector('h2').addEventListener('click', () => klappe(!body.hidden));
        klappe(localStorage.getItem(KEY_ZU) === '1');

        box.querySelector('[data-edit]').addEventListener('click', () => file.click());

        file.addEventListener('change', async () => {
            if (!file.files.length) return;
            let problem;
            try {
                problem = save(await file.files[0].text());
            } catch (e) {
                problem = 'Datei konnte nicht gelesen werden: ' + e.message;
            }
            file.value = ''; // sonst löst dieselbe Datei kein zweites „change" aus
            if (problem) {
                say(problem, true);
                return;
            }
            render();
            say('Daten übernommen.');
        });

        render();
        return box;
    }

    // Das Contao-Backend navigiert mit Turbo: der <body> wird ausgetauscht, ohne dass
    // das Userscript neu läuft. Das Panel muss deshalb nach jedem Seitenwechsel neu
    // gebaut werden. Ein Panel, das aus Turbos Seiten-Cache zurückkommt, ist nur noch
    // Markup ohne Klick-Verhalten – daran erkennbar, dass es nicht das zuletzt selbst
    // gebaute ist, und wird ersetzt.
    let meins = null;

    function ensure() {
        if (!document.getElementById('sgfill-style')) {
            const style = document.createElement('style');
            style.id = 'sgfill-style';
            style.textContent = css;
            document.head.appendChild(style);
        }
        if (meins && meins.isConnected && document.getElementById('sgfill') === meins) {
            return;
        }
        document.querySelectorAll('#sgfill').forEach((alt) => alt.remove());
        meins = build();
    }

    document.addEventListener('turbo:load', ensure);
    document.addEventListener('turbo:render', ensure);

    // Vor dem Zwischenspeichern raus, damit kein toter Abzug im Cache landet.
    document.addEventListener('turbo:before-cache', () => {
        if (meins) meins.remove();
        meins = null;
    });

    // Rückfallebene: Turbo bricht Besuche auch mal ab, dann kommt kein render/load mehr
    // und das Panel bliebe weg. Zwei Sekunden Verzug sind verschmerzbar.
    setInterval(ensure, 2000);

    ensure();
})();
