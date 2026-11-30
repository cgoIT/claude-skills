// ==UserScript==
// @name         MeinTurnierplan: Spielplan und Tabellen nicht überlappen
// @namespace    local.meinturnierplan.layoutfix
// @version      1.0
// @description  Behebt die Überlappung von Spielplan und Tabellen auf der Seite "Turnier durchführen" (Ergebniseingabe), damit die Icons rechts im Spielplan wieder klickbar sind.
// @match        https://www.meinturnierplan.de/exec.php*
// @updateURL    https://raw.githubusercontent.com/cgoIT/claude-skills/main/userscripts/meinturnierplan-layout-fix.user.js
// @downloadURL  https://raw.githubusercontent.com/cgoIT/claude-skills/main/userscripts/meinturnierplan-layout-fix.user.js
// @run-at       document-end
// @grant        GM_addStyle
// ==/UserScript==

(function () {
    'use strict';

    // Ursache: Der Spielplan liegt in einer Grid-Spalte mit 60 % Breite, die Tabelle darin
    // ist aber breiter und ragt in die Spalte mit den Gruppentabellen hinein.
    // Lösung: linke Spalte so breit wie der Spielplan, rechte Spalte daneben.
    // Nur ab 768 px Fensterbreite (dort wird das 2-Spalten-Layout der Seite verwendet).
    const css = `
        @media (min-width: 768px) {
            div[class*="grid-cols-[60%_40%]"] {
                grid-template-columns: max-content minmax(0, 1fr) !important;
                width: max-content !important;
                max-width: none !important;
                gap: 24px !important;
            }
        }
    `;

    if (typeof GM_addStyle === 'function') {
        GM_addStyle(css);
    } else {
        const style = document.createElement('style');
        style.textContent = css;
        document.head.appendChild(style);
    }
})();
