import { barPath, C, fmtShort, niceScale } from '../lib/charts.js';
import { fmt } from '../lib/format.js';
import Icon from '../nav/Icon.jsx';

// Gráfico de barras em SVG. width = largura real do container (1 unidade = 1px)
export function BarChart({ width, labels, series, tips, height = 220, showLabel = () => true, valueLabels = false, refLine = null, aria = '' }) {
  const W = Math.max(280, Math.round(width) || 640);
  const narrow = W < 480;
  const H = height, L = narrow ? 50 : 58, R = 8, T = 16, B = 26;
  const pw = W - L - R, ph = H - T - B;
  const all = series.flatMap((s) => s.values).concat(refLine ? [refLine.value] : []);
  let vMin = Math.min(0, ...all), vMax = Math.max(0, ...all);
  if (valueLabels) {
    // folga para os rótulos de valor não encostarem nos eixos
    const span = vMax - vMin || 1;
    if (vMin < 0) vMin -= span * 0.15;
    if (vMax > 0) vMax += span * 0.08;
  }
  const { lo, hi, ticks } = niceScale(vMin, vMax);
  const y = (v) => T + ph - ((v - lo) / (hi - lo)) * ph;
  const n = labels.length;
  const band = pw / n;
  const pad = band * (n > 12 ? 0.25 : 0.35);
  const gw = band - pad;
  const bw = Math.min(28, Math.max(1, (gw - 2 * (series.length - 1)) / series.length)); // barras finas mesmo na tela larga
  const inset = (gw - bw * series.length - 2 * (series.length - 1)) / 2;

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={aria}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke={C.grid} strokeWidth="1" />
          <text className="tick" x={L - 8} y={y(t) + 4} textAnchor="end">
            {fmtShort(t)}
          </text>
        </g>
      ))}

      {labels.map((lab, i) => {
        const gx = L + i * band + pad / 2 + inset;
        return (
          <g key={i}>
            {series.map((ser, j) => {
              const v = ser.values[i];
              if (!v) return null;
              const x = gx + j * (bw + 2);
              const color = typeof ser.color === 'function' ? ser.color(v) : ser.color;
              return (
                <g key={j}>
                  <path d={barPath(x, y(0), y(v), bw, 4)} fill={color} />
                  {valueLabels && (
                    <text className="val" style={band < 64 ? { fontSize: 11 } : undefined} x={x + bw / 2} y={v >= 0 ? y(v) - 5 : y(v) + 13} textAnchor="middle">
                      {band < 64 ? fmtShort(v).replace('R$ ', '') : fmtShort(v)}
                    </text>
                  )}
                </g>
              );
            })}
            {showLabel(i) && (
              <text className="tick" x={L + i * band + band / 2} y={H - 8} textAnchor="middle">
                {lab}
              </text>
            )}
          </g>
        );
      })}

      <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} stroke={C.axis} strokeWidth="1" />
      {refLine && refLine.value > 0 && (
        <>
          <line x1={L} x2={W - R} y1={y(refLine.value)} y2={y(refLine.value)} stroke={C.ink} strokeWidth="1.5" strokeDasharray="5 4" opacity=".7" />
          <text
            className="tick"
            x={W - R}
            y={y(refLine.value) - 5}
            textAnchor="end"
            stroke="#ffffff"
            strokeWidth="3"
            paintOrder="stroke"
          >
            {refLine.label}
          </text>
        </>
      )}
      {/* Áreas de hover (maiores que a barra) */}
      {labels.map((_, i) => (
        <rect key={i} className="hit" x={L + i * band} y={T} width={band} height={ph} data-tip={tips[i]} />
      ))}
    </svg>
  );
}

export function DonutChart({ items, total }) {
  const cx = 100, cy = 100, r = 94, ri = 66;
  const p = (rad, a) => `${cx + rad * Math.cos(a)},${cy + rad * Math.sin(a)}`;
  let a0 = -Math.PI / 2;

  return (
    <svg viewBox="0 0 200 200" role="img" aria-label="Gastos por categoria">
      {items.length === 1 ? (
        <circle
          cx={cx}
          cy={cy}
          r={(r + ri) / 2}
          fill="none"
          stroke={items[0].color}
          strokeWidth={r - ri}
          data-tip={`${items[0].name}\n${fmt(items[0].value)} (100%)`}
        />
      ) : (
        items.map((it) => {
          const start = a0;
          const end = a0 + (it.value / total) * Math.PI * 2;
          a0 = end;
          const large = end - start > Math.PI ? 1 : 0;
          const pct = ((it.value / total) * 100).toFixed(1).replace('.', ',');
          return (
            <path
              key={it.name}
              d={`M${p(r, start)}A${r},${r} 0 ${large} 1 ${p(r, end)}L${p(ri, end)}A${ri},${ri} 0 ${large} 0 ${p(ri, start)}Z`}
              fill={it.color}
              stroke="#ffffff"
              strokeWidth="2"
              strokeLinejoin="round"
              data-tip={`${it.name}\n${fmt(it.value)} (${pct}%)`}
            />
          );
        })
      )}
      <text x={cx} y={cy - 2} textAnchor="middle" style={{ fontSize: 19, fontWeight: 650, fill: C.ink }}>
        {fmtShort(total)}
      </text>
      <text x={cx} y={cy + 16} textAnchor="middle" style={{ fontSize: 11, fill: C.ink2 }}>
        total
      </text>
    </svg>
  );
}

export const Legend = ({ items }) => (
  <div className="legend">
    {items.map((i) => (
      <span key={i.name}>
        <i className="swatch" style={{ background: i.color }}></i>
        {i.name}
      </span>
    ))}
  </div>
);

export const TableView = ({ head, rows }) => (
  <details className="table-view">
    <summary>
      Ver em tabela
      <Icon name="down" size={18} />
    </summary>
    <table>
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) => (
              <td key={j}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </details>
);
