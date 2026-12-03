#!/usr/bin/env node
/**
 * Renders the app icon / splash / Android adaptive icon from the Aiqyn orb mascot
 * (same palette as src/components/Orb.tsx, "happy" look). No image libraries needed:
 * shapes are rasterised with 4×4 supersampling and written as PNG with node:zlib.
 *
 *   node scripts/make-icons.mjs
 *
 * Replace the generated files with designer artwork any time — app.json only points at
 * assets/icon.png, assets/splash-icon.png and assets/adaptive-icon.png.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'assets');
mkdirSync(out, { recursive: true });

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const BG = hex('#FAF9F6');
const CORE = ['#93C5FD', '#2563EB', '#1E3A8A'].map(hex);
const OUTLINE = hex('#1E3A8A');
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (c1, c2, t) => c1.map((v, i) => lerp(v, c2[i], t));

/** Radial gradient like the SVG: centre (38%, 32%), radius 78%, stops 0 / 0.55 / 1. */
function coreColor(nx, ny) {
  const d = Math.min(1, Math.hypot(nx - 0.38, ny - 0.32) / 0.78);
  return d < 0.55 ? mix(CORE[0], CORE[1], d / 0.55) : mix(CORE[1], CORE[2], (d - 0.55) / 0.45);
}

/**
 * Colour of one sample. `scale` = orb diameter as a fraction of the canvas.
 * Returns [r, g, b, a] with a in 0..1 (a = 0 outside the orb when transparent).
 */
function sample(x, y, size, scale, opaque) {
  const r = (size * scale) / 2;
  const c = size / 2;
  const dx = x - c;
  const dy = y - c;
  const dist = Math.hypot(dx, dy);
  const outline = Math.max(2, r * 0.035);
  if (dist > r) return opaque ? [...BG, 1] : [0, 0, 0, 0];
  // Position inside the orb's bounding box, 0..1 (matches the SVG gradient space).
  const nx = (dx + r) / (2 * r);
  const ny = (dy + r) / (2 * r);
  let col = dist > r - outline ? OUTLINE : coreColor(nx, ny);
  // Soft highlight ellipse at (37%, 28%), radii 17% × 9% of the orb, 40% white.
  const ex = (nx - 0.37) / 0.17;
  const ey = (ny - 0.28) / 0.09;
  if (ex * ex + ey * ey <= 1) col = mix(col, [255, 255, 255], 0.4);
  return [...col, 1];
}

function render(size, scale, opaque) {
  const SS = 4;
  const px = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const [sr, sg, sb, sa] = sample(x + (sx + 0.5) / SS, y + (sy + 0.5) / SS, size, scale, opaque);
          r += sr * sa;
          g += sg * sa;
          b += sb * sa;
          a += sa;
        }
      }
      const i = (y * size + x) * 4;
      const n = SS * SS;
      px[i] = a ? Math.round(r / a) : 0;
      px[i + 1] = a ? Math.round(g / a) : 0;
      px[i + 2] = a ? Math.round(b / a) : 0;
      px[i + 3] = Math.round((a / n) * 255);
    }
  }
  return px;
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

const files = [
  // iOS / App Store icon: opaque, orb fills ~64% of the tile.
  { name: 'icon.png', size: 1024, scale: 0.64, opaque: true },
  // Splash image: transparent, shown centred on the app background.
  { name: 'splash-icon.png', size: 1024, scale: 0.9, opaque: false },
  // Android adaptive foreground: keep the orb inside the 66% safe zone.
  { name: 'adaptive-icon.png', size: 1024, scale: 0.5, opaque: false },
];

for (const f of files) {
  writeFileSync(resolve(out, f.name), png(render(f.size, f.scale, f.opaque), f.size, f.opaque));
  console.log(`assets/${f.name} (${f.size}×${f.size})`);
}
