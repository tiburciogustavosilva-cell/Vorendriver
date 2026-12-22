import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { useWords } from '../hooks/useAuth.jsx';
import { C, categoryTotals, monthShort } from '../lib/charts.js';
import { daysInMonth, fmt, monthLabel, pad, parseISODate, sum, toISODate } from '../lib/format.js';
import { isUber } from '../lib/uberGoal.js';
import { ErrorState, Skeleton } from '../ui/States.jsx';
import { BarChart, DonutChart, Legend, TableView } from './Charts.jsx';

// Mede a largura do container (redesenha os gráficos ao girar/redimensionar a tela)
function useWidth(ref) {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let current = el.clientWidth;
    setWidth(current);
    let timer;
    const ro = new ResizeObserver(() => {
      clearTimeout(timer);
      const measure = () => {
        current = el.clientWidth;
        setWidth(current);
      };
      // Primeira medida (aba acabou de aparecer) é imediata; as demais esperam o redimensionamento parar
      if (!current) measure();
      else timer = setTimeout(measure, 150);
    });
    ro.observe(el);
    return () => {
      clearTimeout(timer);
      ro.disconnect();
    };
  }, [ref]);
  return width;
}

// Tooltip dos gráficos (elementos com data-tip)
function useChartTip() {
  const tipRef = useRef();
  const move = (e) => {
    const tip = tipRef.current;
    const x = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 8);
    tip.style.left = x + 'px';
    tip.style.top = e.clientY + 14 + 'px';
  };
  const handlers = {
    onMouseOver: (e) => {
      const tip = tipRef.current;
      const el = e.target.closest('[data-tip]');
      if (!el) return tip.classList.remove('show');
      tip.textContent = el.getAttribute('data-tip');
      tip.classList.add('show');
      move(e);
    },
    onMouseMove: (e) => tipRef.current.classList.contains('show') && move(e),
    onMouseLeave: () => tipRef.current.classList.remove('show'),
  };
  return { tipRef, handlers };
}

