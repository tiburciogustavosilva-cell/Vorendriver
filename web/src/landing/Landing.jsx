import { useEffect, useRef } from 'react';
import {
  Bell, CalendarCheck, Calculator, ChartLineUp, CheckCircle, GasPump, Lightning, MapPin, Microphone, Moped, PiggyBank, ShieldCheck,
  SteeringWheel, Warning, Wrench,
} from '@phosphor-icons/react';
import Vehicle from '../components/home/Vehicle.jsx';
import { Link } from '../nav/path.jsx';
import './landing.css';

// Mesmo valor de BILLING_PRICE e BILLING_TRIAL_DAYS no server/.env
export const PRICE = '9,90';
export const TRIAL_DAYS = 7;

const STEPS = [
  {
    km: '00',
    title: 'Cadastre suas contas',
    text: 'Aluguel, parcela do carro, internet, cartão. Cada uma com o dia do vencimento. Leva dois minutos.',
  },
  {
    km: '01',
    title: 'Lance o dia em segundos',
    text: 'Diga quanto fez, até falando. Combustível e km de costume entram com um toque.',
  },
  {
    km: '02',
    title: 'Siga a meta de hoje',
    text: 'O Voren divide o que falta pelos dias de trabalho até cada conta e avisa cedo quando o ritmo não fecha.',
  },
];

// Exemplo do cartão da meta: o vencimento mais apertado por dia de trabalho manda
const DUES = [
  { day: '06', name: 'TV', amount: 'R$ 378', perDay: 'R$ 94' },
  { day: '10', name: 'Aluguel', amount: 'R$ 1.350', perDay: 'R$ 168', binding: true },
  { day: '20', name: 'Cartão', amount: 'R$ 603', perDay: 'R$ 121' },
];

// Perguntas que o motorista faz (e digita no Google), respondidas com o que o app faz de verdade
const SEARCHES = [
  {
    title: 'Quanto preciso rodar por dia?',
    text: 'É a pergunta que o Voren responde todo dia. Ele soma as contas que vencem, o combustível e a manutenção, desconta o que você já tem e divide pelos dias que você vai trabalhar. O resultado é a sua meta diária.',
  },
  {
    title: 'Motorista com dívidas',
    text: 'Cadastre cada parcela, cartão ou empréstimo com o dia do vencimento. A meta já inclui esses valores, e o app avisa com antecedência quando o ritmo não vai dar para pagar, para você correr atrás antes de atrasar.',
  },
  {
    title: 'Lucro real, não só faturamento',
    text: 'O Voren desconta combustível, manutenção e a parcela ou o aluguel do carro e mostra quanto sobrou de verdade, por km e por hora rodada.',
  },
  {
    title: 'Controle de gastos sem planilha',
    text: 'Nada de fórmula. Você lança quanto fez no dia, até falando, e o app monta o resumo do mês, os gráficos e o controle de gastos.',
  },
];

const MOODS = [
  { state: 'happy', label: 'Meta batida' },
  { state: 'medium', label: 'Quase lá' },
  { state: 'tired', label: 'Dia fraco' },
  { state: 'resting', label: 'Folga' },
];

