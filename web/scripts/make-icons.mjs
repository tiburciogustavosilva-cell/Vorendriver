// Gera os ícones PNG do app (sem dependências): node scripts/make-icons.mjs
// Desenha o carrinho do app sobre fundo azul. Saída em public/icons/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const OUT = new URL('../public/icons/', import.meta.url);
mkdirSync(OUT, { recursive: true });

// ---------- PNG ----------
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bits
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- Formas (coordenadas de 0 a 1) ----------
const roundRect = (x0, y0, x1, y1, r) => (x, y) => {
  const cx = Math.max(x0 + r, Math.min(x, x1 - r));
  const cy = Math.max(y0 + r, Math.min(y, y1 - r));
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r && x >= x0 && x <= x1 && y >= y0 && y <= y1;
};
const circle = (cx, cy, r) => (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];

// Carrinho: corpo, cabine, janelas, olhos, sorriso e rodas (camadas na ordem)
function carLayers(white, dark, glass, scale = 1, dy = 0) {
  const t = (v) => 0.5 + (v - 0.5) * scale;
  const ty = (v) => 0.5 + (v - 0.5) * scale + dy;
  const smile = (x, y) => {
    const cx = t(0.64), cy = ty(0.535), r = 0.05 * scale, w = 0.014 * scale;
    const d = Math.hypot(x - cx, y - cy);
    return d >= r - w && d <= r + w && y > cy + 0.015 * scale;
  };
  return [
    [roundRect(t(0.3), ty(0.3), t(0.7), ty(0.52), 0.09 * scale), white],
    [roundRect(t(0.16), ty(0.44), t(0.84), ty(0.68), 0.09 * scale), white],
    [roundRect(t(0.35), ty(0.345), t(0.65), ty(0.46), 0.05 * scale), glass],
    [roundRect(t(0.493), ty(0.345), t(0.507), ty(0.46), 0.001), white],
    [circle(t(0.56), ty(0.405), 0.026 * scale), dark],
    [circle(t(0.615), ty(0.405), 0.026 * scale), dark],
    [smile, dark],
    [circle(t(0.32), ty(0.68), 0.085 * scale), dark],
    [circle(t(0.68), ty(0.68), 0.085 * scale), dark],
    [circle(t(0.32), ty(0.68), 0.035 * scale), hex('#c9d3e6')],
    [circle(t(0.68), ty(0.68), 0.035 * scale), hex('#c9d3e6')],
  ];
}

function render(size, { background, rounded, scale, monochrome }) {
  const SS = 4; // supersampling (bordas suaves)
  const buf = Buffer.alloc(size * size * 4);
  const top = hex('#3d82f7'), bottom = hex('#2252b8');
  const bg = rounded ? roundRect(0, 0, 1, 1, 0.22) : () => true;
  const layers = monochrome
    ? carLayers([255, 255, 255, 255], [0, 0, 0, 0], [0, 0, 0, 0], scale)
    : carLayers(hex('#ffffff'), hex('#1c2333'), hex('#cfe0ff'), scale, 0.02);
  for (let py = 0; py < size; py++)
    for (let px = 0; px < size; px++) {
      const acc = [0, 0, 0, 0];
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const x = (px + (sx + 0.5) / SS) / size, y = (py + (sy + 0.5) / SS) / size;
          let c = [0, 0, 0, 0];
          if (background && bg(x, y)) c = top.map((v, i) => Math.round(v + (bottom[i] - v) * y));
          for (const [shape, color] of layers) if (shape(x, y)) c = color;
          // premultiplica para a média ficar certa nas bordas
          acc[0] += c[0] * c[3]; acc[1] += c[1] * c[3]; acc[2] += c[2] * c[3]; acc[3] += c[3];
        }
      const o = (py * size + px) * 4;
      const a = acc[3] / (SS * SS);
      buf[o] = acc[3] ? Math.round(acc[0] / acc[3]) : 0;
      buf[o + 1] = acc[3] ? Math.round(acc[1] / acc[3]) : 0;
      buf[o + 2] = acc[3] ? Math.round(acc[2] / acc[3]) : 0;
      buf[o + 3] = Math.round(a);
    }
  return png(size, buf);
}

const files = {
  'icon-192.png': render(192, { background: true, rounded: true, scale: 0.9 }),
  'icon-512.png': render(512, { background: true, rounded: false, scale: 0.78 }), // também "maskable": área segura no centro
  'apple-touch-icon.png': render(180, { background: true, rounded: false, scale: 0.85 }), // iOS arredonda sozinho
  'badge-96.png': render(96, { background: false, monochrome: true, scale: 1.05 }), // ícone pequeno da barra (Android)
};
for (const [name, data] of Object.entries(files)) {
  writeFileSync(new URL(name, OUT), data);
  console.log(name, data.length, 'bytes');
}
