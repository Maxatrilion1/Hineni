// End to end, as a new visitor on an iPhone: every tap a real tap, every step checked.
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..'), OUT = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'hineni-e2e-'));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { let f = path.join(ROOT, q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); }).listen(8787);
const fails = [];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 3, timezoneId: 'America/New_York' });
  await ctx.addInitScript(() => localStorage.setItem('hineni.loc', JSON.stringify({ name: 'New York', lat: 40.7128, lon: -74.006, tz: 'America/New_York' })));
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !/ERR_|gc\.zgo|goatcounter|Failed to load resource/.test(m.text()) && errs.push(m.text()));
  p.on('crash', () => fails.push('PAGE CRASHED'));
  let n = 0, peak = 0;
  const mem = () => p.evaluate(() => { let mb = 0; document.querySelectorAll('.or2, .ring-ghost, .halos-ghost .or2, .morph, #dial, .center, .intro canvas').forEach((el) => { const r = el.getBoundingClientRect(); if (r.width) mb += r.width * r.height * 36 / 1e6; }); return Math.round(mb); });
  const state = () => p.evaluate(() => ({ step: document.body.dataset.jstep || '', level: document.querySelector('#centerBtn')?.dataset.level, mode: document.querySelector('#modeSpace')?.getAttribute('aria-selected') === 'true' ? 'space' : 'time', journey: !document.getElementById('journey').hidden }));
  const center = (sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; if (!e.closest('#dialWrap')) e.scrollIntoView({ block: 'center', inline: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
  const tap = async (sel) => { await center(sel); await p.waitForTimeout(250); const c = await center(sel); if (!c) { fails.push(`no ${sel} to tap`); return false; } await p.mouse.click(c[0], c[1]); return true; };
  const outside = async () => { await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(200); const r = await p.evaluate(() => { const d = document.getElementById('dial').getBoundingClientRect(); return [8, d.top + d.height / 2]; }); await p.mouse.click(r[0], r[1]); };
  // Layout: text inside its boxes, nothing wider than the screen, words inside their blocks on the dial.
  const layout = () => p.evaluate(() => {
    const bad = [];
    // Check inside every fold too, as it looks when opened; then close them again.
    const shut = [...document.querySelectorAll('#panel details:not([open])')]; shut.forEach((d) => (d.open = true));
    const vis = (el) => (el.offsetParent || el.tagName === 'svg') && !el.closest('details:not([open]) > :not(summary)');
    document.querySelectorAll('.info *, .journey *, dialog[open] *, .top *').forEach((el) => {
      if (!vis(el)) return;
      const cs = getComputedStyle(el);
      if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && !['auto', 'hidden', 'clip', 'scroll'].includes(cs.overflowX) && cs.textOverflow !== 'ellipsis') bad.push(`spills: ${el.tagName}.${el.className} "${(el.textContent || '').trim().slice(0, 30)}"`);
    });
    document.querySelectorAll('.pcard, .kv, .btn, .pill, .lad, .facets > div, .seals > div, .set-row, .opt, .journey').forEach((box) => {
      if (!vis(box)) return;
      const b = box.getBoundingClientRect();
      box.querySelectorAll('*').forEach((c) => { if (!vis(c)) return; const r = c.getBoundingClientRect(); if (r.width && r.height && (r.right > b.right + 1.5 || r.left < b.left - 1.5) && !c.closest('.ladder')) bad.push(`out of box ${box.className.split(' ')[0]}: "${(c.textContent || '').trim().slice(0, 30)}"`); });
    });
    if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('page wider than the screen');
    shut.forEach((d) => (d.open = false));
    return [...new Set(bad)].slice(0, 6);
  });
  const check = async (label, want, wait = 4600) => {
    let m = 0; for (let t = 0; t < wait; t += 400) { await p.waitForTimeout(400); m = Math.max(m, await mem()); }
    peak = Math.max(peak, m);
    const s = await state(), bad = Object.entries(want).filter(([k, v]) => s[k] !== v);
    await p.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-${label}.png` });
    const lay = await layout();
    const line = `${label.padEnd(22)} ${bad.length ? 'FAIL ' + JSON.stringify(s) : 'ok'}  ~${m} MB${lay.length ? '  LAYOUT: ' + lay.join(' | ') : ''}`;
    if (bad.length || lay.length) fails.push(line);
    console.log(line);
  };
  await p.goto('http://localhost:8787/'); await p.waitForTimeout(2000);
  await check('spiral', { journey: false }, 400);
  await tap('.intro-go'); await check('landed on the rings', { step: 'nest', journey: true }, 5000);
  await p.mouse.click(195, 330); await check('6000 years', { step: 'world', level: 'world' }, 6000);
  for (const [step, level] of [['shemitah', 'shemitah'], ['year', 'year'], ['month', 'month'], ['week', 'week'], ['day', 'day']]) {
    await tap('#dial .rs.now'); await check(`journey: ${step}`, { step, level });
  }
  await tap('#dial .seg.now'); await check('journey: hour', { step: 'hour', level: 'hour' });
  await tap('#centerBtn'); await p.waitForTimeout(600);
  const red = await p.evaluate(() => document.getElementById('wrongFx')?.className);
  await check('wrong tap: stays, red', { step: 'hour', level: 'hour' }, 800);
  if (red !== 'wrong-in') fails.push('wrong tap: no red glow');
  await outside(); await check('journey ends: today', { level: 'day', journey: false }, 6500);
  const welcomed = await p.evaluate(() => !!document.querySelector('.welcome'));
  if (!welcomed) fails.push('no welcome card at the end of the journey');
  console.log('welcome card'.padEnd(22), welcomed ? 'ok' : 'FAIL');
  if (welcomed) {
    // "Keep it on my phone" opens its own page in Settings, each way has its page, Back walks back to Settings
    await tap('.welcome [data-w="keep"]'); await p.waitForTimeout(600);
    const pg = () => p.evaluate(() => document.getElementById('setDlg').open && document.querySelector('#setDlg .pg:not([hidden])')?.dataset.pg);
    const seen = [await pg()];
    for (const w of ['app', 'widget-home', 'widget-lock']) {
      await tap(`#setDlg .pg[data-pg="get"] [data-go="${w}"]`); await p.waitForTimeout(500); seen.push(await pg());
      const lay = await layout(); if (lay.length) fails.push(`${w} LAYOUT: ` + lay.join(' | '));
      await p.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-get-${w}.png` });
      if (w === 'widget-lock') {
        await tap('#setDlg .pg[data-pg="widget-lock"] .copy-widget'); await p.waitForTimeout(1000);
        const clip = await p.evaluate(() => navigator.clipboard.readText().then((t) => t.length));
        if (clip < 500) fails.push('copy widget: clipboard empty');
        console.log('copy widget'.padEnd(22), clip > 500 ? 'ok' : 'FAIL', `(${clip} characters)`);
      }
      await tap('#setBack'); await p.waitForTimeout(400); seen.push(await pg());
    }
    await tap('#setBack'); await p.waitForTimeout(400); seen.push(await pg());
    const want = 'get,app,get,widget-home,get,widget-lock,get,main';
    if (seen.join() !== want) fails.push(`get pages: ${seen.join()} (want ${want})`);
    console.log('keep it on my phone'.padEnd(22), seen.join() === want ? 'ok' : 'FAIL', seen.join(' > '));
    await tap('#setClose'); await p.waitForTimeout(300);
  }
  // The app itself
  await tap('#centerBtn'); await check('tap middle: hour', { level: 'hour' });
  await outside(); await check('tap outside: day', { level: 'day' });
  await outside(); await check('tap outside: week', { level: 'week' });
  await tap('#dial .rs.now'); await check('tap gold: day', { level: 'day' });
  for (const l of ['week', 'month', 'year', 'shemitah', 'world']) { await tap(`.lad[data-lad="${l}"]`); await check(`ladder: ${l}`, { level: l }); }
  await tap('.lad[data-lad="day"]'); await check('ladder: day', { level: 'day' });
  // Quick taps in a row must not tangle
  await outside(); await p.waitForTimeout(300); await outside(); await p.waitForTimeout(300); await outside();
  await check('three quick taps out', { level: 'year' });
  await tap('#nowBtn'); await check('Today button', { level: 'day' });
  await tap('#modeSpace'); await check('Space', { mode: 'space' }, 1500);
  await tap('#modeTime'); await check('back to Time', { mode: 'time', level: 'day' }, 1500);
  // Settings
  await tap('#setBtn'); await p.waitForTimeout(500);
  const ver = await p.evaluate(() => document.querySelectorAll('#ver button').length);
  if (ver !== 2) fails.push('settings: Clean/Detailed missing');
  await tap('#snd [data-snd="off"]'); await p.waitForTimeout(300);
  const snd = await p.evaluate(() => JSON.parse(localStorage.getItem('hineni.prefs') || localStorage.getItem('prefs') || '{}').sound);
  await tap('#snd [data-snd="on"]'); await p.waitForTimeout(300);
  if (snd !== false) fails.push('soundtrack: Off did not stick');
  console.log('soundtrack off/on'.padEnd(22), snd === false ? 'ok' : 'FAIL');
  await tap('.ver [data-ver="clean"]'); await p.waitForTimeout(500);
  const setLay = await layout(); if (setLay.length) fails.push('settings LAYOUT: ' + setLay.join(' | '));
  await p.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-settings.png` });
  console.log('settings'.padEnd(22), ver === 2 ? 'ok' : 'FAIL');
  await tap('#donateBtn'); await p.waitForTimeout(600);
  const zelle = await p.evaluate(() => navigator.clipboard.readText());
  if (zelle !== '4348823721') fails.push('donate: number not copied');
  console.log('donate'.padEnd(22), zelle === '4348823721' ? 'ok' : 'FAIL', `(copied ${zelle})`);
  await tap('#locBtn'); await p.waitForTimeout(500);
  const loc = await p.evaluate(() => document.getElementById('locDlg').open);
  if (!loc) fails.push('location dialog did not open');
  await p.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-location.png` });
  await tap('#locClose'); console.log('location'.padEnd(22), loc ? 'ok' : 'FAIL');
  await check('clean view', { level: 'day' }, 800);
  // Sit across a minute change: nothing should be redrawn or break
  await p.waitForTimeout(61000); await check('a minute later', { level: 'day' }, 400);
  // Start the journey again, from Settings
  await tap('#setBtn'); await p.waitForTimeout(400); await tap('#replayJourney'); await p.waitForTimeout(1500);
  const again = await p.evaluate(() => document.body.classList.contains('intro-on') && !!document.querySelector('.intro'));
  if (!again) fails.push('journey did not start again');
  console.log('journey again'.padEnd(22), again ? 'ok' : 'FAIL');
  console.log('PEAK graphics memory ~' + peak + ' MB');
  console.log('page errors:', errs.length ? errs : 'none');
  console.log(fails.length ? 'FAILED:\n  ' + fails.join('\n  ') : 'ALL PASSED');
  await b.close(); srv.close();
})();
