// ==UserScript==
// @name         Scheine für Vereine – Handscanner-Modus
// @namespace    https://github.com/cgoit
// @version      1.0.1
// @description  Vereinsscheine per Hand-/Barcodescanner am PC zuordnen: scannen, Enter, fertig.
// @author       Carsten Götzinger
// @match        https://scheinefuervereine.rewe.de/verein/*
// @updateURL    https://raw.githubusercontent.com/cgoIT/claude-skills/main/userscripts/scheine-fuer-vereine.user.js
// @downloadURL  https://raw.githubusercontent.com/cgoIT/claude-skills/main/userscripts/scheine-fuer-vereine.user.js
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // Einstellungen
  // ---------------------------------------------------------------------------
  const PAUSE_ZWISCHEN_SCHEINEN_MS = 1200; // kleine Pause zwischen zwei Zuordnungen
  const TON_AN = true; // akustisches Feedback (OK / Fehler)
  const LOG_KEY = 'sfv-scanner-log-v1'; // lokales Protokoll im Browser

  // ---------------------------------------------------------------------------
  // Hilfsfunktionen
  // ---------------------------------------------------------------------------
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /** Holt den 11-stelligen Code aus einer Scanner-Eingabe.
   *  Akzeptiert z. B.:
   *   https://vereinsschein-qr.rewe.de/?code=G-Sik5DJHLMtD
   *   G-Sik5DJHLMtD
   *   Sik5DJHLMtD   /   Sik5 DJHL MtD
   */
  function extractCode(raw) {
    if (!raw) return null;
    const s = raw.trim();
    let m = s.match(/[?&]code=(?:G-)?([A-Za-z0-9]{11})\b/i);
    if (m) return m[1];
    m = s.match(/\bG-([A-Za-z0-9]{11})\b/);
    if (m) return m[1];
    const compact = s.replace(/\s+/g, '');
    if (/^[A-Za-z0-9]{11}$/.test(compact)) return compact;
    return null;
  }

  function loadLog() {
    try { return JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); } catch (e) { return []; }
  }
  function saveLog(log) {
    try { localStorage.setItem(LOG_KEY, JSON.stringify(log)); } catch (e) { /* egal */ }
  }

  let audioCtx = null;
  function beep(ok) {
    if (!TON_AN) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const play = (freq, start, dur) => {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.frequency.value = freq;
        o.type = ok ? 'sine' : 'square';
        g.gain.value = 0.08;
        o.connect(g); g.connect(audioCtx.destination);
        o.start(audioCtx.currentTime + start);
        o.stop(audioCtx.currentTime + start + dur);
      };
      if (ok) { play(880, 0, 0.08); play(1320, 0.09, 0.1); }
      else { play(220, 0, 0.18); play(180, 0.2, 0.25); }
    } catch (e) { /* kein Ton möglich */ }
  }

  /** Findet die Vue-Komponente der Code-Eingabe auf der Vereinsseite
   *  (die Komponente mit data.code / data.csrfToken und Methode redeem). */
  function findVoucherVm() {
    const candidates = [];
    document.querySelectorAll('*').forEach((el) => {
      const vm = el.__vue__;
      if (vm && typeof vm.redeem === 'function' && vm.$data && 'csrfToken' in vm.$data && 'code' in vm.$data) {
        if (!candidates.includes(vm)) candidates.push(vm);
      }
    });
    if (!candidates.length) return null;
    // Bevorzugt eine Instanz, die schon ein CSRF-Token hat (= Bot-Prüfung durch),
    // sonst die Instanz auf der Seite selbst (nicht im Dialog).
    return (
      candidates.find((vm) => vm.$data.csrfToken) ||
      candidates.find((vm) => !vm.$el.closest('[role=dialog]')) ||
      candidates[0]
    );
  }

  const isReady = (vm) => vm && !vm.$data.loading && (vm.$data.token !== null || vm.$data.csrfToken !== null);

  function closeHintModal() {
    const store = window.$nuxt && window.$nuxt.$store;
    if (store && store.state.openedModal === 'redeem-more-vouchers') {
      store.commit('setOpenedModal', null);
    }
  }

  // ---------------------------------------------------------------------------
  // Oberfläche
  // ---------------------------------------------------------------------------
  const css = `
    #sfv-panel{position:fixed;right:16px;top:100px;z-index:2147483000;width:340px;max-width:calc(100vw - 32px);
      background:#fff;color:#1d3557;border-radius:14px;box-shadow:0 8px 30px rgba(0,0,0,.25);
      font:14px/1.35 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;text-align:left;overflow:hidden}
    #sfv-panel header{background:#265d8b;color:#fff;padding:10px 14px;display:flex;align-items:center;gap:8px;cursor:move}
    #sfv-panel header b{flex:1;font-size:15px}
    #sfv-panel header button{background:transparent;border:0;color:#fff;font-size:18px;cursor:pointer;padding:0 4px}
    #sfv-body{padding:12px 14px}
    #sfv-input{width:100%;box-sizing:border-box;font:16px monospace;padding:10px;border:3px solid #265d8b;border-radius:8px;outline:none}
    #sfv-input:focus{border-color:#2a9d8f;box-shadow:0 0 0 3px rgba(42,157,143,.25)}
    #sfv-status{margin-top:10px;padding:10px;border-radius:8px;font-weight:600;background:#eef3f8}
    #sfv-status.ok{background:#d8f3dc;color:#1b4332}
    #sfv-status.err{background:#ffe0e0;color:#7a1010}
    #sfv-status.wait{background:#fff3cd;color:#664d03}
    #sfv-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:10px;text-align:center}
    #sfv-stats div{background:#f3f6f9;border-radius:8px;padding:6px 2px}
    #sfv-stats span{display:block;font-size:20px;font-weight:700}
    #sfv-stats small{font-size:11px;color:#555}
    #sfv-list{margin-top:10px;max-height:180px;overflow:auto;font:12px monospace;border-top:1px solid #e3e8ee;padding-top:6px}
    #sfv-list div{display:flex;justify-content:space-between;gap:6px;padding:2px 0}
    #sfv-list .ok{color:#1b7a3a}#sfv-list .used{color:#a05a00}#sfv-list .invalid,#sfv-list .error{color:#b00020}
    #sfv-actions{display:flex;gap:6px;margin-top:10px}
    #sfv-actions button{flex:1;border:1px solid #c7d3df;background:#f7f9fb;border-radius:8px;padding:6px;cursor:pointer;font-size:12px}
    #sfv-panel.min #sfv-body{display:none}
  `;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  const panel = document.createElement('div');
  panel.id = 'sfv-panel';
  panel.innerHTML = `
    <header><b>📷 Handscanner-Modus</b><button id="sfv-min" title="Ein-/Ausklappen">–</button></header>
    <div id="sfv-body">
      <input id="sfv-input" autocomplete="off" spellcheck="false" placeholder="Hier hinein scannen …">
      <div id="sfv-status">Bereit – Schein scannen.</div>
      <div id="sfv-stats">
        <div><span id="sfv-ok">0</span><small>zugeordnet</small></div>
        <div><span id="sfv-used">0</span><small>schon benutzt</small></div>
        <div><span id="sfv-bad">0</span><small>Fehler</small></div>
        <div><span id="sfv-queue">0</span><small>Warteschlange</small></div>
      </div>
      <div id="sfv-list"></div>
      <div id="sfv-actions">
        <button id="sfv-csv">Protokoll als CSV</button>
        <button id="sfv-clear">Protokoll leeren</button>
      </div>
    </div>`;
  document.body.appendChild(panel);

  const $ = (id) => panel.querySelector('#' + id);
  const input = $('sfv-input');
  const statusEl = $('sfv-status');

  function setStatus(text, cls) {
    statusEl.textContent = text;
    statusEl.className = cls || '';
  }

  // Panel verschiebbar
  (function makeDraggable() {
    const head = panel.querySelector('header');
    let sx, sy, ox, oy, drag = false;
    head.addEventListener('mousedown', (e) => {
      if (e.target.tagName === 'BUTTON') return;
      drag = true; sx = e.clientX; sy = e.clientY;
      const r = panel.getBoundingClientRect(); ox = r.left; oy = r.top;
      e.preventDefault();
    });
    window.addEventListener('mousemove', (e) => {
      if (!drag) return;
      panel.style.left = ox + e.clientX - sx + 'px';
      panel.style.top = oy + e.clientY - sy + 'px';
      panel.style.right = 'auto';
    });
    window.addEventListener('mouseup', () => { drag = false; });
  })();
  $('sfv-min').addEventListener('click', () => panel.classList.toggle('min'));

  // ---------------------------------------------------------------------------
  // Protokoll & Statistik
  // ---------------------------------------------------------------------------
  let log = loadLog();
  const session = { ok: 0, used: 0, bad: 0 };
  const labels = { ok: '✔ zugeordnet', used: '⚠ schon benutzt', invalid: '✖ ungültig', error: '✖ Fehler', dup: '⚠ doppelt gescannt' };

  function renderStats() {
    $('sfv-ok').textContent = session.ok;
    $('sfv-used').textContent = session.used;
    $('sfv-bad').textContent = session.bad;
    $('sfv-queue').textContent = queue.length;
  }
  function renderList() {
    const list = $('sfv-list');
    list.innerHTML = '';
    log.slice(-50).reverse().forEach((e) => {
      const d = document.createElement('div');
      d.className = e.status;
      d.innerHTML = `<span>${e.code}</span><span>${labels[e.status] || e.status}</span>`;
      list.appendChild(d);
    });
  }
  function addLog(code, status) {
    log.push({ code, status, time: new Date().toISOString() });
    saveLog(log);
    renderList();
  }

  $('sfv-csv').addEventListener('click', () => {
    const rows = [['Zeitpunkt', 'Code', 'Ergebnis']].concat(
      log.map((e) => [e.time, 'G-' + e.code, labels[e.status] || e.status])
    );
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `vereinsscheine-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('sfv-clear').addEventListener('click', () => {
    if (confirm('Lokales Protokoll wirklich leeren? (Die Zuordnungen bei REWE bleiben natürlich bestehen.)')) {
      log = []; saveLog(log); renderList();
    }
  });

  // ---------------------------------------------------------------------------
  // Warteschlange & Zuordnung
  // ---------------------------------------------------------------------------
  const queue = [];
  let busy = false;

  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const raw = input.value;
    input.value = '';
    const code = extractCode(raw);
    if (!code) {
      beep(false);
      setStatus(`Konnte keinen Code erkennen: „${raw.slice(0, 60)}“`, 'err');
      return;
    }
    const alreadyOk = log.some((l) => l.code === code && l.status === 'ok');
    if (alreadyOk || queue.includes(code)) {
      beep(false);
      session.used++;
      addLog(code, 'dup');
      renderStats();
      setStatus(`G-${code} wurde bereits gescannt – übersprungen.`, 'err');
      return;
    }
    queue.push(code);
    renderStats();
    processQueue();
  });

  async function waitForReady(timeoutMs) {
    const start = Date.now();
    let warned = false;
    for (;;) {
      const vm = findVoucherVm();
      if (isReady(vm)) return vm;
      if (!warned && Date.now() - start > 2500) {
        warned = true;
        setStatus('Warte auf die Sicherheitsprüfung von REWE (Cloudflare) … ggf. das Kästchen auf der Seite bestätigen.', 'wait');
      }
      if (Date.now() - start > timeoutMs) return null;
      await sleep(250);
    }
  }

  async function processQueue() {
    if (busy) return;
    busy = true;
    try {
      while (queue.length) {
        const code = queue[0];
        renderStats();
        setStatus(`G-${code} wird zugeordnet …`, 'wait');

        const vm = await waitForReady(120000);
        if (!vm) {
          beep(false);
          setStatus('Die Seite ist nicht bereit (Sicherheitsprüfung fehlt). Bitte Seite neu laden – die Warteschlange bleibt solange stehen.', 'err');
          break;
        }

        closeHintModal();
        vm.$data.error = null;
        vm.$data.code = code;
        await vm.$nextTick();
        await vm.redeem();

        const err = vm.$data.error;
        queue.shift();
        if (!err) {
          session.ok++;
          addLog(code, 'ok');
          beep(true);
          setStatus(`✔ G-${code} zugeordnet. Nächsten Schein scannen.`, 'ok');
        } else if (err === 'used') {
          session.used++;
          addLog(code, 'used');
          beep(false);
          setStatus(`⚠ G-${code} wurde bereits zugeordnet.`, 'err');
        } else if (err === 'invalid') {
          session.bad++;
          addLog(code, 'invalid');
          beep(false);
          setStatus(`✖ G-${code} ist ungültig.`, 'err');
        } else {
          session.bad++;
          addLog(code, 'error');
          beep(false);
          setStatus(`✖ Technisches Problem bei G-${code} (${err}). Ggf. Seite neu laden und erneut scannen.`, 'err');
        }
        renderStats();
        await sleep(300);
        closeHintModal();
        if (queue.length) await sleep(PAUSE_ZWISCHEN_SCHEINEN_MS);
      }
    } catch (e) {
      console.error('[SfV-Scanner]', e);
      beep(false);
      setStatus('Unerwarteter Fehler: ' + (e && e.message ? e.message : e), 'err');
    } finally {
      busy = false;
      renderStats();
      input.focus();
    }
  }

  // Scanner-Feld immer im Fokus halten (außer man klickt bewusst in ein anderes Feld)
  setInterval(() => {
    const a = document.activeElement;
    const otherField = a && a !== input && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable);
    if (!otherField && !panel.classList.contains('min') && a !== input) input.focus();
  }, 500);

  renderList();
  renderStats();
  input.focus();

  // Kurzer Selbsttest: ist die Code-Komponente der Seite auffindbar?
  setTimeout(() => {
    if (!findVoucherVm()) {
      setStatus('Hinweis: Code-Eingabe der Seite nicht gefunden – evtl. hat REWE die Seite geändert.', 'err');
    }
  }, 4000);
})();
