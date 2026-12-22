export const C = {
  // Ordem conferida para daltonismo: não trocar as cores de lugar
  s1: '#2f6fe0', // azul: ganhos / Uber
  s2: '#e8743b', // laranja: gastos
  s3: '#12a594',
  s4: '#d99a00',
  s5: '#8e5bd6',
  other: '#9aa5b8',
  pos: '#2f6fe0',
  neg: '#d23b3b',
  grid: '#e3e9f2',
  axis: '#b4c0d3',
  ink: '#0b1226',
  ink2: '#56627a',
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

// Soma por categoria: fixos ativos (uma vez por mês do período) + gastos do dia a dia
export function categoryTotals(data, months = 1) {
  const totals = new Map();
  const add = (cat, v) => totals.set(cat, (totals.get(cat) || 0) + Number(v));
  data.fixed.filter((f) => f.active).forEach((f) => add(f.category, f.amount * months));
  data.daily.forEach((e) => add(e.category, e.amount));
  return [...totals].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
}
