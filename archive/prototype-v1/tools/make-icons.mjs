// Draws the app icons as PNGs (no dependencies). Run: node tools/make-icons.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BG = [0x2a, 0x14, 0x20], GOLD = [0xc8, 0x96, 0x3e];

function cubic(p0, p1, p2, p3, n = 120) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0], u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1]]);
  }
  return out;
}
const left = [...cubic([200, 130], [290, 190], [290, 240], [200, 300]), ...cubic([200, 300], [110, 360], [110, 400], [200, 400])];
const right = left.map(([x, y]) => [512 - x, y]);

function segDist(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
}
const lineDist = (px, py, pts) => { let m = Infinity; for (let i = 1; i < pts.length; i++) m = Math.min(m, segDist(px, py, pts[i - 1], pts[i])); return m; };

function draw(size, { maskable = false } = {}) {
  const px = Buffer.alloc(size * size * 4);
  const s = 512 / size;
  const k = maskable ? 0.78 : 1;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const X = x * s + s / 2, Y = y * s + s / 2;
    // Rounded-square background (full bleed when maskable).
    let a = 1;
    if (!maskable) {
      const r = 112, qx = Math.max(Math.abs(X - 256) - (256 - r), 0), qy = Math.max(Math.abs(Y - 256) - (256 - r), 0);
      a = Math.max(0, Math.min(1, (r - Math.hypot(qx, qy)) / s + 0.5));
    }
    // Design coordinates (shrunk to the safe zone for maskable icons).
    const dx = 256 + (X - 256) / k, dy = 256 + (Y - 256) / k;
    const ring = Math.abs(Math.hypot(dx - 256, dy - 256) - 170) - 6;
    const strand = Math.min(lineDist(dx, dy, left), lineDist(dx, dy, right)) - 13;
    const d = Math.min(ring, strand) * k;
    const g = Math.max(0, Math.min(1, 0.5 - d / s));
    const i = (y * size + x) * 4;
    for (let c = 0; c < 3; c++) px[i + c] = Math.round(BG[c] * (1 - g) + GOLD[c] * g);
    px[i + 3] = Math.round(a * 255);
  }
  return png(size, px);
}

function png(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) { raw[y * (size * 4 + 1)] = 0; rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4); }
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const out = new URL('../icons/', import.meta.url);
mkdirSync(out, { recursive: true });
writeFileSync(new URL('icon-192.png', out), draw(192));
writeFileSync(new URL('icon-512.png', out), draw(512));
writeFileSync(new URL('icon-512-maskable.png', out), draw(512, { maskable: true }));
console.log('icons written');
