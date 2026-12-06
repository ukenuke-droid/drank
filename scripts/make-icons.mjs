// Generates the placeholder app icons (round Little Lukas silhouette) into public/icons/.
// No dependencies: a tiny supersampled rasterizer + PNG encoder using node:zlib.
// Run with: npm run icons. Final icons replace these in M8 (just swap the files).
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
mkdirSync(OUT, { recursive: true });

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const C = {
  skyTop: hex('#CFE8FF'),
  skyBottom: hex('#FDE1EE'),
  ink: hex('#3A2E3F'),
  shirt: hex('#3E7BFA'),
  white: hex('#FFFFFF'),
  skin: hex('#F6D2B5'),
  blush: hex('#F27DB5'),
};

// Shapes in unit space (0..1), back to front. Each returns true if (x, y) is inside.
const ellipse = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
const circle = (cx, cy, r) => ellipse(cx, cy, r, r);
const smile = (x, y) => {
  // Lower half of a ring under the eyes.
  const d = Math.hypot(x - 0.5, y - 0.385);
  return y > 0.4 && d >= 0.06 && d <= 0.078;
};
const figure = [
  [ellipse(0.395, 0.9, 0.085, 0.04), C.ink, 1],
  [ellipse(0.605, 0.9, 0.085, 0.04), C.ink, 1],
  [ellipse(0.5, 0.665, 0.295, 0.24), C.shirt, 1],
  [circle(0.5, 0.345, 0.235), C.white, 1],
  [circle(0.5, 0.345, 0.213), C.skin, 1],
  [circle(0.373, 0.405, 0.04), C.blush, 0.5],
  [circle(0.627, 0.405, 0.04), C.blush, 0.5],
  [circle(0.423, 0.325, 0.024), C.ink, 1],
  [circle(0.577, 0.325, 0.024), C.ink, 1],
  [smile, C.ink, 1],
];

function render(size, figScale) {
  const SS = 4; // 4x4 supersampling
  const px = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let pxi = 0; pxi < size; pxi++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const u = (pxi + (sx + 0.5) / SS) / size;
          const v = (py + (sy + 0.5) / SS) / size;
          // Background: vertical pastel gradient.
          let col = C.skyTop.map((t, i) => t + (C.skyBottom[i] - t) * v);
          // Figure coordinates (scaled about the centre).
          const fx = 0.5 + (u - 0.5) / figScale;
          const fy = 0.5 + (v - 0.5) / figScale;
          for (const [inside, c, a] of figure) {
            if (inside(fx, fy)) col = col.map((t, i) => t + (c[i] - t) * a);
          }
          r += col[0]; g += col[1]; b += col[2];
        }
      }
      const n = SS * SS;
      const o = (py * size + pxi) * 4;
      px[o] = Math.round(r / n);
      px[o + 1] = Math.round(g / n);
      px[o + 2] = Math.round(b / n);
      px[o + 3] = 255;
    }
  }
  return encodePng(size, size, px);
}

const CRC_TABLE = new Uint32Array(256).map((_, n) => {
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
function encodePng(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const icons = [
  ['icon-180.png', 180, 0.86],
  ['icon-192.png', 192, 0.86],
  ['icon-512.png', 512, 0.86],
  // Maskable: keep the figure inside the 80% safe zone.
  ['icon-maskable-512.png', 512, 0.68],
];
for (const [name, size, scale] of icons) {
  writeFileSync(join(OUT, name), render(size, scale));
  console.log('wrote', name);
}
