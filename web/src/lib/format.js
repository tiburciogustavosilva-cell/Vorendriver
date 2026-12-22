const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const fmt = (v) => brl.format(Number(v) || 0);
export const pad = (n) => String(n).padStart(2, '0');
export const toISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseISODate = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const sum = (arr) => arr.reduce((acc, e) => acc + Number(e.amount), 0);

export function formatDay(iso) {
  const d = parseISODate(iso);
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (iso === toISODate(today)) return 'Hoje';
  if (iso === toISODate(yesterday)) return 'Ontem';
  return d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
}

// Helpers de mês (year, month 0-11)
export const isCurrentMonth = (year, month) => {
  const t = new Date();
  return t.getFullYear() === year && t.getMonth() === month;
};
export const monthRange = (year, month) => ({
  start: toISODate(new Date(year, month, 1)),
  end: toISODate(new Date(year, month + 1, 1)),
});
export const daysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
export const defaultDate = (year, month) =>
  isCurrentMonth(year, month) ? toISODate(new Date()) : toISODate(new Date(year, month, 1));
export const monthLabel = (year, month) => {
  const label = new Date(year, month, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return label.charAt(0).toUpperCase() + label.slice(1);
};

// Agrupa lançamentos por data, mantendo a ordem em que chegaram
export function groupByDate(items, field) {
  const groups = new Map();
  for (const e of items) {
    if (!groups.has(e[field])) groups.set(e[field], []);
    groups.get(e[field]).push(e);
  }
  return [...groups];
}
