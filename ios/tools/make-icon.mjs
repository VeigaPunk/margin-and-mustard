// Renders the iOS app icon from the Android launcher icon's vector layers, so both stores of the drawing stay one.
// Usage: PLAYWRIGHT=/path/to/node_modules/playwright node ios/tools/make-icon.mjs
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const here = dirname(fileURLToPath(import.meta.url));
const drawables = join(here, '../../app/src/main/res/drawable');
const layers = ['ic_launcher_background.xml', 'ic_launcher_foreground.xml'];

const attribute = (tag, name) => tag.match(new RegExp(`android:${name}="([^"]*)"`))?.[1];
const shapes = file => [...readFileSync(join(drawables, file), 'utf8').matchAll(/<path\b[^>]*>/g)].map(([tag]) => {
  const stroke = attribute(tag, 'strokeColor');
  return `<path d="${attribute(tag, 'pathData')}" fill="${attribute(tag, 'fillColor') ?? 'none'}"`
    + ` fill-rule="${attribute(tag, 'fillType') === 'evenOdd' ? 'evenodd' : 'nonzero'}"`
    + (stroke ? ` stroke="${stroke}" stroke-width="${attribute(tag, 'strokeWidth')}" stroke-linecap="${attribute(tag, 'strokeLineCap') ?? 'butt'}"` : '') + '/>';
}).join('');

// The middle 72 of the 108 grid is what an adaptive icon shows. iOS rounds the corners itself.
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
await page.setContent(`<style>body{margin:0}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="18 18 72 72">${layers.map(shapes).join('')}</svg>`);
await page.screenshot({ path: join(here, '../App/Resources/Assets.xcassets/AppIcon.appiconset/AppIcon.png') });
await browser.close();
