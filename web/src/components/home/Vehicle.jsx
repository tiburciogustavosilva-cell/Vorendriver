// Carrinho e moto em 3D. Cada peça é uma imagem transparente do mesmo tamanho, empilhada:
// sombra, carroceria (por cor), rodas, rosto de LED (por estado) e acessório.
// Os modelos e o passo a passo para gerar as imagens estão em design/veiculos-3d.
const files = import.meta.glob('../../assets/veiculos/*.webp', { eager: true, query: '?url', import: 'default' });
const img = (name) => files[`../../assets/veiculos/${name}.webp`];

const MOOD = { happy: 'dia', medium: 'dia', tired: 'tarde', resting: 'folga' };

// Medidas em unidades da cena (390 x 216), as mesmas da câmera do 3D. wheels: [x, y, largura, altura] dentro do quadro
const FRAME = { w: 310, h: 248 };
const CAR = {
  at: [42, -5], thumb: [-27, 8], drop: [101, 83], zz: [276, 62], sparks: [[92, 46, 1.2], [304, 52, 1], [330, 96, 0.7]],
  wheels: { frente: [148.86, 152.42, 32.61, 44.24], tras: [222.49, 133.04, 24.54, 36.17] },
};
const MOTO = {
  at: [44, -14], thumb: [-39, -1], drop: [121, 76], zz: [276, 60], sparks: [[104, 40, 1.1], [290, 58, 1], [84, 108, 0.7]],
  wheels: { frente: [101.07, 170.82, 28.42, 35.84], tras: [165.33, 152.74, 22.93, 31] },
};

// Ponto de fuga da rua e uma faixa da pista, desenhada a partir dele
const DASH = '-305,161 -294,162.5 -244,135 -253.5,134';
const DASHES = [0.16, 0.26, 0.41, 0.66, 1.06];

const units = ([x, y]) => ({ left: `calc(var(--u) * ${x})`, top: `calc(var(--u) * ${y})` });

function Scene({ state }) {
  return (
    <>
      <img className="v-street" src={img(`cena-${MOOD[state]}`)} alt="" />
      <svg className="v-over" viewBox="0 0 390 216">
        <g className="v-dashes">
          {DASHES.map((k, i) => (
            <polygon key={k} points={DASH} style={{ '--k': k, animationDelay: `${i * -0.5}s` }} />
          ))}
        </g>
      </svg>
    </>
  );
}

/** Só a rua, sem veículo: fundo da tela de entrada. */
export function SceneBackdrop() {
  return (
    <div className="vehicle with-scene cover v-happy" aria-hidden="true">
      <div className="v-stage">
        <Scene state="happy" />
      </div>
    </div>
  );
}

const Spark = ({ at: [x, y, s] }) => (
  <path d="M0 -9 C1 -2 2 -1 9 0 C2 1 1 2 0 9 C-1 2 -2 1 -9 0 C-2 -1 -1 -2 0 -9 Z" transform={`translate(${x} ${y}) scale(${s})`} />
);

/** state: happy | medium | tired | resting. scene=false mostra só o veículo (miniaturas em Personalizar). */
export default function Vehicle({ state = 'medium', color = 'azul', accessory = 'nenhum', title, moto = false, scene = true, className = '' }) {
  const kind = moto ? 'moto' : 'carro';
  const v = moto ? MOTO : CAR;
  const layer = (name) => <img src={img(`${kind}-${name}`)} alt="" />;
  const extra = accessory !== 'nenhum' && layer(`acc-${accessory}`);
  return (
    <div className={`vehicle v-${state} ${scene ? 'with-scene' : 'alone'} ${className}`} {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })}>
      <div className="v-stage">
        {scene && <Scene state={state} />}
        <div className="v-frame" style={{ ...units(scene ? v.at : v.thumb), width: `calc(var(--u) * ${FRAME.w})`, height: `calc(var(--u) * ${FRAME.h})` }}>
          {layer('sombra')}
          <div className="v-bob">
            {layer(`cor-${color}`)}
            {Object.entries(v.wheels).map(([pos, [x, y, w, h]]) => (
              <div key={pos} className="v-wheel" style={{ ...units([x, y]), width: `calc(var(--u) * ${w})`, height: `calc(var(--u) * ${h})` }}>
                {/* tira com 11 quadros: o primeiro é a roda parada, os outros são o giro */}
                <img src={img(`${kind}-roda-${pos}`)} alt="" />
              </div>
            ))}
            {/* a luz do LED passa pela lente dos óculos; boné, coroa e antena ficam por cima de tudo */}
            {accessory === 'oculos' && extra}
            <img className={`v-led v-led-${kind}`} src={img(`${kind}-led-${state}`)} alt="" />
            {accessory !== 'oculos' && extra}
          </div>
        </div>
        {scene && state !== 'medium' && (
          <svg className="v-over" viewBox="0 0 390 216">
            {state === 'tired' && (
              <g transform={`translate(${v.drop[0]} ${v.drop[1]})`}>
                <g className="v-drop">
                  <path d="M0 -9 C-7 1 -6 8 0 8 C6 8 7 1 0 -9 Z" fill="#4f9df0" />
                  <path d="M-2.6 2 C-2.8 4.4 -1.4 5.6 0 5.7" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
                </g>
              </g>
            )}
            {state === 'happy' && (
              <g className="v-sparkles">
                {v.sparks.map((s, i) => (
                  <g key={i} style={{ animationDelay: `${i * 0.5}s` }}>
                    <Spark at={s} />
                  </g>
                ))}
              </g>
            )}
            {state === 'resting' && (
              <g className="v-zz" transform={`translate(${v.zz[0]} ${v.zz[1]})`}>
                <path d="M0 0 h9 l-9 11 h9" />
                <path d="M15 -17 h11 l-11 13 h11" />
                <path d="M33 -37 h13 l-13 16 h13" />
              </g>
            )}
          </svg>
        )}
      </div>
    </div>
  );
}