export const FAQ = [
  [
    'Como fazer o controle financeiro sendo motorista de aplicativo?',
    'Anote todo dia quanto faturou e quanto gastou com combustível, e tenha as contas do mês com a data de vencimento. O Voren faz isso em segundos e calcula por você a meta diária e o lucro real.',
  ],
  [
    'O Voren ajuda motorista de aplicativo com dívidas?',
    'Ajuda a organizar. Você cadastra as parcelas, o cartão e os empréstimos com o dia de pagamento, e a meta do dia passa a incluir esses valores. Assim você sabe quanto precisa rodar para pagar cada um e é avisado antes de faltar dinheiro.',
  ],
  [
    'Preciso instalar alguma coisa?',
    'Não. O Voren funciona no navegador do celular ou do computador. Se quiser, adicione à tela inicial e ele abre como um aplicativo, com notificações.',
  ],
  ['Serve para motoboy e entregador?', 'Sim. No primeiro acesso você escolhe motorista ou motoboy, e o app passa a falar de entregas, com uma moto no lugar do carrinho.'],
  ['Funciona com carro ou moto elétrica?', 'Sim. Com o combustível “Elétrico”, o app fala de recarga e o simulador compara carregar em casa ou no eletroposto.'],
  ['Preciso de cartão para testar?', `Não. Os ${TRIAL_DAYS} dias grátis começam quando você cria a conta, sem informar pagamento.`],
  ['Como eu pago?', `R$ ${PRICE} por mês, no Pix ou no cartão. A cobrança é feita pelo Asaas.`],
  ['E se eu parar de pagar?', 'O app fica bloqueado, mas nada é apagado. Ao voltar a assinar, está tudo lá: contas, lançamentos e histórico.'],
  ['Meus dados ficam seguros?', 'Cada pessoa só vê os próprios dados, e a sua senha é guardada criptografada. Ninguém do Voren tem acesso a ela.'],
];

