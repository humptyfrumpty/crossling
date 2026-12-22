// Draws the background map and compass in src/assets. Run it only to change the art:
//   npm install --no-save world-atlas topojson-client d3-geo playwright && node tools/make-map.mjs
// Coastlines are Natural Earth data, which is in the public domain.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { feature } from 'topojson-client';
import { geoGraticule10, geoMercator, geoNaturalEarth1, geoPath } from 'd3-geo';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const atlas = require('world-atlas/countries-50m.json');
const land = feature(atlas, atlas.objects.land), countries = feature(atlas, atlas.objects.countries);
const OUT = new URL('../src/assets/', import.meta.url);
const LINE = '#8a5a2b', RED = '#c2452d';

const grain = (id, frequency, strength, [r, g, b]) => `<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${frequency}" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} 0 0 0 ${strength} ${-strength * .42}"/></filter>`;

// stops: the places the dotted route joins up. bend: how far each leg curves, up or down.
function map({ W, H, projection, stops, bend, folds }) {
  const path = geoPath(projection), at = stops.map((s) => projection(s));
  const route = at.slice(1).map((b, i) => {
    const a = at[i];
    return `M${a}Q${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2 + (b[0] - a[0]) * bend} ${b}`;
  }).join('');
  const coast = path(land);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="display:block">
  <defs>${grain('stain', '.012', 1.5, [.48, .28, .1])}${grain('fiber', '.7', .55, [.4, .25, .1])}
  <radialGradient id="edge" cx=".5" cy=".45" r=".78"><stop offset=".55" stop-color="#7a4a1c" stop-opacity="0"/><stop offset="1" stop-color="#7a4a1c" stop-opacity=".5"/></radialGradient></defs>
  <rect width="${W}" height="${H}" fill="#f1dfb4"/><path d="${path(geoGraticule10())}" fill="none" stroke="#b98d4f" stroke-opacity=".4"/>
  <g stroke="#a9783c" stroke-linejoin="round" fill="none"><path d="${coast}" stroke-opacity=".16" stroke-width="16"/><path d="${coast}" stroke-opacity=".22" stroke-width="8"/></g>
  <path d="${coast}" fill="#dcb877" stroke="${LINE}" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="${path(countries)}" fill="none" stroke="${LINE}" stroke-opacity=".32" stroke-width=".8" stroke-dasharray="3 3"/>
  <path d="${route}" fill="none" stroke="${RED}" stroke-width="3.2" stroke-dasharray="2 9" stroke-linecap="round"/>
  ${at.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6.5" fill="${RED}" stroke="#fff6df" stroke-width="2.5"/>`).join('')}
  <path d="${folds.map((x) => `M${W * x} 0V${H}`).join('')}" stroke="${LINE}" stroke-opacity=".28" stroke-width="2"/>
  <path d="${folds.map((x) => `M${W * x + 3} 0V${H}`).join('')}" stroke="#fff" stroke-opacity=".35" stroke-width="3"/>
  <rect width="${W}" height="${H}" filter="url(#stain)" opacity=".55"/><rect width="${W}" height="${H}" filter="url(#fiber)" opacity=".3"/><rect width="${W}" height="${H}" fill="url(#edge)"/></svg>`;
}

const n = (x) => +x.toFixed(1);
function compass() {
  const r = 98;
  const ticks = Array.from({ length: 32 }, (_, i) => {
    const x = Math.cos(i * Math.PI / 16), y = Math.sin(i * Math.PI / 16);
    return `M${n(x * r * .86)} ${n(y * r * .86)}L${n(x * r * .95)} ${n(y * r * .95)}`;
  }).join('');
  const point = (turn, len, light, dark) => `<g transform="rotate(${turn})"><path d="M0 0L-13-13L0 ${-n(r * len)}z" fill="${light}"/><path d="M0 0L13-13L0 ${-n(r * len)}z" fill="${dark}"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200"><g fill="none" stroke="${LINE}"><circle r="${r}" fill="#f8ebc8" stroke-width="3.5"/><circle r="${n(r * .86)}" stroke-width="1.7"/><path d="${ticks}" stroke-width="2"/></g>`
    + [45, 135, 225, 315].map((a) => point(a, .54, '#c99a55', '#e6c78c')).join('')
    + [0, 90, 180, 270].map((a) => point(a, .88, '#b5442c', '#7d2b1b')).join('') + '</svg>\n';
}

const MAPS = {
  // Phones and tablets held upright: Europe and the Mediterranean, with the route in the gap above the letters.
  'map-tall': { W: 430, H: 932, scale: 3, folds: [.5], bend: .2, stops: [[-9.1, 38.7], [10, 36.8], [23.7, 37.9], [31, 30.5]],
    projection: geoMercator().scale(396).center([8, 45]).translate([215, 522]) },
  // Computers and phones held sideways: the whole world, with the route below the boxes.
  'map-wide': { W: 1280, H: 800, scale: 2, folds: [.333, .667], bend: .16, stops: [[-43.2, -22.9], [18.4, -33.9], [57.5, -20.2], [115.9, -32], [174.8, -36.8]],
    projection: geoNaturalEarth1().scale(251).rotate([-12, 0]).translate([640, 480]) }
};

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(new URL('compass.svg', OUT), compass());
const browser = await chromium.launch();
for (const [name, m] of Object.entries(MAPS)) {
  const page = await browser.newPage({ viewport: { width: m.W, height: m.H }, deviceScaleFactor: m.scale });
  await page.setContent(`<body style="margin:0">${map(m)}</body>`);
  const png = (await page.screenshot()).toString('base64');
  const webp = await page.evaluate(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
    c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/webp', .72).split(',')[1];
  }, 'data:image/png;base64,' + png);
  fs.writeFileSync(new URL(name + '.webp', OUT), Buffer.from(webp, 'base64'));
}
await browser.close();
