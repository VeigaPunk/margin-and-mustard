// Browser smoke test: every tab, every sheet, four viewports, no console errors, no overflow, screenshots in build/screenshots.
//   node tools/smoke.mjs            (set PLAYWRIGHT to a playwright package path if it is not resolvable)
import { createRequire } from 'node:module';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const found = [process.env.PLAYWRIGHT, '/opt/node-tools/node_modules/playwright'].find((p) => p && existsSync(p)) || 'playwright';
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
const { chromium } = require(found);
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../build/screenshots'); // ignored; docs/screenshots is curated by hand
mkdirSync(OUT, { recursive: true });

const VIEWS = [
  { name: 'phone-360', width: 360, height: 740, dpr: 1.5 },
  { name: 'phone-412', width: 412, height: 915, dpr: 1.5 },
  { name: 'tablet-800', width: 800, height: 1280, dpr: 1 },
  { name: 'landscape-915', width: 915, height: 412, dpr: 1 },
  { name: 'tablet-wide-1280', width: 1280, height: 800, dpr: 1 },
];
const { server, url } = await serve();
const browser = await chromium.launch();
const problems = [];
let checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) problems.push(msg); };

for (const v of VIEWS) {
  const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${v.name}: console ${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`${v.name}: uncaught ${e.message}`));
  page.on('requestfailed', (r) => problems.push(`${v.name}: failed ${r.url()}`));
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) problems.push(`${v.name}: ${r.status()} ${r.url()}`); });
  const ui = (id) => page.locator(`[data-ui="${id}"]`).last();
  const audit = async (where) => {
    const bad = await page.evaluate(() => {
      const out = [];
      const vw = document.documentElement.clientWidth;
      if (document.documentElement.scrollWidth > vw + 1) out.push(`page is ${document.documentElement.scrollWidth}px wide`);
      const top = [...document.querySelectorAll('.sheet')].pop();
      const scope = top || document.querySelector('#title:not([hidden])') || document.getElementById('app');
      for (const el of scope.querySelectorAll('*')) {
        if (!el.offsetParent || el.closest('.floater,svg,.toast')) continue;
        const b = el.getBoundingClientRect();
        if (b.width && (b.right > vw + 1 || b.left < -1)) out.push(`${el.className || el.tagName} overflows sideways`);
        if (el.scrollWidth > el.clientWidth + 1 && el.children.length === 0 && el.clientWidth > 0 && getComputedStyle(el).overflow !== 'visible') out.push(`"${el.textContent}" is clipped`);
        if (el.matches('button') && el.closest('.sheet,.hud,.tabs,.row,.cover') && (b.height < 43.5 || b.width < 43.5)) out.push(`small target ${el.dataset.ui || el.className} ${Math.round(b.width)}x${Math.round(b.height)}`);
      }
      return [...new Set(out)].slice(0, 6);
    });
    checks++;
    for (const b of bad) problems.push(`${v.name}/${where}: ${b}`);
  };
  const shot = (name) => page.screenshot({ path: path.join(OUT, `${v.name}-${name}.jpg`), type: 'jpeg', quality: 80 });
  const sheet = async (id) => { await page.waitForSelector(`[data-modal="${id}"]`, { timeout: 4000 }); await page.waitForTimeout(450); await audit(id); };
  const gone = (id) => page.waitForSelector(`[data-modal="${id}"]`, { state: 'detached', timeout: 4000 });

  await page.goto(`${url}?debug=1`);
  await page.waitForSelector('.cover');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);
  await audit('title'); await shot('01-title');
  for (const [btn, id, close] of [['how', 'guide', 'close'], ['records', 'records', 'close'], ['settings', 'settings', 'done']]) {
    await ui(btn).click(); await sheet(id); await shot(`02-${id}`);
    if (id === 'settings') { await ui('shred').click(); await sheet('shred'); await shot('02-shred'); await ui('keep').click(); await gone('shred'); }
    await ui(close).click(); await gone(id);
  }
  await page.evaluate(() => window.MarginMustard.back()); await sheet('exit'); await ui('stay').click(); await gone('exit');
  await ui('new').click(); await sheet('charter'); await shot('03-charter');
  await ui('charter-normal').click(); await ui('sign').click(); await gone('charter');
  await page.evaluate(() => { const S = window.__mm.G.S; S.seed = 4242; S.dilemmaAt = S.ambientAt = 1e9; });
  await page.waitForTimeout(700);
  await audit('game'); await shot('04-land-start');
  await page.locator('[data-act="sow"]').click(); await page.locator('[data-act="cattle"]').click();
  await page.waitForTimeout(300);
  ok(await page.evaluate(() => window.__mm.G.S.tutorial.length === 2), `${v.name}: checklist did not advance`);
  // A blocked order explains itself
  await page.evaluate(() => { window.__mm.G.S.cash = 5; window.__mm.render(); });
  await page.locator('[data-act="irrigation"]').click({ force: true });
  await page.waitForSelector('.toast.deny'); await shot('05-denied');
  await page.evaluate(() => { window.__mm.G.S.cash = 1600; });
  // Every tab, tapping every control once with money to burn
  for (let i = 0; i < 4; i++) {
    await page.locator(`[data-tab="${i}"]`).click();
    await page.evaluate(() => { window.__mm.G.S.cash = 90000; window.__mm.render(); });
    for (const row of await page.locator('.row').all()) await row.click({ force: true });
    await page.waitForTimeout(500);
    await audit(`tab${i}`);
    await shot(`06-tab${i}-dirty`);
    while (await page.locator('.row.policy.on').count()) await page.locator('.row.policy.on').first().click({ force: true });
  }
  // Settled mid-game view of each division
  await page.evaluate(() => {
    const S = window.__mm.G.S;
    Object.assign(S, { cash: 3420, trust: 71, scrutiny: 34, board: 22, disease: 8, morale: 78, feed: 210, soil: 82, cattle: 34, patties: 64, tutorial: ['sow', 'cattle', 'rush', 'train', 'grant'], q: 2, qt: 60 });
    S.up.irrigation = 2; S.up.line = 2; S.up.kitchen = 2; S.up.pasture = 2;
    for (let i = 0; i < 60; i++) S.hist.push([3 + i * 0.09 + Math.sin(i / 3) * 1.2, 2.6 + Math.floor(i / 20) * 1.02, 0].map((x, k) => (k === 2 ? 3 + i * 0.09 : x)));
    window.__mm.G.saved = S;
  });
  await page.waitForTimeout(3600);
  for (let i = 0; i < 4; i++) { await page.locator(`[data-tab="${i}"]`).click(); await page.waitForTimeout(700); await audit(`tab${i} calm`); await shot(`07-tab${i}`); }
  // Meters, log, menu, pause, speed
  for (const k of ['trust', 'scrutiny', 'board']) { await ui(`meter-${k}`).click(); await sheet('why'); if (k === 'trust') await shot('08-why'); await ui('close').click(); await gone('why'); }
  await ui('ticker').click(); await sheet('log'); await shot('09-log'); await ui('close').click(); await gone('log');
  await ui('speed4').click(); await ui('pause').click(); await page.waitForTimeout(200); await audit('paused'); await shot('10-paused');
  const t0 = await page.evaluate(() => window.__mm.G.S.t); await page.waitForTimeout(500);
  ok(t0 === await page.evaluate(() => window.__mm.G.S.t), `${v.name}: time moved while paused`);
  await ui('unpause').click();
  await page.waitForTimeout(400);
  ok(t0 < await page.evaluate(() => window.__mm.G.S.t), `${v.name}: time did not resume`);
  await ui('menu').click(); await sheet('menu'); await shot('11-menu');
  await ui('guide').click(); await sheet('guide'); await page.evaluate(() => window.MarginMustard.back()); await gone('guide');
  await ui('resume').click(); await gone('menu');
  // Dilemma: Back must not dismiss it, a choice must resolve it
  await page.evaluate(() => window.__mm.dilemma('columnist')); await sheet('dilemma'); await shot('12-dilemma');
  await page.evaluate(() => window.MarginMustard.back()); await sheet('menu'); await ui('resume').click(); await gone('menu');
  await ui('choice1').click(); await page.waitForTimeout(200); await audit('dilemma result'); await shot('13-dilemma-result');
  await ui('carry').click(); await gone('dilemma');
  // Every dilemma fits on the screen
  const ids = await page.evaluate(async () => (await import('./js/data/events.js')).DILEMMAS.map((d) => d.id));
  for (const id of ids) { await page.evaluate((x) => window.__mm.dilemma(x), id); await page.waitForTimeout(20); await audit(`dilemma ${id}`); await page.evaluate(() => { window.__mm.G.S.cash = 5000; }); await page.locator('[data-ui^="choice"]').first().click({ force: true }).catch(() => {}); }
  await page.evaluate(() => { const S = window.__mm.G.S; Object.assign(S, { cash: 3000, trust: 74, scrutiny: 20, board: 10, phase: 'run', dilemma: null }); window.__mm.endQuarter(); });
  await sheet('review'); await shot('14-review');
  // Survives a reload in the middle of a review
  await page.reload(); await page.waitForSelector('.cover'); await ui('continue').click(); await sheet('review');
  await ui('next').click(); await sheet('resolution'); await shot('15-resolution');
  await page.locator('.resolution').first().click(); await ui('adopt').click(); await gone('resolution');
  ok(await page.evaluate(() => window.__mm.G.S.q === 3 && window.__mm.G.S.resolutions.length === 1), `${v.name}: quarter did not begin`);
  // Seasons, for the pictures
  if (v.name === 'phone-412') for (let q = 3; q < 6; q++) { await page.evaluate((x) => { window.__mm.G.S.q = x; }, q); await page.locator('[data-tab="0"]').click(); await page.waitForTimeout(300); await shot(`16-season${q % 4}`); }
  // Background and foreground
  await page.evaluate(() => window.MarginMustard.pause());
  ok(await page.evaluate(() => window.__mm.G.paused), `${v.name}: background did not pause`);
  await page.evaluate(() => window.MarginMustard.resume());
  await page.evaluate(() => { window.__mm.G.S.ext.hectares = 12; window.__mm.G.S.ext.wages = 300; window.__mm.finish('floated'); });
  await sheet('over'); await shot('17-ending'); await ui('second').click(); await sheet('ledger2'); await shot('18-second-ledger');
  await ui('totitle').click(); await page.waitForSelector('.cover');
  await ui('records').click(); await sheet('records'); await shot('19-records');
  ok(await page.evaluate(() => window.__mm.G.meta.finished === 1), `${v.name}: run not recorded once`);
  await ui('close').click();
  // Corrupt save must not stop the office opening
  await page.evaluate(() => { localStorage.setItem('margin-mustard/run', '{"v":1,"cash":'); localStorage.setItem('margin-mustard/records', '[[['); localStorage.setItem('margin-mustard/settings', '7'); });
  await page.reload(); await page.waitForSelector('.cover');
  // Large system font: words grow, layout holds
  await page.addStyleTag({ content: 'html{font-size:130%}' });
  await ui('new').click(); await sheet('charter'); await ui('sign').click(); await page.waitForTimeout(500);
  for (let i = 0; i < 4; i++) { await page.locator(`[data-tab="${i}"]`).click(); await page.waitForTimeout(100); await audit(`tab${i} large text`); }
  await shot('20-large-text');
  await ctx.close();
}
await browser.close();
server.close();
console.log(`${checks} checks across ${VIEWS.length} viewports`);
if (problems.length) { console.error(`${problems.length} problems:\n` + problems.map((p) => ` - ${p}`).join('\n')); process.exit(1); }
console.log('No console errors, no overflow, no missing sheets.');
