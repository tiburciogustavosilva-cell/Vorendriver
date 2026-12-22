export const C = {
  s1: '#257de0', // azul: ganhos / Uber
  s2: '#f47230', // laranja: gastos
  s3: '#00b894',
  s4: '#f2a600',
  s5: '#ee7fac',
  other: '#a3a3a3',
  pos: '#257de0',
  neg: '#ec4647',
  grid: '#e7e7e7',
  axis: '#c2c2c2',
  ink2: '#666666',
};

const compactNum = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
export const fmtShort = (v) =>
  (v < 0 ? '-' : '') + 'R$ ' + (Math.abs(v) < 1000 ? Math.round(Math.abs(v)) : compactNum.format(Math.abs(v)));
export const monthShort = (d) =>
  d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '') + '/' + String(d.getFullYear()).slice(2);

export function niceScale(min, max, count = 4) {
  if (min === max) max = min + 100;
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let t = lo; t <= hi + step / 2; t += step) ticks.push(Math.round(t * 100) / 100);
  return { lo, hi, ticks };
}

// Barra com cantos arredondados só na ponta do dado
export function barPath(x, y0, y1, w, r) {
  const h = Math.abs(y1 - y0);
  r = Math.min(r, h, w / 2);
  if (y1 <= y0)
    return `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`;
  return `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`;
}
