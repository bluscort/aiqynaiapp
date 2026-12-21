#!/usr/bin/env node
// Run with "node scripts/make-icons.mjs". Reuse the in-app drawing for every size.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { Resvg } from '@resvg/resvg-js';
import art from '../src/components/izyumchik/artwork.js';

const size = 1024;
const rotate = (drawing, angle, x, y) => `<g transform="rotate(${angle} ${x} ${y})">${drawing}</g>`;
const portrait = rotate(
  rotate(art.floppyEar, 4, 148, 112) + rotate(art.tallEar, 9, 216, 106)
  + art.head + art.expressions.happy + art.nose + art.eyes,
  -6, 200, 180,
);
const shoulders = rotate(art.paw, -22, 155, 246) + rotate(art.wave, 79, 240, 245) + art.body;
const greeting = art.legs + art.paw + art.wave + art.body + portrait;

function sky(dark) {
  const [top, bottom] = dark ? ['#404041', '#171717'] : ['#FFFCF5', '#E7D8C1'];
  return `<defs><linearGradient id="sky" x1="0" x2="0.25" y1="0" y2="1">
    <stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/>
  </linearGradient></defs><rect x="38" y="-7" width="276" height="276" fill="url(#sky)"/>`;
}

// Loose, pen-drawn glints in the space above the floppy ear.
function glints(dark) {
  return `<path fill="#FFD77D" stroke="${dark ? '#FFE6A5' : '#473225'}" stroke-width="2.6" stroke-linejoin="round"
    d="M128 22 Q129 42 144 44 Q130 45 128 64 Q126 46 111 45 Q126 42 128 22Z"/>
    <path fill="none" stroke="${dark ? '#F5F5F4' : '#695F53'}" stroke-width="3.2" stroke-linecap="round"
    d="M87 58 L88 71 M81 65 L94 64 M164 56 L164 65 M159 61 L169 60"/>`;
}

function render(viewBox, layers) {
  return new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${viewBox}">
    ${layers}
  </svg>`, { font: { loadSystemFonts: false } }).render();
}

function save(name, bytes) {
  writeFileSync(new URL(`../assets/${name}.png`, import.meta.url), bytes);
  console.log(`assets/${name}.png (${size}×${size})`);
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** RGBA → PNG. `opaque` drops the alpha channel (App Store icons must not be transparent). */
function png(rgba, size, opaque) {
  const channels = opaque ? 3 : 4;
  const raw = Buffer.alloc((size * channels + 1) * size);
  for (let y = 0; y < size; y++) {
    const row = y * (size * channels + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x++) {
      const s = (y * size + x) * 4;
      const d = row + 1 + x * channels;
      raw[d] = rgba[s];
      raw[d + 1] = rgba[s + 1];
      raw[d + 2] = rgba[s + 2];
      if (!opaque) raw[d + 3] = rgba[s + 3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = opaque ? 2 : 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const dark of [false, true]) {
  const icon = render('38 -7 276 276', sky(dark) + glints(dark) + shoulders + portrait);
  save(dark ? 'icon-dark' : 'icon', png(icon.pixels, size, true));
}

save('splash-icon', render('-8 -10 420 420', greeting).asPng());

// The central 66 / 108 of an Android adaptive icon must contain the ears and face.
const adaptive = render('-49 -97 450 450', glints(false) + shoulders + portrait);
save('adaptive-icon', adaptive.asPng());

// Themed launchers use only alpha. Knock out the ink to retain the facial features.
const mask = adaptive.pixels;
for (let i = 0; i < mask.length; i += 4) {
  const lightness = mask[i] * 0.3 + mask[i + 1] * 0.6 + mask[i + 2] * 0.1;
  mask[i + 3] = Math.max(0, Math.min(255, (lightness - mask[i + 3] * 0.21) * 1.35));
  mask[i] = mask[i + 1] = mask[i + 2] = 255;
}
save('adaptive-monochrome', png(mask, size, false));
