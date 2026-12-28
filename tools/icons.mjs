// Regenerates the legacy launcher PNGs (API 24 and 25) from the adaptive icon vectors.
import { createRequire } from 'node:module';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const found = [process.env.PLAYWRIGHT, '/opt/node-tools/node_modules/playwright'].find((p) => p && existsSync(p)) || 'playwright';
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
const { chromium } = require(found);
const RES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../app/src/main/res');
const paths = (f) => [...readFileSync(path.join(RES, 'drawable', f), 'utf8').matchAll(/fillColor="(#\w+)" android:pathData="([^"]+)"/g)].map((m) => `<path fill="${m[1]}" d="${m[2]}"/>`).join('');
const art = paths('ic_launcher_background.xml') + paths('ic_launcher_foreground.xml');
const svg = (px, round) => `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 48 48"><clipPath id="c">${round ? '<circle cx="24" cy="24" r="22"/>' : '<rect x="3" y="3" width="42" height="42" rx="7"/>'}</clipPath><g clip-path="url(#c)"><g transform="translate(-9.6 -9.6) scale(.6222)">${art}</g></g></svg>`;
const b = await chromium.launch();
const page = await b.newPage();
for (const [d, px] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) for (const round of [false, true]) {
  await page.setViewportSize({ width: px, height: px });
  await page.setContent(`<style>body{margin:0;background:transparent}svg{display:block}</style>${svg(px, round)}`);
  mkdirSync(path.join(RES, `mipmap-${d}`), { recursive: true });
  writeFileSync(path.join(RES, `mipmap-${d}`, `ic_launcher${round ? '_round' : ''}.png`), await page.screenshot({ omitBackground: true }));
}
await b.close();
