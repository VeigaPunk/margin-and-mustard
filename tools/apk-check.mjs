// Runs the web layer exactly as packaged: extracts assets/www from a built APK, serves it from the shell's https
// origin with the shell's headers, installs a fake AndroidBridge, and plays an idle company to its end.
//   node tools/apk-check.mjs [path/to.apk]
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const found = [process.env.PLAYWRIGHT, '/opt/node-tools/node_modules/playwright'].find((p) => p && existsSync(p)) || 'playwright';
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
const { chromium } = require(found);
const here = path.dirname(fileURLToPath(import.meta.url));
const apk = path.resolve(process.argv[2] || path.join(here, '../dist/margin-and-mustard-1.0.0.apk'));
const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-apk-'));
execFileSync('unzip', ['-q', apk, 'assets/www/*', '-d', dir]);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' };
const problems = [];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 393, height: 780 }, deviceScaleFactor: 2.75, hasTouch: true, isMobile: true });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) problems.push(m.text()); });
page.on('pageerror', (e) => problems.push(`uncaught: ${e.message}`));
await page.route('**/*', (route) => {
  const u = new URL(route.request().url());
  const file = path.join(dir, 'assets/www', u.pathname);
  if (u.origin !== 'https://appassets.androidplatform.net' || !existsSync(file)) { problems.push(`refused ${u}`); return route.fulfill({ status: 403 }); }
  return route.fulfill({ status: 200, contentType: TYPES[path.extname(file)], headers: { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': 'https://appassets.androidplatform.net' }, body: readFileSync(file) });
});
// The fake shell keeps its filing cabinet in sessionStorage so it survives a reload, as app storage would.
await page.addInitScript(() => {
  window.calls = [];
  const cab = (k) => `cabinet:${k}`;
  window.AndroidBridge = {
    haptic: (k) => window.calls.push(k), exitApp: () => window.calls.push('EXIT'), getAppVersion: () => '1.0.0',
    saveRecord: (k, v) => { sessionStorage.setItem(cab(k), v); return true; },
    loadRecord: (k) => sessionStorage.getItem(cab(k)) || '',
    clearRecord: (k) => sessionStorage.removeItem(cab(k)),
    keepAwake: (on) => window.calls.push(`AWAKE:${on}`),
    otherAudioPlaying: () => false,
  };
});
const need = (c, m) => { if (!c) problems.push(m); };
const ui = (id) => page.locator(`[data-ui="${id}"]`).last();
const back = () => page.evaluate(() => window.MarginMustard.back());

await page.goto('https://appassets.androidplatform.net/index.html?debug=1');
await page.waitForSelector('.cover');
// Back on the title asks before leaving
need((await back()) === true, 'back was not handled on the title');
await page.waitForSelector('[data-modal=exit]'); await back(); await page.waitForSelector('[data-modal=exit]', { state: 'detached' });
await back(); await ui('leave').click();
need(await page.evaluate(() => window.calls.includes('EXIT')), 'exitApp was not called');
// Found a company; music must run after a gesture and stop in the background
await ui('new').click(); await ui('sign').click(); await page.waitForSelector('.hud');
await page.waitForTimeout(600);
need(await page.evaluate(() => window.__mm.audio.ctx && window.__mm.audio.ctx.state === 'running'), 'audio did not start after a gesture');
await page.evaluate(() => window.MarginMustard.pause()); await page.waitForTimeout(200);
need(await page.evaluate(() => window.__mm.audio.ctx.state === 'suspended' && window.__mm.G.paused), 'background did not suspend');
await page.evaluate(() => window.MarginMustard.resume()); await page.waitForTimeout(200);
need(await page.evaluate(() => window.__mm.audio.ctx.state === 'running'), 'audio did not come back');
await ui('unpause').click();
await page.locator('[data-act=sow]').click();
need(await page.evaluate(() => window.calls.includes('confirm')), 'no haptics through the bridge');
need(await page.evaluate(() => window.calls.includes('AWAKE:true') && window.calls.lastIndexOf('AWAKE:true') > window.calls.lastIndexOf('AWAKE:false')), 'the screen is not kept awake while trading');
// Saves are mirrored to the shell, and a wiped WebView profile is restored from that copy
await page.waitForTimeout(900);
const spent = await page.evaluate(() => window.__mm.G.S.cash);
need(await page.evaluate(() => (sessionStorage.getItem('cabinet:margin-mustard/run') || '').includes('"seed0"')), 'the run was not mirrored to the shell');
await page.evaluate(() => { window.MarginMustard.pause(); localStorage.clear(); });
await page.reload();
await page.waitForSelector('.cover');
need(await ui('continue').count(), 'a wiped profile did not offer to continue from the shell copy');
await ui('continue').click(); await page.waitForSelector('.hud');
need(Math.abs((await page.evaluate(() => window.__mm.G.S.cash)) - spent) < 60, 'the restored company is not the one that was saved');
need(await page.evaluate(() => !!localStorage.getItem('margin-mustard/run')), 'the restored run was not written back to localStorage');
await page.waitForTimeout(300);
for (const s of ['tap', 'tab', 'buy', 'invest', 'on', 'off', 'deny', 'bad', 'news', 'dilemma', 'bell', 'win', 'lose', 'achievement']) await page.evaluate((x) => window.__mm.audio.play(x), s);
// Frame cost on a throttled processor
const cdp = await page.context().newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
for (let i = 0; i < 4; i++) {
  await page.locator(`[data-tab="${i}"]`).click();
  const ms = await page.evaluate(async () => { const n = []; let last = performance.now(); for (let k = 0; k < 60; k++) await new Promise((r) => requestAnimationFrame((t) => { n.push(t - last); last = t; r(); })); n.sort((a, b) => a - b); return n[Math.floor(n.length * 0.9)]; });
  console.log(`tab ${i}: 90th percentile frame ${ms.toFixed(1)} ms at 4x CPU throttling`);
}
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
// Do nothing at all until the company ends, pressing only what the sheets demand
let sheets = 0;
for (let guard = 0; guard < 400; guard++) {
  await page.evaluate(() => { if (window.__mm.G.S && window.__mm.G.S.phase === 'run') window.__mm.advance(30); });
  await page.waitForTimeout(40);
  if (await page.locator('[data-modal=over]').count()) break;
  const choice = page.locator('button.choice:not(.blocked)').last();
  if (await choice.count()) { await choice.click(); await ui('carry').click(); sheets++; } else if (await page.locator('[data-modal=review]').count()) { await ui('next').click(); sheets++; } else if (await page.locator('.resolution').count()) { await page.locator('.resolution').first().click(); await ui('adopt').click(); sheets++; }
}
need(await page.locator('[data-modal=over]').count(), 'an idle company never ended');
console.log(`idle company ended (${await page.evaluate(() => window.__mm.G.S.over)}) after ${sheets} sheets`);
await ui('second').click(); await page.waitForSelector('[data-modal=ledger2]'); await back(); await page.waitForSelector('.cover');
await browser.close();
rmSync(dir, { recursive: true, force: true });
if (problems.length) { console.error(problems.map((p) => ` - ${p}`).join('\n')); process.exit(1); }
console.log('The packaged game runs from the shell origin with no errors.');
