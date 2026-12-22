import { carColorHex } from '../../lib/carState.js';

// Carrinho original em SVG. state: happy | medium | tired | resting
function Eyes({ state }) {
  const eye = (cx) => {
    if (state === 'happy') return <path d={`M${cx - 6} 66 Q${cx} 57 ${cx + 6} 66`} className="car-line" />;
    if (state === 'resting') return <path d={`M${cx - 6} 62 Q${cx} 68 ${cx + 6} 62`} className="car-line" />;
    if (state === 'tired')
      return (
        <g>
          <path d={`M${cx - 6} 63 A6 6 0 0 0 ${cx + 6} 63 Z`} className="car-ink" />
          <path d={`M${cx - 7} 62 L${cx + 7} 63`} className="car-line" />
        </g>
      );
    return (
      <g className="car-eye">
        <circle cx={cx} cy="63" r="6.5" fill="#fff" />
        <circle cx={cx + 1.5} cy="63.5" r="3.6" className="car-ink" />
        <circle cx={cx + 2.6} cy="62" r="1.2" fill="#fff" />
      </g>
    );
  };
  return (
    <g>
      {eye(152)}
      {eye(169)}
    </g>
  );
}

function Mouth({ state }) {
  if (state === 'happy') return <path d="M188 92 Q198 106 210 92 Z" className="car-ink" />;
  if (state === 'tired') return <path d="M190 99 Q194 95 198 99 Q202 103 206 99" className="car-line" />;
  if (state === 'resting') return <path d="M194 97 Q199 101 204 97" className="car-line" />;
  return <path d="M190 95 Q198 103 207 95" className="car-line" />;
}

function Accessory({ id }) {
  switch (id) {
    case 'bone':
      return (
        <g>
          <path d="M116 45 C116 28 154 28 154 45 Z" fill="#e5484d" />
          <path d="M148 42 L172 45 C170 48 156 48 148 46 Z" fill="#c13b40" />
          <circle cx="135" cy="31" r="2.5" fill="#c13b40" />
        </g>
      );
    case 'oculos':
      return (
        <g>
          <rect x="143" y="56" width="17" height="12" rx="5" fill="#1c2333" />
          <rect x="161" y="56" width="17" height="12" rx="5" fill="#1c2333" />
          <path d="M158 60 L163 60" stroke="#1c2333" strokeWidth="2.5" />
          <path d="M147 59 L152 59" stroke="#fff" strokeWidth="1.5" opacity=".5" strokeLinecap="round" />
        </g>
      );
    case 'antena':
      return (
        <g>
          <path d="M100 54 L90 22" stroke="#1c2333" strokeWidth="2.5" strokeLinecap="round" />
          <path
            className="car-star"
            d="M90 9 L93.5 16.5 L101.5 17.3 L95.5 22.6 L97.3 30.5 L90 26.4 L82.7 30.5 L84.5 22.6 L78.5 17.3 L86.5 16.5 Z"
            fill="#ffc93c"
          />
        </g>
      );
    case 'coroa':
      return (
        <g>
          <path d="M118 44 L121 26 L129 36 L135 22 L141 36 L149 26 L152 44 Z" fill="#f5c542" stroke="#d9a520" strokeWidth="1.5" />
          <circle cx="135" cy="38" r="2.6" fill="#e5484d" />
        </g>
      );
    default:
      return null;
  }
}

export default function CarSvg({ state = 'medium', color = 'azul', accessory = 'nenhum', title }) {
  const fill = carColorHex(color);
  return (
    <svg className={`car car-${state}`} viewBox="0 0 240 150" role="img" aria-label={title} style={{ '--car': fill }}>
      <ellipse className="car-shadow" cx="122" cy="134" rx="86" ry="6" />
      {state === 'medium' && (
        <g className="car-road">
          <path d="M0 146 H240" />
        </g>
      )}
      <g className="car-bob">
        {/* corpo */}
        <path
          d="M24 104 C24 88 34 80 50 78 L74 75 C86 52 102 42 124 42 L146 42 C166 42 180 52 192 72 L206 76 C218 79 222 88 222 98 L222 106 C222 113 217 116 210 116 L36 116 C29 116 24 112 24 104 Z"
          fill="var(--car)"
        />
        <path d="M34 92 H214" stroke="#fff" strokeOpacity=".22" strokeWidth="5" strokeLinecap="round" />
        {/* janelas */}
        <path d="M84 75 C94 56 106 50 122 50 L131 50 L131 75 Z" className="car-glass" />
        <path d="M138 50 L146 50 C160 50 172 58 182 75 L138 75 Z" className="car-glass" />
        <path d="M134 80 L134 110" stroke="#000" strokeOpacity=".15" strokeWidth="2" />
        <rect x="116" y="84" width="11" height="3" rx="1.5" fill="#000" opacity=".18" />
        {/* faróis */}
        <ellipse cx="215" cy="86" rx="5" ry="4.5" fill="#ffe27a" />
        <rect x="24" y="86" width="6" height="9" rx="2" fill="#ff7a7a" />
        <Eyes state={state} />
        <Mouth state={state} />
        {state === 'tired' && <path className="car-drop" d="M190 44 C186 51 186 55 190 55 C194 55 194 51 190 44 Z" fill="#7cc4ff" />}
        <Accessory id={accessory} />
        {/* rodas */}
        {[70, 178].map((cx) => (
          <g key={cx} className="car-wheel" style={{ transformOrigin: `${cx}px 116px` }}>
            <circle cx={cx} cy="116" r="17" fill="#1c2333" />
            <circle cx={cx} cy="116" r="7.5" fill="#c9d3e6" />
            <path d={`M${cx} 108.5 V123.5 M${cx - 7.5} 116 H${cx + 7.5}`} stroke="#8d99b3" strokeWidth="2" />
          </g>
        ))}
      </g>
      {state === 'happy' && (
        <g className="car-sparkles">
          <path d="M40 40 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 z" />
          <path d="M210 30 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 z" />
          <path d="M175 18 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5 z" />
        </g>
      )}
      {state === 'resting' && (
        <g className="car-zz">
          <text x="186" y="40">z</text>
          <text x="198" y="26">z</text>
          <text x="211" y="14">z</text>
        </g>
      )}
    </svg>
  );
}