/** Página pública do Voren Driver (o site, em /). Quem tem login vê o botão do painel no lugar de Entrar. */
export default function Landing({ user }) {
  const root = useRef(null);

  // Os blocos aparecem ao rolar (sem animação para quem pediu menos movimento)
  useEffect(() => {
    // Sem JavaScript (ou com menos movimento) tudo aparece direto: só esconde depois daqui
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const items = [...root.current.querySelectorAll('[data-reveal]')];
    // O que já está na tela não pisca: entra marcado como visível
    items.forEach((el) => el.getBoundingClientRect().top < window.innerHeight && el.classList.add('is-in'));
    root.current.classList.add('lp-reveal');
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-in');
            io.unobserve(e.target);
          }
        }),
      { rootMargin: '0px 0px -8% 0px' }
    );
    items.filter((el) => !el.classList.contains('is-in')).forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div className="lp" ref={root}>
      <a className="lp-skip" href="#conteudo">
        Pular para o conteúdo
      </a>

      <header className="lp-top">
        <a href="/" className="lp-brand" aria-label="Voren Driver, início">
          <img src="/logo-escuro.svg" alt="Voren Driver" width="168" height="32" />
        </a>
        <nav className="lp-links" aria-label="Seções">
          <a href="#como-funciona">Como funciona</a>
          <a href="#funcionalidades">Funcionalidades</a>
          <a href="#preco">Preço</a>
          <a href="#duvidas">Dúvidas</a>
        </nav>
        <Link to={user ? '/painel' : '/login'} className="lp-btn lp-btn-line sm">
          {user ? 'Abrir o painel' : 'Entrar'}
        </Link>
      </header>

      <main id="conteudo">
        {/* ---------- Abertura ---------- */}
        <section className="lp-hero">
          <div className="lp-road" aria-hidden="true">
            <i className="lp-road-lines" />
          </div>
          <div className="lp-hero-text">
            <p className="lp-kicker lp-in" style={{ '--d': 0 }}>
              Controle financeiro para motorista de aplicativo e motoboy
            </p>
            <h1 className="lp-in" style={{ '--d': 1 }}>
              Quanto você precisa fazer <em>hoje</em>?
            </h1>
            <p className="lp-lead lp-in" style={{ '--d': 2 }}>
              O Voren Driver junta suas contas, o combustível e a manutenção e transforma tudo numa meta por dia. Você roda sabendo a hora de ir
              para casa.
            </p>
            <div className="lp-ctas lp-in" style={{ '--d': 3 }}>
              {user ? (
                <Link to="/painel" className="lp-btn lp-btn-main">
                  Abrir o painel
                </Link>
              ) : (
                <>
                  <Link to="/cadastro" className="lp-btn lp-btn-main">
                    Testar {TRIAL_DAYS} dias grátis
                  </Link>
                  <Link to="/login" className="lp-btn lp-btn-line">
                    Já tenho conta
                  </Link>
                </>
              )}
            </div>
            <p className="lp-fine lp-in" style={{ '--d': 4 }}>
              Sem cartão para testar. Depois, R$ {PRICE} por mês.
            </p>
          </div>

          <div className="lp-hero-art" aria-hidden="true">
            <img className="lp-mascot" src="/mascote-grande.webp" alt="" width="520" height="520" />
            <div className="lp-goal">
              <span className="lp-goal-label">Meta de hoje</span>
              <strong className="lp-goal-value">R$ 312,40</strong>
              <span className="lp-goal-bar">
                <i />
              </span>
              <span className="lp-goal-left">
                <b>R$ 228,10</b> feitos<span>faltam R$ 84,30</span>
              </span>
            </div>
            <div className="lp-chip lp-chip-ok">
              <CheckCircle size={18} weight="fill" /> Aluguel do dia 10 coberto
            </div>
            <div className="lp-chip lp-chip-warn">
              <Warning size={18} weight="fill" /> Cartão do dia 20: faltam R$ 180
            </div>
          </div>
        </section>

        {/* ---------- Para quem ---------- */}
        <section className="lp-section lp-who" aria-labelledby="para-quem">
          <h2 id="para-quem" className="lp-h2" data-reveal>
            Feito para quem vive na rua
          </h2>
          <div className="lp-who-grid">
            <article className="lp-who-card" data-reveal>
              <img src="/mascote-motorista.webp" alt="" width="132" height="132" loading="lazy" />
              <div>
                <h3>
                  <SteeringWheel size={22} weight="duotone" /> Motorista de aplicativo
                </h3>
                <p>Uber, 99, inDrive. Faturamento, combustível e km por dia, com o lucro real de cada corrida.</p>
              </div>
            </article>
            <article className="lp-who-card" data-reveal>
              <img src="/mascote-motoboy.webp" alt="" width="132" height="132" loading="lazy" />
              <div>
                <h3>
                  <Moped size={22} weight="duotone" /> Motoboy e entregador
                </h3>
                <p>iFood, Rappi, Loggi. O app fala de entregas e troca o carrinho por uma moto.</p>
              </div>
            </article>
          </div>
        </section>

        {/* ---------- Como funciona: a estrada ---------- */}
        <section id="como-funciona" className="lp-section lp-steps" aria-labelledby="como-funciona-t">
          <h2 id="como-funciona-t" className="lp-h2" data-reveal>
            Como funciona
          </h2>
          <ol className="lp-route">
            {STEPS.map((s) => (
              <li key={s.km} data-reveal>
                <span className="lp-km" aria-hidden="true">
                  <small>KM</small>
                  {s.km}
                </span>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* ---------- Controle financeiro (o que as pessoas procuram no Google) ---------- */}
        <section id="controle-financeiro" className="lp-section" aria-labelledby="controle-financeiro-t">
          <h2 id="controle-financeiro-t" className="lp-h2" data-reveal>
            Gestão financeira para motorista de aplicativo
          </h2>
          <p className="lp-intro" data-reveal>
            Troque a planilha por um app que faz as contas sozinho. O Voren Driver é o controle financeiro de quem roda na Uber, na 99 e no
            inDrive, ou faz entregas de moto.
          </p>
          <div className="lp-seo-grid">
            {SEARCHES.map((item) => (
              <article key={item.title} className="lp-card" data-reveal>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* ---------- Funcionalidades ---------- */}
        <section id="funcionalidades" className="lp-section" aria-labelledby="funcionalidades-t">
          <h2 id="funcionalidades-t" className="lp-h2" data-reveal>
            Tudo o que o motorista precisa, num lugar só
          </h2>
          <div className="lp-bento">
            <article className="lp-card lp-card-goal" data-reveal>
              <span className="lp-tag">
                <CalendarCheck size={18} weight="bold" /> Meta por vencimento
              </span>
              <h3>A conta mais apertada define a meta</h3>
              <p>
                Uma conta de R$ 900 em 5 dias pesa mais que uma em 25. O Voren calcula o que falta até cada vencimento, divide pelos seus dias de
                trabalho e pula as folgas.
              </p>
              <ul className="lp-levels" aria-label="Exemplo dos três níveis de meta">
                <li style={{ '--w': '58%' }}>
                  <span>Mínima</span>
                  <i />
                  <b>R$ 248</b>
                </li>
                <li style={{ '--w': '73%' }}>
                  <span>Ideal</span>
                  <i />
                  <b>R$ 312</b>
                </li>
                <li style={{ '--w': '92%' }}>
                  <span>Dos sonhos</span>
                  <i />
                  <b>R$ 395</b>
                </li>
              </ul>
              <div className="lp-due">
                <span className="lp-due-title">Próximos vencimentos</span>
                <ol>
                  {DUES.map((d) => (
                    <li key={d.day} className={d.binding ? 'is-binding' : ''}>
                      <span className="lp-due-day">
                        <small>dia</small>
                        {d.day}
                      </span>
                      <span className="lp-due-name">
                        {d.name}
                        <small>{d.amount}</small>
                      </span>
                      <span className="lp-due-per">
                        {d.perDay}
                        <small>por dia</small>
                      </span>
                      {d.binding && <em className="lp-due-flag">define a meta</em>}
                    </li>
                  ))}
                </ol>
              </div>
              <small className="lp-note">Mínima paga as contas. Ideal guarda a manutenção e as reservas. Dos sonhos junta para os seus objetivos.</small>
            </article>

            <article className="lp-card lp-card-alert" data-reveal>
              <span className="lp-tag">
                <Bell size={18} weight="bold" /> Aviso antecipado
              </span>
              <blockquote>“Nesse ritmo, vão faltar R$ 180 para o aluguel do dia 10.”</blockquote>
              <p>Você fica sabendo dias antes, quando ainda dá para correr atrás. E recebe lembrete de conta vencendo e de lançar o dia.</p>
            </article>

            <article className="lp-card lp-card-moods" data-reveal>
              <span className="lp-tag">
                <SteeringWheel size={18} weight="bold" /> O seu carrinho
              </span>
              <h3>Mostra como está o dia, sem cobrança</h3>
              <ul className="lp-moods">
                {MOODS.map((m) => (
                  <li key={m.state}>
                    <Vehicle state={m.state} />
                    <span>{m.label}</span>
                  </li>
                ))}
              </ul>
              <p>Lance todo dia para manter a sequência e liberar cores e acessórios.</p>
            </article>

            <article className="lp-card" data-reveal>
              <span className="lp-tag">
                <ChartLineUp size={18} weight="bold" /> Lucro real
              </span>
              <h3>Quanto sobra de verdade</h3>
              <p>Ganho, custo e lucro por km e por hora, já descontando combustível, manutenção e a parcela ou o aluguel do carro.</p>
            </article>

            <article className="lp-card" data-reveal>
              <span className="lp-tag">
                <Wrench size={18} weight="bold" /> Reserva de manutenção
              </span>
              <h3>O pneu já está pago quando gastar</h3>
              <p>Pneu, óleo e freio viram um custo por km. Pneus de R$ 1.600 a cada 40 mil km são R$ 0,04 por km rodado.</p>
            </article>

            <article className="lp-card" data-reveal>
              <span className="lp-tag">
                <PiggyBank size={18} weight="bold" /> Reservas pessoais
              </span>
              <h3>IPVA, férias e emergência</h3>
              <p>Diga quanto quer juntar e até quando. O valor entra na meta, um pouco por dia de trabalho.</p>
            </article>

            <article className="lp-card" data-reveal>
              <span className="lp-tag">
                <Calculator size={18} weight="bold" /> Simulador
              </span>
              <h3>Faça as contas antes de decidir</h3>
              <ul className="lp-list">
                <li>
                  <GasPump size={18} /> Etanol ou gasolina, pelo consumo do seu carro
                </li>
                <li>
                  <SteeringWheel size={18} /> Alugar ou financiar, com juros, seguro e revenda
                </li>
                <li>
                  <Lightning size={18} /> E se a gasolina subir ou você folgar mais?
                </li>
              </ul>
            </article>

            <article className="lp-card" data-reveal>
              <span className="lp-tag">
                <MapPin size={18} weight="bold" /> Corrida por fora
              </span>
              <h3>Preço justo para o particular</h3>
              <p>Saída, destino e o seu valor por km, minuto ou hora. O app calcula a rota e o preço.</p>
            </article>

            <article className="lp-card" data-reveal>
              <span className="lp-tag">
                <Microphone size={18} weight="bold" /> Lançamento rápido
              </span>
              <h3>Fim do dia em 10 segundos</h3>
              <p>Digite ou fale quanto fez. Esqueceu alguns dias? Coloque a semana em dia de uma vez.</p>
            </article>
          </div>
        </section>

        {/* ---------- Preço ---------- */}
        <section id="preco" className="lp-section lp-price" aria-labelledby="preco-t">
          <div className="lp-price-card" data-reveal>
            <div>
              <h2 id="preco-t" className="lp-h2">
                Um preço, tudo incluído
              </h2>
              <p className="lp-price-value">
                <span>R$</span>
                <strong>{PRICE}</strong>
                <span>/mês</span>
              </p>
              <p className="lp-price-sub">Dá uns R$ 0,33 por dia. Comece com {TRIAL_DAYS} dias grátis.</p>
            </div>
            <ul className="lp-checks">
              <li>
                <CheckCircle size={22} weight="fill" /> {TRIAL_DAYS} dias grátis, sem cartão
              </li>
              <li>
                <CheckCircle size={22} weight="fill" /> Todas as funções, sem plano limitado
              </li>
              <li>
                <CheckCircle size={22} weight="fill" /> Pix ou cartão
              </li>
              <li>
                <CheckCircle size={22} weight="fill" /> Cancele quando quiser, pelo próprio app
              </li>
              <li>
                <ShieldCheck size={22} weight="fill" /> Seus dados continuam guardados
              </li>
            </ul>
            <Link to="/cadastro" className="lp-btn lp-btn-main lp-btn-wide">
              Começar agora
            </Link>
          </div>
        </section>

        {/* ---------- Dúvidas ---------- */}
        <section id="duvidas" className="lp-section lp-faq" aria-labelledby="duvidas-t">
          <h2 id="duvidas-t" className="lp-h2" data-reveal>
            Dúvidas
          </h2>
          <div className="lp-faq-list" data-reveal>
            {FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ---------- Fechamento ---------- */}
        <section className="lp-end" aria-labelledby="fim-t">
          <div className="lp-road lp-road-flat" aria-hidden="true">
            <i className="lp-road-lines" />
          </div>
          <h2 id="fim-t" data-reveal>
            Sua próxima corrida já pode ter meta.
          </h2>
          <div className="lp-ctas lp-ctas-center" data-reveal>
            <Link to="/cadastro" className="lp-btn lp-btn-main">
              Testar {TRIAL_DAYS} dias grátis
            </Link>
            <Link to="/login" className="lp-btn lp-btn-line">
              Entrar
            </Link>
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <img src="/logo.svg" alt="Voren Driver" width="132" height="25" />
        <nav aria-label="Rodapé">
          <Link to="/login">Entrar</Link>
          <Link to="/cadastro">Criar conta</Link>
          <a href="#duvidas">Dúvidas</a>
        </nav>
        <small>© {new Date().getFullYear()} Voren Driver</small>
      </footer>
    </div>
  );
}
