import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useAuth, useWords } from '../hooks/useAuth.jsx';
import { useNav } from '../nav/router.jsx';
import Icon, { IconTile } from '../nav/Icon.jsx';

const GAP = 12; // entre o recorte e o cartão
const PAD = 8; // folga em volta do que está em destaque
const EDGE = 16; // distância mínima da borda da tela

/** at: tela que aparece atrás. target: o que fica em destaque nela (sem target, o cartão vai para o centro). */
const stepsFor = (w) => {
  const moto = w.vehicle === 'moto';
  return [
    {
      title: 'Como o Voren Driver funciona',
      text: 'Você lança o dia. O app calcula sua meta e mostra quanto sobrou de verdade. Veja em um minuto.',
    },
    {
      at: { tela: 'inicio' },
      target: '[data-tour="veiculo"]',
      title: `${moto ? 'Sua moto' : 'Seu carrinho'} mostra como está o dia`,
      text: 'Fica feliz com a meta batida, com cara de cansaço nos dias fracos e descansa nas folgas. Lançar vários dias seguidos libera cores e acessórios.',
    },
    {
      at: { tela: 'inicio' },
      target: '[data-tour="meta"]',
      title: 'Quanto fazer no dia',
      text: `A meta mínima paga as contas e ${w.theFuel}. A meta cheia também separa dinheiro para manutenção e reservas. Se hoje render menos, a de amanhã sobe.`,
    },
    {
      at: { tela: 'inicio' },
      target: '[data-tour="lancar"]',
      side: 'right',
      title: 'Lance o dia em segundos',
      list: [
        ['Meu dia', 'Digite ou fale quanto você fez. Dá para somar mais ao longo do dia'],
        ['Gasto', 'Almoço, mercado, oficina. Os que se repetem saem com um toque'],
        ['Ganho', 'Dinheiro que entrou por fora'],
        ['Não rodei', 'Dia parado não quebra a sequência'],
      ],
    },
    {
      at: { tela: 'contas', parte: 'fixos' },
      target: '.screen-tabs',
      title: 'Cadastre suas contas do mês',
      list: [
        ['Fixos', 'Aluguel, internet, parcela. A meta depende deles'],
        ['A vencer', 'As contas dos próximos 30 dias e se o dinheiro vai dar'],
        ['Reservas', 'Emergência, IPVA, férias'],
      ],
    },
    {
      at: { tela: 'resultados', parte: 'resumo' },
      target: '.screen-tabs',
      title: 'Veja o que sobrou de verdade',
      list: [
        ['Resumo', `Lucro depois de ${w.fuel.toLowerCase()}, manutenção e custos ${w.ofVehicle}`],
        ['Lançamentos', 'Tudo o que você registrou, para corrigir ou excluir'],
        ['Gráficos', 'Ganhos e gastos ao longo do tempo'],
      ],
    },
    {
      at: { tela: 'mais' },
      target: '[data-tour="ajustes"]',
      title: 'Deixe o app do seu jeito',
      text: `Em Mais ficam suas folgas, os dados ${w.ofVehicle}, o preço das ${w.trips} por fora e as notificações. Dia de folga não tem meta.`,
    },
    {
      at: { tela: 'mais', item: 'carro' },
      target: '[data-tour="combustivel"]',
      title: 'Mudou de combustível?',
      text: `Troque aqui entre gasolina, etanol e elétrico. Fica em Mais, ${w.myVehicle} e manutenção.`,
    },
    {
      at: { tela: 'inicio' },
      title: 'Por onde começar',
      text: 'Com as contas e as folgas no lugar, a meta já fica certa. Para rever o tutorial, abra Mais.',
      actions: [
        { icon: 'bills', label: 'Cadastrar minhas contas', to: { tela: 'contas', parte: 'fixos' } },
        { icon: 'calendar', label: 'Marcar minhas folgas', to: { tela: 'mais', item: 'folgas' } },
        { icon: 'plus', label: 'Lançar meu dia', sheet: { type: 'dia' } },
      ],
    },
  ];
};

// O menu existe duas vezes na página (barra do celular e lateral): vale o que está visível
const findTarget = (selector) => selector && [...document.querySelectorAll(selector)].find((el) => el.getClientRects().length);

// Área do conteúdo do elemento: sem as margens internas, e com o botão Lançar do celular, que sai para fora da barra
function areaOf(el) {
  const rects = (el.matches('button') ? [el, ...el.children] : [...el.children]).map((n) => n.getBoundingClientRect()).filter((r) => r.width);
  const left = Math.max(4, Math.min(...rects.map((r) => r.left)) - PAD);
  const top = Math.max(4, Math.min(...rects.map((r) => r.top)) - PAD);
  const right = Math.min(document.documentElement.clientWidth - 4, Math.max(...rects.map((r) => r.right)) + PAD);
  const bottom = Math.min(window.innerHeight - 4, Math.max(...rects.map((r) => r.bottom)) + PAD);
  return { left, top, width: right - left, height: bottom - top };
}

