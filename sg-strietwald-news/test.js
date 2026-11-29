// Selbsttest ohne Browser: node test.js
const assert = require('assert'), fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'contao-fill.user.js'), 'utf8');
const code = src.slice(src.indexOf('const PREFIX'), src.indexOf('// --- Oberfläche'));
const entry = { label: 'x', fields: { headline: 'H', date: '07.11.2026', teaser: '<p>T</p>', text: '<p>X</p>' } };

async function run(ids, { answer = true } = {}) {
    const els = {};
    const make = (id) => (els[id] = { value: '', checked: false, dispatchEvent() {} });
    ids.forEach(make);
    if (els.opt_addImage_0) els.opt_addImage_0.click = () => {
        els.opt_addImage_0.checked = true;
        ['singleSRC', 'size_0', 'size_1', 'size_3'].forEach((n) => make('ctrl_' + n)); // Nachladen
    };
    const document = { getElementById: (id) => els[id] || null, querySelector: () => null };
    const api = new Function('document', 'window', 'confirm', 'Event', code + 'return { fill };')(
        document, {}, () => answer, class {});
    return { els, run: () => api.fill(entry) };
}

(async () => {
    // Nachrichtenmaske: Felder, Bild, veröffentlicht
    let t = await run(['ctrl_headline', 'ctrl_date', 'ctrl_teaser', 'opt_addImage_0', 'opt_published_0']);
    assert((await t.run()).ok);
    assert.equal(t.els.ctrl_headline.value, 'H');
    assert.equal(t.els.ctrl_singleSRC.value, 'd5c174b4-597a-11e6-83ee-aa0000f461f4');
    assert.equal(t.els.ctrl_size_1.value, '150');
    assert(t.els.opt_published_0.checked);

    // Textelement: nur Text, Überschrift bleibt leer
    t = await run(['ctrl_headline', 'ctrl_text']);
    assert((await t.run()).ok);
    assert.equal(t.els.ctrl_text.value, '<p>X</p>');
    assert.equal(t.els.ctrl_headline.value, '');

    // Überschreiben abgelehnt
    t = await run(['ctrl_text'], { answer: false });
    t.els.ctrl_text.value = 'alt';
    assert(!(await t.run()).ok);
    assert.equal(t.els.ctrl_text.value, 'alt');

    // fremde Maske
    t = await run(['ctrl_headline']);
    assert(!(await t.run()).ok);
    assert.equal(t.els.ctrl_headline.value, '');
    console.log('OK');
})().catch((e) => { console.error(e); process.exit(1); });
