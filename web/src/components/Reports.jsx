import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { useWords } from '../hooks/useAuth.jsx';
import { C, categoryTotals, monthShort } from '../lib/charts.js';
import { fmt, pad, sum, toISODate } from '../lib/format.js';
import { buckets, bucketUnit, monthsBetween, periodLabel } from '../lib/period.js';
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

export default function Reports({ data, period, span, version }) {
  const boxRef = useRef();
  const width = useWidth(boxRef) - 40; // 20 px de respiro de cada lado do card
  const { tipRef, handlers } = useChartTip();
  const [history, setHistory] = useState(null); // últimos 6 meses
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const isMonth = period.kind === 'mes';
  const year = period.start.getFullYear();
  const month = period.start.getMonth();

  // Vendo um mês só: busca os 6 meses até ele, para comparar. Nos outros períodos os dados já estão aqui.
  useEffect(() => {
    if (!isMonth) return;
    let cancelled = false;
    const start = new Date(year, month - 5, 1);
    const range = { start: toISODate(start), end: toISODate(new Date(year, month + 1, 1)) };
    setLoading(true);
    Promise.all([api.dailyExpenses.list(range), api.incomes.list(range)])
      .then(([d, i]) => {
        if (cancelled) return;
        setHistory({ d, i, months: buckets(start, new Date(year, month + 1, 0), 'mes') });
        setError('');
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [isMonth, year, month, version, attempt]);

  let content = <Skeleton rows={2} tall />;
  if (isMonth && error) content = <ErrorState text={error} onRetry={() => setAttempt((n) => n + 1)} />;
  else if (!isMonth || history) {
    const shown = isMonth ? history : { d: data.daily, i: data.income, months: buckets(span.from, span.to, 'mes') };
    content = <Charts history={shown} data={data} period={period} span={span} width={width} />;
  }

  return (
    <>
      <div ref={boxRef} className={`reports ${isMonth && loading ? 'loading' : ''}`} {...handlers}>
        {content}
      </div>
      <div ref={tipRef} className="chart-tip"></div>
    </>
  );
}

const UNIT = {
  dia: { by: 'por dia', head: 'Dia' },
  semana: { by: 'por semana', head: 'Semana' },
  mes: { by: 'por mês', head: 'Mês' },
};
const dm = (d) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
const totalIn = (list, field, b) => sum(list.filter((e) => e[field] >= b.from && e[field] <= b.to));

function Charts({ history, data, period, span, width }) {
  const w = useWords();
  const isMonth = period.kind === 'mes';
  const fixedExpTotal = sum(data.fixed.filter((f) => f.active));
  const fixedIncTotal = sum(data.fixedIncome.filter((f) => f.active));
  const monthly = history.months.map((m) => {
    const share = isMonth ? 1 : monthsBetween(m.start, m.end);
    const gastos = fixedExpTotal * share + totalIn(history.d, 'spent_on', m);
    const ganhos = fixedIncTotal * share + totalIn(history.i, 'received_on', m);
    return { label: monthShort(m.start), gastos, ganhos, saldo: ganhos - gastos };
  });
  const name = periodLabel(period);
  const here = isMonth ? 'neste mês' : 'neste período';

  // Rótulos do eixo: mostra só os que cabem sem encostar um no outro
  const every = (n) => {
    const step = Math.max(1, Math.ceil(46 / ((Math.max(280, width) - 58) / n)));
    return (i) => i % step === 0;
  };

  // Gastos por categoria
  const ranked = categoryTotals(data, span.fixedMonths);
  const catTotal = ranked.reduce((a, [, v]) => a + v, 0);
  const palette = [C.s1, C.s2, C.s3, C.s4, C.s5];
  const donutItems = ranked.slice(0, 5).map(([name, value], i) => ({ name: w.label(name), value, color: palette[i] }));
  const restValue = ranked.slice(5).reduce((a, [, v]) => a + v, 0);
  if (restValue > 0) donutItems.push({ name: `Outras (${ranked.length - 5})`, value: restValue, color: C.other });

  // Ao longo do período: por dia, por semana ou por mês, conforme o tamanho
  const unit = isMonth ? 'dia' : bucketUnit({ start: span.from, end: span.to });
  const slots = buckets(span.from, span.to, unit);
  const slotName = (b) => (unit === 'dia' ? dm(b.start) : unit === 'mes' ? monthShort(b.start) : b.from === b.to ? dm(b.start) : `${dm(b.start)} a ${dm(b.end)}`);
  const slotLabels = slots.map((b) => (isMonth ? String(b.start.getDate()) : unit === 'mes' ? monthShort(b.start) : dm(b.start)));
  const showSlot = isMonth ? (i) => i === 0 || (i + 1) % 5 === 0 : every(slots.length);
  const nonZeroRows = (arr) =>
    arr
      .map((v, i) => [slotName(slots[i]), v])
      .filter(([, v]) => v)
      .map(([d, v]) => [d, fmt(v)]);

  const dailyArr = slots.map((b) => totalIn(data.daily, 'spent_on', b));
  const dailyTotal = sum(data.daily);

  const uberIncome = data.income.filter((e) => isUber(e) && Number(e.amount) > 0);
  const uberArr = slots.map((b) => totalIn(uberIncome, 'received_on', b));
  const uberTotal = sum(uberIncome);
  const uberDays = new Set(uberIncome.map((e) => e.received_on)).size;
  const uberAvg = uberDays ? uberTotal / uberDays : 0;

  return (
    <>
      {monthly.length > 1 && (
        <>
          <section className="tile report">
            <h2 className="tile-title">Ganhos x gastos</h2>
            <p className="sub">{isMonth ? 'Últimos 6 meses (os fixos ativos contam em todos)' : `${name}, com os fixos ativos`}</p>
            <Legend items={[{ name: 'Ganhos', color: C.s1 }, { name: 'Gastos', color: C.s2 }]} />
            <BarChart
              width={width}
              labels={monthly.map((m) => m.label)}
              series={[
                { name: 'Ganhos', color: C.s1, values: monthly.map((m) => m.ganhos) },
                { name: 'Gastos', color: C.s2, values: monthly.map((m) => m.gastos) },
              ]}
              tips={monthly.map((m) => `${m.label}\nGanhos: ${fmt(m.ganhos)}\nGastos: ${fmt(m.gastos)}\nSaldo: ${fmt(m.saldo)}`)}
              showLabel={every(monthly.length)}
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
              valueLabels={(Math.max(280, width) - 58) / monthly.length >= 40}
              showLabel={every(monthly.length)}
              aria="Saldo por mês"
            />
          </section>
        </>
      )}

      <section className="tile report">
        <h2 className="tile-title">Gastos por categoria</h2>
        <p className="sub">{name}, fixos ativos e dia a dia</p>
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
              rows={ranked.map(([c, v]) => [w.label(c), fmt(v), ((v / catTotal) * 100).toFixed(1).replace('.', ',') + '%'])}
            />
          </>
        ) : (
          <p className="muted">Sem gastos {here}.</p>
        )}
      </section>

      <section className="tile report">
        <h2 className="tile-title">Gastos do dia a dia {UNIT[unit].by}</h2>
        <p className="sub">
          {name}, total de {fmt(dailyTotal)} (sem os fixos)
        </p>
        {dailyTotal ? (
          <>
            <BarChart
              width={width}
              labels={slotLabels}
              series={[{ name: 'Gastos', color: C.s2, values: dailyArr }]}
              tips={dailyArr.map((v, i) => `${slotName(slots[i])}\nGastos: ${fmt(v)}`)}
              showLabel={showSlot}
              height={200}
              aria={`Gastos do dia a dia ${UNIT[unit].by}`}
            />
            <TableView head={[UNIT[unit].head, 'Gastos']} rows={nonZeroRows(dailyArr)} />
          </>
        ) : (
          <p className="muted">Sem gastos do dia a dia {here}.</p>
        )}
      </section>

      <section className="tile report">
        <h2 className="tile-title">Faturamento {w.inApp} {UNIT[unit].by}</h2>
        <p className="sub">
          {name}, {fmt(uberTotal)} em {uberDays} {uberDays === 1 ? 'dia' : 'dias'}{unit !== 'dia' && uberDays > 0 && `, média de ${fmt(uberAvg)} por dia rodado`}
        </p>
        {uberTotal ? (
          <>
            <BarChart
              width={width}
              labels={slotLabels}
              series={[{ name: w.app, color: C.s1, values: uberArr }]}
              tips={uberArr.map((v, i) => `${slotName(slots[i])}\n${w.app}: ${fmt(v)}`)}
              showLabel={showSlot}
              height={200}
              refLine={unit === 'dia' ? { value: uberAvg, label: `média ${fmt(uberAvg)}/dia rodado` } : null}
              aria={`Faturamento ${w.ofApp} ${UNIT[unit].by}`}
            />
            <TableView head={[UNIT[unit].head, 'Faturamento']} rows={nonZeroRows(uberArr)} />
          </>
        ) : (
          <p className="muted">Nenhum ganho {w.ofApp} lançado {here}.</p>
        )}
      </section>
    </>
  );
}