export default function Reports({ active, data, year, month, version }) {
  const boxRef = useRef();
  const width = useWidth(boxRef) - 40; // 20 px de respiro de cada lado do card
  const { tipRef, handlers } = useChartTip();
  const [history, setHistory] = useState(null); // últimos 6 meses
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  // Busca os últimos 6 meses até o mês selecionado (sempre que os dados do mês recarregam)
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const months = [];
    for (let i = 5; i >= 0; i--) months.push(new Date(year, month - i, 1));
    const start = toISODate(months[0]);
    const end = toISODate(new Date(year, month + 1, 1));
    setLoading(true);
    Promise.all([api.dailyExpenses.list({ start, end }), api.incomes.list({ start, end })])
      .then(([d, i]) => {
        if (cancelled) return;
        setHistory({ d, i, months });
        setError('');
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [active, year, month, version, attempt]);

  let content = <Skeleton rows={2} tall />;
  if (error) content = <ErrorState text={error} onRetry={() => setAttempt((n) => n + 1)} />;
  else if (history && active) content = <Charts history={history} data={data} year={year} month={month} width={width} />;

  return (
    <>
      <div ref={boxRef} className={`reports ${loading ? 'loading' : ''}`} {...handlers}>
        {content}
      </div>
      <div ref={tipRef} className="chart-tip"></div>
    </>
  );
}

function Charts({ history, data, year, month, width }) {
  const w = useWords();
  const { months } = history;
  const fixedExpTotal = sum(data.fixed.filter((f) => f.active));
  const fixedIncTotal = sum(data.fixedIncome.filter((f) => f.active));
  const monthly = months.map((m) => {
    const k = toISODate(m).slice(0, 7);
    const gastos = fixedExpTotal + sum(history.d.filter((e) => e.spent_on.startsWith(k)));
    const ganhos = fixedIncTotal + sum(history.i.filter((e) => e.received_on.startsWith(k)));
    return { label: monthShort(m), gastos, ganhos, saldo: ganhos - gastos };
  });
  const monthName = monthLabel(year, month);

  // Gastos por categoria (mês selecionado)
  const ranked = categoryTotals(data);
  const catTotal = ranked.reduce((a, [, v]) => a + v, 0);
  const palette = [C.s1, C.s2, C.s3, C.s4, C.s5];
  const donutItems = ranked.slice(0, 5).map(([name, value], i) => ({ name, value, color: palette[i] }));
  const restValue = ranked.slice(5).reduce((a, [, v]) => a + v, 0);
  if (restValue > 0) donutItems.push({ name: `Outras (${ranked.length - 5})`, value: restValue, color: C.other });

  // Por dia no mês selecionado
  const N = daysInMonth(year, month);
  const dayLabels = Array.from({ length: N }, (_, i) => String(i + 1));
  const showDay = (i) => i === 0 || (i + 1) % 5 === 0;
  const perDay = (list, dateField, filter = () => true) => {
    const arr = new Array(N).fill(0);
    list.filter(filter).forEach((e) => (arr[parseISODate(e[dateField]).getDate() - 1] += Number(e.amount)));
    return arr;
  };
  const mm = pad(month + 1);
  const dayName = (i) => `${pad(i + 1)}/${mm}`;
  const nonZeroRows = (arr) =>
    arr
      .map((v, i) => [dayName(i), v])
      .filter(([, v]) => v)
      .map(([d, v]) => [d, fmt(v)]);

  const dailyArr = perDay(data.daily, 'spent_on');
  const dailyTotal = dailyArr.reduce((a, b) => a + b, 0);

  const uberArr = perDay(data.income, 'received_on', isUber);
  const uberTotal = uberArr.reduce((a, b) => a + b, 0);
  const uberDays = uberArr.filter((v) => v > 0).length;
  const uberAvg = uberDays ? uberTotal / uberDays : 0;

  return (
    <>
      <section className="tile report">
        <h2 className="tile-title">Ganhos x gastos</h2>
        <p className="sub">Últimos 6 meses (os fixos ativos contam em todos)</p>
        <Legend items={[{ name: 'Ganhos', color: C.s1 }, { name: 'Gastos', color: C.s2 }]} />
        <BarChart
          width={width}
          labels={monthly.map((m) => m.label)}
          series={[
            { name: 'Ganhos', color: C.s1, values: monthly.map((m) => m.ganhos) },
            { name: 'Gastos', color: C.s2, values: monthly.map((m) => m.gastos) },
          ]}
          tips={monthly.map((m) => `${m.label}\nGanhos: ${fmt(m.ganhos)}\nGastos: ${fmt(m.gastos)}\nSaldo: ${fmt(m.saldo)}`)}
          aria="Ganhos e gastos por mês"
        />
        <TableView head={['Mês', 'Ganhos', 'Gastos', 'Saldo']} rows={monthly.map((m) => [m.label, fmt(m.ganhos), fmt(m.gastos), fmt(m.saldo)])} />
      </section>

      <section className="tile report">
        <h2 className="tile-title">Saldo por mês</h2>
        <p className="sub">Ganhos − gastos</p>
        <Legend items={[{ name: 'Sobrou', color: C.pos }, { name: 'Faltou', color: C.neg }]} />
        <BarChart
          width={width}
          labels={monthly.map((m) => m.label)}
          series={[{ name: 'Saldo', color: (v) => (v >= 0 ? C.pos : C.neg), values: monthly.map((m) => m.saldo) }]}
          tips={monthly.map((m) => `${m.label}\nSaldo: ${fmt(m.saldo)}`)}
          valueLabels
          aria="Saldo por mês"
        />
      </section>

      <section className="tile report">
        <h2 className="tile-title">Gastos por categoria</h2>
        <p className="sub">{monthName}, fixos ativos e dia a dia</p>
        {catTotal ? (
          <>
            <div className="donut-wrap">
              <DonutChart items={donutItems} total={catTotal} />
              <div className="donut-legend">
                {donutItems.map((it) => (
                  <div key={it.name}>
                    <i className="swatch" style={{ background: it.color }}></i>
                    <span className="name">{it.name}</span>
                    <span className="num">{fmt(it.value)}</span>
                    <span className="pct">{((it.value / catTotal) * 100).toFixed(0)}%</span>
                  </div>
                ))}
              </div>
            </div>
            <TableView
              head={['Categoria', 'Valor', '%']}
              rows={ranked.map(([c, v]) => [c, fmt(v), ((v / catTotal) * 100).toFixed(1).replace('.', ',') + '%'])}
            />
          </>
        ) : (
          <p className="muted">Sem gastos neste mês.</p>
        )}
      </section>

      <section className="tile report">
        <h2 className="tile-title">Gastos do dia a dia por dia</h2>
        <p className="sub">
          {monthName}, total de {fmt(dailyTotal)} (sem os fixos)
        </p>
        {dailyTotal ? (
          <>
            <BarChart
              width={width}
              labels={dayLabels}
              series={[{ name: 'Gastos', color: C.s2, values: dailyArr }]}
              tips={dailyArr.map((v, i) => `${dayName(i)}\nGastos: ${fmt(v)}`)}
              showLabel={showDay}
              height={200}
              aria="Gastos do dia a dia por dia do mês"
            />
            <TableView head={['Dia', 'Gastos']} rows={nonZeroRows(dailyArr)} />
          </>
        ) : (
          <p className="muted">Sem gastos do dia a dia neste mês.</p>
        )}
      </section>

      <section className="tile report">
        <h2 className="tile-title">Faturamento {w.inApp} por dia</h2>
        <p className="sub">
          {monthName}, {fmt(uberTotal)} em {uberDays} {uberDays === 1 ? 'dia' : 'dias'}
        </p>
        {uberTotal ? (
          <>
            <BarChart
              width={width}
              labels={dayLabels}
              series={[{ name: w.app, color: C.s1, values: uberArr }]}
              tips={uberArr.map((v, i) => `${dayName(i)}\n${w.app}: ${fmt(v)}`)}
              showLabel={showDay}
              height={200}
              refLine={{ value: uberAvg, label: `média ${fmt(uberAvg)}/dia rodado` }}
              aria={`Faturamento ${w.ofApp} por dia do mês`}
            />
            <TableView head={['Dia', 'Faturamento']} rows={nonZeroRows(uberArr)} />
          </>
        ) : (
          <p className="muted">Nenhum ganho {w.ofApp} lançado neste mês.</p>
        )}
      </section>
    </>
  );
}