/** Onde o cartão cabe sem cobrir o destaque: embaixo, em cima ou ao lado. Se não couber (celular deitado), fica no canto. */
function placeCard(hole, card, side) {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const clamp = (v, max) => Math.max(EDGE, Math.min(v, max - EDGE));
  const right = hole.left + hole.width + GAP;
  const below = hole.top + hole.height + GAP;
  const above = hole.top - GAP - card.offsetHeight;
  const beside = right + card.offsetWidth + EDGE <= vw && { left: right, top: clamp(hole.top, vh - card.offsetHeight) };
  if (side === 'right' && beside) return beside;
  const left = clamp(hole.left, vw - card.offsetWidth);
  if (below + card.offsetHeight + EDGE <= vh) return { left, top: below };
  if (above >= EDGE) return { left, top: above };
  return beside || { left: vw - card.offsetWidth - EDGE, top: vh - card.offsetHeight - EDGE };
}

/** Tutorial: passa pelas telas de verdade, com um destaque em cada parte. Abre no primeiro acesso e pelo menu. */
export default function Tutorial() {
  const { user } = useAuth();
  const words = useWords();
  const { nav, go, goBehind, openSheet, closeSheet } = useNav();
  const steps = useMemo(() => stepsFor(words), [words]);
  const [index, setIndex] = useState(0);
  const [spot, setSpot] = useState(null); // { hole, card }: posições na tela
  const dialogRef = useRef();
  const cardRef = useRef();
  const titleRef = useRef();
  const scrolled = useRef(-1);
  const step = steps[index];
  const last = index === steps.length - 1;

  const show = (i) => {
    if (i < 0 || i >= steps.length) return;
    if (steps[i].at) goBehind(steps[i].at);
    setIndex(i);
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    dialog.showModal(); // o navegador prende o foco e cuida do Esc
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
    };
  }, []);

  // Leitor de tela e teclado: cada passo começa pelo título
  useEffect(() => titleRef.current.focus({ preventScroll: true }), [index]);

  useLayoutEffect(() => {
    const measure = () => {
      const el = findTarget(step.target);
      if (!el) return setSpot(null); // sem destaque, ou a tela ainda está carregando
      if (scrolled.current !== index) {
        scrolled.current = index;
        const header = document.querySelector('.app-header').offsetHeight;
        // o menu é fixo: não precisa rolar até ele
        if (el.closest('main')) window.scrollBy({ top: el.getBoundingClientRect().top - header - PAD - 4, behavior: 'instant' });
      }
      const hole = areaOf(el);
      setSpot({ hole, card: placeCard(hole, cardRef.current, step.side) });
    };
    measure();
    // Mede de novo quando os dados chegam, a tela gira ou o texto do cartão muda de altura
    const observer = new ResizeObserver(measure);
    observer.observe(document.getElementById('conteudo'));
    observer.observe(cardRef.current);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [index, step, nav.tela, nav.parte, nav.item]);

  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') show(index + 1);
    if (e.key === 'ArrowLeft') show(index - 1);
  };

  return (
    <dialog
      ref={dialogRef}
      className={`tour ${spot ? '' : 'centered'}`}
      aria-labelledby="tutorial-titulo"
      aria-describedby="tutorial-texto"
      onKeyDown={onKeyDown}
      onCancel={(e) => {
        e.preventDefault();
        closeSheet();
      }}
    >
      {spot && <div className="tour-hole" style={spot.hole} />}
      <div className="tour-card" ref={cardRef} style={spot?.card}>
        <div className="tour-top">
          <div className="road tour-road" aria-hidden="true">
            <div className="road-fill" style={{ transform: `translateX(${((index + 1) / steps.length) * 100 - 100}%)` }} />
            <span className="road-line" />
          </div>
          <span className="tour-count" aria-label={`Parte ${index + 1} de ${steps.length}`}>
            {index + 1} de {steps.length}
          </span>
          <button type="button" className="icon-btn" onClick={() => closeSheet()} aria-label="Fechar tutorial">
            <Icon name="close" size={22} />
          </button>
        </div>
        <div className="tour-step" key={index}>
          {index === 0 && <img className="tour-mascot" src={`/mascote-${user.profession}.webp`} alt="" width="150" height="150" />}
          <h2 id="tutorial-titulo" ref={titleRef} tabIndex={-1}>
            {step.title}
          </h2>
          <div id="tutorial-texto">
            {step.text && <p>{step.text}</p>}
            {step.list && (
              <dl>
                {step.list.map(([term, text]) => (
                  <div key={term}>
                    <dt>{term}</dt>
                    <dd>{text}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
          {step.actions && (
            <ul className="menu-list">
              {step.actions.map((a) => (
                <li key={a.label}>
                  <button type="button" onClick={() => (a.sheet ? closeSheet(() => openSheet(a.sheet)) : go(a.to))}>
                    <IconTile name={a.icon} />
                    <span>{a.label}</span>
                    <Icon name="right" size={20} className="chev" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="tour-actions">
          <button type="button" className="btn ghost" onClick={() => (index ? show(index - 1) : closeSheet())}>
            {index ? 'Voltar' : 'Pular'}
          </button>
          <button type="button" className="btn primary" onClick={() => (last ? closeSheet() : show(index + 1))}>
            {last ? 'Concluir' : index ? 'Próximo' : 'Começar'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
