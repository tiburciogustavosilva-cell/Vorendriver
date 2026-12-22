import { catIcon } from '../lib/categories.js';
import { fmt } from '../lib/format.js';

// Soma por categoria: fixos ativos + gastos do dia a dia do mês
export function categoryTotals(data) {
  const totals = new Map();
  const add = (cat, v) => totals.set(cat, (totals.get(cat) || 0) + Number(v));
  data.fixed.filter((f) => f.active).forEach((f) => add(f.category, f.amount));
  data.daily.forEach((e) => add(e.category, e.amount));
  return [...totals].sort((a, b) => b[1] - a[1]);
}

export default function CategoryPanel({ data }) {
  const ranked = categoryTotals(data);
  const grand = ranked.reduce((a, [, v]) => a + v, 0);

  return (
    <aside className="panel">
      <h2>Por categoria</h2>
      <p className="muted small">Fixos ativos + gastos do dia a dia no mês</p>
      <div>
        {!grand ? (
          <div className="empty">Sem gastos para mostrar.</div>
        ) : (
          ranked.map(([cat, value]) => {
            const pct = (value / grand) * 100;
            return (
              <div className="cat-row" key={cat}>
                <div className="cat-head">
                  <span>
                    {catIcon(cat)} {cat}
                  </span>
                  <span>{fmt(value)}</span>
                </div>
                <div className="cat-bar">
                  <div style={{ width: `${pct.toFixed(1)}%` }} />
                </div>
                <div className="cat-pct">{pct.toFixed(1).replace('.', ',')}%</div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
