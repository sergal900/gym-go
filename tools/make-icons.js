// Genera icon-192.png e icon-512.png (una mancuerna azul sobre fondo oscuro).
// Uso: node tools/make-icons.js
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

function crc32(buf) {
  let crc = 0xffffffff;
  for (const b of buf) {
    let c = (crc ^ b) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, color) {
  const row = size * 4 + 1, raw = Buffer.alloc(row * size), S = 4; // 4x4 supermuestreo para suavizar bordes
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let acc = [0, 0, 0];
      for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
        const c = color((x + (sx + .5) / S) / size, (y + (sy + .5) / S) / size);
        acc = acc.map((v, i) => v + c[i]);
      }
      const o = y * row + 1 + x * 4;
      raw[o] = acc[0] / (S * S); raw[o + 1] = acc[1] / (S * S); raw[o + 2] = acc[2] / (S * S); raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const BG = [15, 17, 21], FG = [79, 140, 255];
// Rectángulos redondeados en coordenadas 0..1: [x0, y0, x1, y1, radio]
const shapes = [
  [0.30, 0.475, 0.70, 0.525, 0.01],  // barra
  [0.31, 0.33, 0.38, 0.67, 0.02],    // disco interior izq.
  [0.62, 0.33, 0.69, 0.67, 0.02],    // disco interior der.
  [0.24, 0.39, 0.31, 0.61, 0.02],    // disco exterior izq.
  [0.69, 0.39, 0.76, 0.61, 0.02],    // disco exterior der.
];
function inRound(u, v, [x0, y0, x1, y1, r]) {
  if (u < x0 || u > x1 || v < y0 || v > y1) return false;
  const cx = Math.min(Math.max(u, x0 + r), x1 - r), cy = Math.min(Math.max(v, y0 + r), y1 - r);
  return (u - cx) ** 2 + (v - cy) ** 2 <= r * r;
}
const color = (u, v) => shapes.some(s => inRound(u, v, s)) ? FG : BG;

const out = path.join(__dirname, '..');
for (const size of [192, 512]) fs.writeFileSync(path.join(out, `icon-${size}.png`), png(size, color));
console.log('Iconos generados');
