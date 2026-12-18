// Genera icon-192.png e icon-512.png sin dependencias (no hace falta Python ni librerías).
// Uso: node make-icons.js <carpeta-de-la-app>
//
// Copia este script a <app>/tools/ y edita BG y LAYERS para dibujar el logo de cada app.
// Las capas se pintan en orden (la última queda encima). Coordenadas de 0 a 1.
// Deja lo importante dentro de un círculo de radio 0.4 centrado (zona segura «maskable»).
//   { rect: [x0, y0, x1, y1, radio], color: [r, g, b] }     rectángulo redondeado
//   { circle: [cx, cy, r], color }                          círculo relleno
//   { ring: [cx, cy, r, grosor], color }                    anillo
// Ejemplo actual: logo de GYM Go (círculo naranja, mancuerna blanca y líneas de velocidad).
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

const BG = [13, 13, 13];
const ORANGE = [255, 122, 26], WHITE = [255, 255, 255];
const LAYERS = [
  { circle: [0.5, 0.5, 0.37], color: ORANGE },
  // mancuerna
  { rect: [0.40, 0.482, 0.72, 0.518, 0.012], color: WHITE },
  { rect: [0.425, 0.37, 0.475, 0.63, 0.02], color: WHITE },
  { rect: [0.645, 0.37, 0.695, 0.63, 0.02], color: WHITE },
  { rect: [0.375, 0.415, 0.42, 0.585, 0.018], color: WHITE },
  { rect: [0.70, 0.415, 0.745, 0.585, 0.018], color: WHITE },
  // líneas de velocidad («Go»)
  { rect: [0.235, 0.405, 0.335, 0.435, 0.015], color: WHITE },
  { rect: [0.185, 0.485, 0.345, 0.515, 0.015], color: WHITE },
  { rect: [0.235, 0.565, 0.335, 0.595, 0.015], color: WHITE },
];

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
function hit(u, v, L) {
  if (L.rect) {
    const [x0, y0, x1, y1, r] = L.rect;
    if (u < x0 || u > x1 || v < y0 || v > y1) return false;
    const cx = Math.min(Math.max(u, x0 + r), x1 - r), cy = Math.min(Math.max(v, y0 + r), y1 - r);
    return (u - cx) ** 2 + (v - cy) ** 2 <= r * r;
  }
  if (L.circle) { const [cx, cy, r] = L.circle; return Math.hypot(u - cx, v - cy) <= r; }
  if (L.ring) { const [cx, cy, r, w] = L.ring; const d = Math.hypot(u - cx, v - cy); return d <= r && d >= r - w; }
  return false;
}
function color(u, v) {
  let c = BG;
  for (const L of LAYERS) if (hit(u, v, L)) c = L.color;
  return c;
}

function png(size) {
  const row = size * 4 + 1, raw = Buffer.alloc(row * size), S = 4; // supermuestreo 4x4 = bordes suaves
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const acc = [0, 0, 0];
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const c = color((x + (sx + .5) / S) / size, (y + (sy + .5) / S) / size);
      acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2];
    }
    const o = y * row + 1 + x * 4;
    raw[o] = acc[0] / (S * S); raw[o + 1] = acc[1] / (S * S); raw[o + 2] = acc[2] / (S * S); raw[o + 3] = 255;
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const out = path.resolve(process.argv[2] || '.');
for (const size of [192, 512]) fs.writeFileSync(path.join(out, `icon-${size}.png`), png(size));
console.log('Iconos generados en ' + out);
