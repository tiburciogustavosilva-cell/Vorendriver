import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react';
import {
  ArrowClockwise,
  ArrowSquareOut,
  ArrowsClockwise,
  CaretLeft,
  CaretRight,
  ChartBar,
  CheckCircle,
  ClockCounterClockwise,
  Copy,
  DownloadSimple,
  Eye,
  EyeSlash,
  Gift,
  HourglassMedium,
  Info,
  Key,
  MagnifyingGlass,
  Prohibit,
  ShieldCheck,
  SignOut,
  StopCircle,
  Trash,
  UsersThree,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import { adminApi, qs } from './api.js';
import './admin.css';

/* =====================================================================
   Área dos administradores: /admin
   Abas em ?aba=geral|usuarios|registro, filtros da lista na própria URL e
   a ficha de uma conta em &u=<id> (dá para atualizar a página ou mandar o link).
   ===================================================================== */

// ---------- Endereço ----------
const PATH_EVENT = 'voren:path'; // o mesmo de nav/path.jsx
const subscribe = (cb) => {
  window.addEventListener('popstate', cb);
  window.addEventListener(PATH_EVENT, cb);
  return () => {
    window.removeEventListener('popstate', cb);
    window.removeEventListener(PATH_EVENT, cb);
  };
};
function useSearch() {
  const s = useSyncExternalStore(subscribe, () => window.location.search);
  return useMemo(() => Object.fromEntries(new URLSearchParams(s)), [s]);
}
function setUrl(params, { replace = false } = {}) {
  const url = '/admin' + qs(params);
  if (replace) window.history.replaceState(null, '', url);
  else window.history.pushState(null, '', url);
  window.dispatchEvent(new Event(PATH_EVENT));
}
const without = (obj, ...keys) => Object.fromEntries(Object.entries(obj).filter(([k]) => !keys.includes(k)));

// ---------- Formatação ----------
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const num = new Intl.NumberFormat('pt-BR');
const fmtMoney = (v) => money.format(Number(v) || 0);
const fmtNum = (v) => num.format(Number(v) || 0);
const fmtDate = (ts) => (ts ? new Date(ts).toLocaleDateString('pt-BR') : '—');
const fmtDateTime = (ts) =>
  ts ? new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const isoDay = (iso) => (iso ? iso.split('-').reverse().join('/') : '—');
const shortDay = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7);
const pct = (part, total) => (total ? Math.round((part / total) * 100) : 0);
const plural = (n, one, many) => `${fmtNum(n)} ${n === 1 ? one : many}`;

function relTime(ts) {
  if (!ts) return '—';
  const s = (Date.now() - new Date(ts).getTime()) / 1000;
  if (s < 60) return 'agora';
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  const d = Math.floor(s / 86400);
  if (d === 1) return 'ontem';
  if (d < 30) return `há ${d} dias`;
  return fmtDate(ts);
}
function untilText(ts) {
  const ms = new Date(ts).getTime() - Date.now();
  if (ms <= 0) return `terminou ${relTime(ts)}`;
  const d = Math.ceil(ms / 86400000);
  return d <= 1 ? 'termina em menos de 1 dia' : `faltam ${d} dias`;
}

// ---------- Situações ----------
const ACCESS = {
  paying: { label: 'Assinante', tone: 'green', Icon: CheckCircle },
  late: { label: 'Pagamento atrasado', tone: 'amber', Icon: WarningCircle },
  trial: { label: 'Teste grátis', tone: 'blue', Icon: HourglassMedium },
  blocked: { label: 'Sem acesso', tone: 'red', Icon: Prohibit },
};
const SUB_LABEL = { none: 'Não começou', pending: 'Aguardando pagamento', active: 'Ativa', overdue: 'Vencida', canceled: 'Cancelada' };
const PAY_LABEL = { PIX: 'Pix', CREDIT_CARD: 'Cartão de crédito' };
const PROF_LABEL = { motorista: 'Motorista', motoboy: 'Motoboy' };

function Badge({ access }) {
  const a = ACCESS[access];
  if (!a) return null;
  return (
    <span className={`adm-badge tone-${a.tone}`}>
      <a.Icon size={14} weight="fill" aria-hidden="true" />
      {a.label}
    </span>
  );
}

function accessDetail(u) {
  if (u.access === 'paying') return `pago até ${isoDay(u.paid_until)}`;
  if (u.access === 'late') return `venceu em ${isoDay(u.paid_until)}`;
  if (u.access === 'trial') return untilText(u.trial_ends_at);
  return u.sub_status === 'canceled' ? 'assinatura cancelada' : u.paid_until ? `venceu em ${isoDay(u.paid_until)}` : 'teste grátis acabou';
}

function describeAction(e) {
  const d = e.details || {};
  switch (e.action) {
    case 'trial_extend':
      return `Deu ${plural(d.days, 'dia grátis', 'dias grátis')}`;
    case 'trial_end':
      return 'Encerrou o teste grátis';
    case 'asaas_sync':
      return 'Releu a assinatura no Asaas';
    case 'password_reset':
      return 'Gerou uma senha provisória';
    case 'user_delete':
      return d.subscription_canceled ? 'Excluiu a conta e cancelou a assinatura' : 'Excluiu a conta';
    case 'export_csv':
      return `Baixou a planilha de usuários (${plural(d.count, 'conta', 'contas')})`;
    default:
      return e.action;
  }
}

// =====================================================================
export default function AdminApp() {
  const [admin, setAdmin] = useState(undefined);

  useLayoutEffect(() => {
    document.documentElement.classList.add('adm-html');
    return () => document.documentElement.classList.remove('adm-html');
  }, []);
  useEffect(() => {
    adminApi.me().then(setAdmin, () => setAdmin(null));
    const expired = () => setAdmin(null);
    window.addEventListener('admin:expired', expired);
    return () => window.removeEventListener('admin:expired', expired);
  }, []);

  if (admin === undefined) return <div className="adm adm-boot" aria-busy="true" />;
  if (!admin) return <AdminLogin onLogin={setAdmin} />;
  return (
    <Console
      admin={admin}
      onLogout={async () => {
        await adminApi.logout().catch(() => {});
        setAdmin(null);
      }}
    />
  );
}

// ---------------------------------------------------------------------
function AdminLogin({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      onLogin(await adminApi.login(email, password));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="adm adm-login">
      <form className="adm-login-card" onSubmit={submit}>
        <img src="/logo-escuro.svg" alt="Voren Driver" className="adm-login-logo" width="170" height="40" />
        <div className="adm-login-head">
          <span className="adm-kicker">
            <ShieldCheck size={16} weight="fill" aria-hidden="true" /> Acesso restrito
          </span>
          <h1>Área dos administradores</h1>
        </div>
        <label className="adm-field">
          <span>E-mail</span>
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="adm-field">
          <span>Senha</span>
          <span className="adm-pass">
            <input
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="button" className="adm-icon-btn" onClick={() => setShow((s) => !s)} aria-label={show ? 'Esconder a senha' : 'Mostrar a senha'}>
              {show ? <EyeSlash size={20} /> : <Eye size={20} />}
            </button>
          </span>
        </label>
        {error && (
          <p className="adm-error" role="alert">
            <WarningCircle size={18} weight="fill" aria-hidden="true" /> {error}
          </p>
        )}
        <button className="adm-btn adm-btn-primary adm-btn-block" disabled={busy}>
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
        <p className="adm-login-foot">
          É motorista? <a href="/login">Entre no app</a>
        </p>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------------
const TABS = [
  { id: 'geral', label: 'Visão geral', Icon: ChartBar },
  { id: 'usuarios', label: 'Usuários', Icon: UsersThree },
  { id: 'registro', label: 'Registro', Icon: ClockCounterClockwise },
];

function Console({ admin, onLogout }) {
  const search = useSearch();
  const tab = TABS.some((t) => t.id === search.aba) ? search.aba : 'geral';
  const [rev, bump] = useReducer((x) => x + 1, 0); // muda depois de uma ação: as listas recarregam

  useEffect(() => {
    document.title = `${TABS.find((t) => t.id === tab).label} · Administração | Voren Driver`;
  }, [tab]);

  const open = useCallback((id) => setUrl({ ...search, u: id }), [search]);

  return (
    <div className="adm">
      <header className="adm-top">
        <div className="adm-top-in">
          <a href="/admin" className="adm-brand" onClick={(e) => (e.preventDefault(), setUrl({}))}>
            <img src="/logo-escuro.svg" alt="Voren Driver" width="128" height="30" />
            <span className="adm-brand-tag">Admin</span>
          </a>
          <nav className="adm-tabs" aria-label="Seções">
            {TABS.map((t) => (
              <button
                key={t.id}
                className="adm-tab"
                aria-current={tab === t.id ? 'page' : undefined}
                onClick={() => setUrl(t.id === 'geral' ? {} : { aba: t.id })}
              >
                <t.Icon size={18} weight={tab === t.id ? 'fill' : 'regular'} aria-hidden="true" />
                {t.label}
              </button>
            ))}
          </nav>
          <div className="adm-me">
            <span className="adm-me-name" title={admin.email}>
              {admin.name || admin.email}
            </span>
            <button className="adm-icon-btn" onClick={onLogout} aria-label="Sair" title="Sair">
              <SignOut size={20} />
            </button>
          </div>
        </div>
      </header>

      <main className="adm-main" id="conteudo">
        {tab === 'geral' && <Overview rev={rev} open={open} />}
        {tab === 'usuarios' && <Users search={search} rev={rev} open={open} />}
        {tab === 'registro' && <LogView rev={rev} open={open} />}
      </main>

      {search.u && <UserPanel key={search.u} id={search.u} onClose={() => setUrl(without(search, 'u'))} onChanged={bump} />}
    </div>
  );
}

function useLoad(fn, deps) {
  const [state, setState] = useState({ data: undefined, error: null, loading: true });
  const reload = useCallback(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    fn().then(
      (data) => alive && setState({ data, error: null, loading: false }),
      (err) => alive && setState((s) => ({ ...s, error: err.message, loading: false }))
    );
    return () => (alive = false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(reload, [reload]);
  return { ...state, reload };
}

function PageHead({ title, sub, children }) {
  return (
    <div className="adm-head">
      <div>
        <h1>{title}</h1>
        {sub && <p className="adm-sub">{sub}</p>}
      </div>
      {children && <div className="adm-head-actions">{children}</div>}
    </div>
  );
}

function ErrorBox({ message, onRetry }) {
  return (
    <div className="adm-error-box" role="alert">
      <WarningCircle size={22} weight="fill" aria-hidden="true" />
      <p>{message}</p>
      {onRetry && (
        <button className="adm-btn" onClick={onRetry}>
          Tentar de novo
        </button>
      )}
    </div>
  );
}

// =====================================================================
//  Visão geral
// =====================================================================
function Overview({ rev, open }) {
  const { data, error, loading, reload } = useLoad(() => adminApi.overview(), [rev]);
  const [at, setAt] = useState(null);
  useEffect(() => {
    if (data) setAt(new Date());
  }, [data]);

  if (!data) return error ? <ErrorBox message={error} onRetry={reload} /> : <Skeleton />;
  const { users: u, activity, usage, subscriptions: s, billing } = data;
  const subscribers = u.paying + u.late;
  const growth = u.prev30 ? Math.round(((u.d30 - u.prev30) / u.prev30) * 100) : null;
  const goList = (params) => setUrl({ aba: 'usuarios', ...params });

  return (
    <>
      <PageHead title="Visão geral" sub={at && `Atualizado às ${at.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`}>
        <button className="adm-btn" onClick={reload} disabled={loading}>
          <ArrowClockwise size={18} className={loading ? 'adm-spin' : ''} aria-hidden="true" /> Atualizar
        </button>
      </PageHead>

      {!billing.enabled && (
        <p className="adm-note">
          <Info size={18} weight="fill" aria-hidden="true" /> Cobrança desligada (sem ASAAS_API_KEY): todo mundo tem acesso livre. As situações abaixo
          mostram como ficaria com a cobrança ligada.
        </p>
      )}
      {billing.enabled && billing.env !== 'production' && (
        <p className="adm-note tone-amber">
          <Info size={18} weight="fill" aria-hidden="true" /> Asaas em modo de teste (sandbox): os pagamentos não são reais.
        </p>
      )}

      <section className="adm-kpis" aria-label="Números principais">
        <Kpi label="Usuários" value={fmtNum(u.total)} onClick={() => goList({})}>
          <strong className="adm-up">+{fmtNum(u.d30)}</strong> em 30 dias
          {growth !== null && (
            <span className={growth >= 0 ? 'adm-up' : 'adm-down'}>
              {' '}
              ({growth >= 0 ? '+' : ''}
              {growth}% vs. 30 dias antes)
            </span>
          )}
          <br />+{fmtNum(u.today)} hoje · +{fmtNum(u.d7)} na semana
        </Kpi>
        <Kpi label="Receita por mês" value={fmtMoney(data.mrr)} onClick={() => goList({ situacao: 'paying' })}>
          {plural(subscribers, 'assinante', 'assinantes')} × {fmtMoney(billing.price)}
          {u.late > 0 && (
            <>
              <br />
              <span className="adm-warn">{plural(u.late, 'com pagamento atrasado', 'com pagamento atrasado')}</span>
            </>
          )}
        </Kpi>
        <Kpi label="Em teste grátis" value={fmtNum(u.trial)} onClick={() => goList({ situacao: 'trial' })}>
          {u.trial_ending > 0 ? (
            <span className="adm-warn">{plural(u.trial_ending, 'termina', 'terminam')} em até 3 dias</span>
          ) : (
            'nenhum termina nos próximos 3 dias'
          )}
          <br />
          teste de {billing.trialDays} dias para conta nova
        </Kpi>
        <Kpi label="Ativos na semana" value={fmtNum(activity.d7)} onClick={() => goList({ ordem: 'ativos' })}>
          {fmtNum(activity.d1)} nas últimas 24 h · {fmtNum(activity.d30)} em 30 dias
          <br />
          {pct(activity.d7, u.total)}% das contas
        </Kpi>
      </section>

      <div className="adm-grid">
        <Panel title="Cadastros nos últimos 30 dias" className="span-2" aside={`${fmtNum(data.signups.reduce((a, d) => a + d.count, 0))} no período`}>
          <SignupChart data={data.signups} />
        </Panel>

        <Panel title="Situação das contas">
          <ul className="adm-rows">
            {Object.entries(ACCESS).map(([key, a]) => (
              <li key={key}>
                <button className="adm-row" onClick={() => goList({ situacao: key })}>
                  <span className="adm-row-label">
                    <a.Icon size={18} weight="fill" className={`tone-${a.tone}`} aria-hidden="true" />
                    {a.label}
                  </span>
                  <span className="adm-row-value">
                    {fmtNum(u[key])} <small>{pct(u[key], u.total)}%</small>
                  </span>
                  <span className="adm-meter" aria-hidden="true">
                    <span style={{ width: `${pct(u[key], u.total)}%` }} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {u.blocked_never_paid > 0 && (
            <p className="adm-foot">
              {plural(u.blocked_never_paid, 'conta terminou', 'contas terminaram')} o teste sem nunca começar a assinar.
            </p>
          )}
        </Panel>

        <Panel title="Assinaturas no Asaas">
          <Stats
            items={[
              ['Ativas', s.active],
              ['Aguardando pagamento', s.pending],
              ['Vencidas', s.overdue, s.overdue > 0 && 'amber'],
              ['Canceladas', s.canceled],
            ]}
          />
          <p className="adm-foot">
            Forma de pagamento (não canceladas): <strong>{fmtNum(s.pix)}</strong> Pix · <strong>{fmtNum(s.card)}</strong> cartão
          </p>
        </Panel>

        <Panel title="Perfil">
          <Stats
            items={[
              ['Motoristas de aplicativo', u.motorista],
              ['Motoboys', u.motoboy],
              ['Ainda não escolheram', u.no_profession],
              ['Com veículo elétrico', u.electric],
            ]}
          />
        </Panel>

        <Panel title="Uso do app" aside="últimos 30 dias">
          <Stats
            items={[
              ['Já fizeram algum lançamento', `${fmtNum(usage.with_entries)} (${pct(usage.with_entries, u.total)}%)`],
              ['Lançamentos feitos', usage.entries30],
              ['Dias rodados registrados', usage.work_days30],
              ['Faturamento registrado', fmtMoney(usage.revenue30)],
              ['Km rodados registrados', `${fmtNum(Math.round(usage.km30))} km`],
              ['Recebem notificações', `${fmtNum(usage.push_users)} (${plural(usage.push_devices, 'aparelho', 'aparelhos')})`],
            ]}
          />
        </Panel>

        <Panel title="Cadastros recentes" className="span-2">
          {data.recent.length ? (
            <ul className="adm-list">
              {data.recent.map((r) => (
                <li key={r.id}>
                  <button className="adm-list-item" onClick={() => open(r.id)}>
                    <span className="adm-ellipsis">{r.email}</span>
                    <span className="adm-list-meta">
                      {PROF_LABEL[r.profession] || 'sem profissão'} · {relTime(r.created_at)}
                    </span>
                    <Badge access={r.access} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="adm-empty">Nenhum cadastro ainda.</p>
          )}
        </Panel>

        <Panel title="Últimas ações dos administradores">
          <LogList entries={data.log} open={open} compact />
          <button className="adm-link" onClick={() => setUrl({ aba: 'registro' })}>
            Ver o registro completo <CaretRight size={14} aria-hidden="true" />
          </button>
        </Panel>
      </div>
    </>
  );
}

function Kpi({ label, value, children, onClick }) {
  return (
    <button className="adm-kpi" onClick={onClick}>
      <span className="adm-kpi-label">{label}</span>
      <span className="adm-kpi-value">{value}</span>
      <span className="adm-kpi-sub">{children}</span>
    </button>
  );
}

function Panel({ title, aside, className = '', children }) {
  return (
    <section className={`adm-panel ${className}`}>
      <header className="adm-panel-head">
        <h2>{title}</h2>
        {aside && <span className="adm-panel-aside">{aside}</span>}
      </header>
      {children}
    </section>
  );
}

function Stats({ items }) {
  return (
    <dl className="adm-stats">
      {items.map(([label, value, tone]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd className={tone ? `tone-${tone}` : ''}>{typeof value === 'number' ? fmtNum(value) : value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Skeleton() {
  return (
    <div className="adm-skeleton" aria-busy="true" aria-label="Carregando">
      <div className="adm-sk adm-sk-title" />
      <div className="adm-kpis">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="adm-sk adm-sk-kpi" />
        ))}
      </div>
      <div className="adm-sk adm-sk-block" />
    </div>
  );
}

// ---------- Gráfico de cadastros por dia ----------
function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

function SignupChart({ data }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const W = Math.max(260, Math.round(width) || 600);
  const H = 250, L = 34, R = 6, T = 14, B = 26;
  const pw = W - L - R, ph = H - T - B;
  const max = Math.max(1, ...data.map((d) => d.count));
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find((s) => Math.ceil(max / s) <= 4) || Math.ceil(max / 4);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const n = data.length;
  const band = pw / n;
  const bw = Math.max(2, Math.min(22, band - Math.max(2, band * 0.28)));
  const x = (i) => L + i * band + (band - bw) / 2;
  const y = (v) => T + ph - (v / top) * ph;
  const labelAt = (i) => (n - 1 - i) % 7 === 0; // de 7 em 7 dias, contando de hoje para trás

  const bar = (i, v) => {
    const h = (v / top) * ph;
    if (h <= 0) return null;
    const r = Math.min(4, bw / 2, h);
    const x0 = x(i), y0 = y(v), x1 = x0 + bw, yb = T + ph;
    return `M${x0},${yb}V${y0 + r}Q${x0},${y0} ${x0 + r},${y0}H${x1 - r}Q${x1},${y0} ${x1},${y0 + r}V${yb}Z`;
  };
  const h = hover != null ? data[hover] : null;
  const weekday = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');

  return (
    <div className="adm-chart" ref={ref} onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label="Cadastros por dia nos últimos 30 dias">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className={t === 0 ? 'adm-axis' : 'adm-grid-line'} />
            <text x={L - 8} y={y(t) + 4} textAnchor="end" className="adm-tick">
              {t}
            </text>
          </g>
        ))}
        {data.map((d, i) => (
          <path key={d.day} d={bar(i, d.count) || ''} className={`adm-bar${hover === i ? ' is-on' : ''}`} />
        ))}
        {data.map(
          (d, i) =>
            labelAt(i) && (
              <text key={d.day} x={x(i) + bw / 2} y={H - 6} className="adm-tick" textAnchor={i === n - 1 ? 'end' : i < 2 ? 'start' : 'middle'}>
                {shortDay(d.day)}
              </text>
            )
        )}
        {data.map((d, i) => (
          <rect
            key={d.day}
            x={L + i * band}
            y={T}
            width={band}
            height={ph}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
            onClick={() => setHover(i)}
          />
        ))}
      </svg>
      {h && (
        <div
          className="adm-tip"
          style={{ left: Math.min(Math.max(x(hover) + bw / 2, 70), W - 70), top: y(h.count) - 10 }}
          role="status"
        >
          <strong>{plural(h.count, 'cadastro', 'cadastros')}</strong>
          <span>
            {weekday(h.day)}, {shortDay(h.day)}
          </span>
        </div>
      )}
      <table className="sr-only">
        <caption>Cadastros por dia</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.day}>
              <th scope="row">{isoDay(d.day)}</th>
              <td>{d.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// =====================================================================
//  Usuários
// =====================================================================
const FILTER_ACCESS = [['', 'Todas'], ...Object.entries(ACCESS).map(([k, a]) => [k, a.label])];

function Users({ search, rev, open }) {
  const filters = {
    busca: search.busca || '',
    situacao: search.situacao || '',
    profissao: search.profissao || '',
    ordem: search.ordem || '',
  };
  const page = Math.max(1, Number(search.pagina) || 1);
  const key = JSON.stringify(filters) + page;
  const { data, error, loading, reload } = useLoad(() => adminApi.users({ ...filters, pagina: page }), [key, rev]);

  // Busca: espera parar de digitar
  const [text, setText] = useState(filters.busca);
  useEffect(() => {
    if (text.trim() === filters.busca) return;
    const t = setTimeout(() => setUrl(without({ ...search, busca: text.trim() }, 'pagina'), { replace: true }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const setFilter = (name, value) => setUrl(without({ ...search, [name]: value }, 'pagina', 'u'));
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const csvParams = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));

  return (
    <>
      <PageHead title="Usuários" sub={data && `${plural(data.total, 'conta encontrada', 'contas encontradas')}`}>
        <a className="adm-btn" href={adminApi.csvUrl(csvParams)} download>
          <DownloadSimple size={18} aria-hidden="true" /> Baixar planilha
        </a>
      </PageHead>

      <div className="adm-filters">
        <label className="adm-search">
          <MagnifyingGlass size={18} aria-hidden="true" />
          <span className="sr-only">Buscar por e-mail</span>
          <input type="search" placeholder="Buscar por e-mail" value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="adm-seg" role="group" aria-label="Situação">
          {FILTER_ACCESS.map(([k, label]) => (
            <button key={k || 'all'} aria-pressed={filters.situacao === k} onClick={() => setFilter('situacao', k)}>
              {label}
            </button>
          ))}
        </div>
        <label className="adm-select">
          <span className="sr-only">Profissão</span>
          <select value={filters.profissao} onChange={(e) => setFilter('profissao', e.target.value)}>
            <option value="">Todas as profissões</option>
            <option value="motorista">Motoristas</option>
            <option value="motoboy">Motoboys</option>
            <option value="none">Não escolheram</option>
          </select>
        </label>
        <label className="adm-select">
          <span className="sr-only">Ordem</span>
          <select value={filters.ordem} onChange={(e) => setFilter('ordem', e.target.value)}>
            <option value="">Mais recentes</option>
            <option value="ativos">Usaram por último</option>
            <option value="antigos">Mais antigos</option>
            <option value="email">E-mail (A–Z)</option>
          </select>
        </label>
      </div>

      {error && !data && <ErrorBox message={error} onRetry={reload} />}
      {data && (
        <div className={`adm-table-wrap${loading ? ' is-loading' : ''}`}>
          {data.users.length ? (
            <table className="adm-table">
              <thead>
                <tr>
                  <th scope="col">Conta</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Profissão</th>
                  <th scope="col">Cadastro</th>
                  <th scope="col">Último uso</th>
                  <th scope="col" className="num">
                    Lançamentos
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.users.map((u) => (
                  <tr key={u.id} onClick={() => open(u.id)}>
                    <td data-label="Conta">
                      <button className="adm-cell-link" onClick={(e) => (e.stopPropagation(), open(u.id))}>
                        {u.email}
                      </button>
                    </td>
                    <td data-label="Situação">
                      <span>
                        <Badge access={u.access} />
                        <small className="adm-cell-sub">{accessDetail(u)}</small>
                      </span>
                    </td>
                    <td data-label="Profissão">
                      <span>
                        {PROF_LABEL[u.profession] || <span className="adm-dim">—</span>}
                        {u.electric && <small className="adm-cell-sub">elétrico</small>}
                      </span>
                    </td>
                    <td data-label="Cadastro">{fmtDate(u.created_at)}</td>
                    <td data-label="Último uso">{relTime(u.last_activity)}</td>
                    <td data-label="Lançamentos" className="num">
                      {fmtNum(u.entries)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="adm-empty">Nenhuma conta com esses filtros.</p>
          )}
        </div>
      )}
      {data && data.total > data.pageSize && (
        <Pager page={page} pages={pages} total={data.total} size={data.pageSize} onPage={(p) => setUrl({ ...search, pagina: p > 1 ? p : undefined })} />
      )}
    </>
  );
}

function Pager({ page, pages, total, size, onPage }) {
  return (
    <nav className="adm-pager" aria-label="Páginas">
      <span>
        {fmtNum((page - 1) * size + 1)}–{fmtNum(Math.min(page * size, total))} de {fmtNum(total)}
      </span>
      <button className="adm-btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <CaretLeft size={16} aria-hidden="true" /> Anterior
      </button>
      <button className="adm-btn" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Próxima <CaretRight size={16} aria-hidden="true" />
      </button>
    </nav>
  );
}

// =====================================================================
//  Ficha de uma conta
// =====================================================================
function UserPanel({ id, onClose, onChanged }) {
  const ref = useRef(null);
  const { data, error, reload } = useLoad(() => adminApi.user(id), [id]);

  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.open && d.close();
  }, []);

  const changed = () => {
    reload();
    onChanged();
  };

  return (
    <dialog
      ref={ref}
      className="adm adm-drawer"
      aria-labelledby="adm-user-title"
      onCancel={(e) => (e.preventDefault(), onClose())}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="adm-drawer-in">
        <header className="adm-drawer-head">
          <div className="adm-drawer-title">
            <span className="adm-kicker">Conta</span>
            <h2 id="adm-user-title" className="adm-ellipsis">
              {data?.user.email || (error ? 'Conta não encontrada' : 'Carregando…')}
            </h2>
          </div>
          <button className="adm-icon-btn" onClick={onClose} aria-label="Fechar">
            <X size={22} />
          </button>
        </header>
        {error && !data && <ErrorBox message={error} />}
        {data && (
          <UserDetail
            data={data}
            onChanged={changed}
            onDeleted={() => {
              onChanged();
              onClose();
            }}
          />
        )}
      </div>
    </dialog>
  );
}

function UserDetail({ data, onChanged, onDeleted }) {
  const { user: u, totals: t, log, billing } = data;
  const hasSub = Boolean(u.asaas_subscription_id);

  return (
    <div className="adm-detail">
      <div className="adm-detail-badges">
        <Badge access={u.access} />
        <span className="adm-chip">{PROF_LABEL[u.profession] || 'Sem profissão'}</span>
        {u.electric && <span className="adm-chip">Elétrico</span>}
      </div>

      <section className="adm-detail-sec">
        <h3>Acesso</h3>
        <dl className="adm-dl">
          <dt>Cadastro</dt>
          <dd>
            {fmtDateTime(u.created_at)} <span className="adm-dim">({relTime(u.created_at)})</span>
          </dd>
          <dt>Situação</dt>
          <dd>{ACCESS[u.access]?.label} · {accessDetail(u)}</dd>
          <dt>Teste grátis até</dt>
          <dd>
            {fmtDateTime(u.trial_ends_at)} <span className="adm-dim">({untilText(u.trial_ends_at)})</span>
          </dd>
          <dt>Último acesso ao app</dt>
          <dd>{u.last_seen_at ? `${fmtDateTime(u.last_seen_at)} (${relTime(u.last_seen_at)})` : '—'}</dd>
          <dt>Último lançamento</dt>
          <dd>{t.last_entry ? `${fmtDateTime(t.last_entry)} (${relTime(t.last_entry)})` : 'nunca lançou'}</dd>
        </dl>
      </section>

      <section className="adm-detail-sec">
        <h3>Assinatura</h3>
        {hasSub ? (
          <dl className="adm-dl">
            <dt>Status no Asaas</dt>
            <dd>{SUB_LABEL[u.sub_status] || u.sub_status}</dd>
            <dt>Forma de pagamento</dt>
            <dd>{PAY_LABEL[u.billing_type] || '—'}</dd>
            <dt>Pago até</dt>
            <dd>{isoDay(u.paid_until)}</dd>
            {u.credit_until && (
              <>
                <dt>Crédito de assinatura anterior</dt>
                <dd>até {isoDay(u.credit_until)}</dd>
              </>
            )}
            {u.pending_due_date && (
              <>
                <dt>Cobrança em aberto</dt>
                <dd>
                  vence {isoDay(u.pending_due_date)}
                  {u.pending_status === 'OVERDUE' && <span className="tone-amber"> · vencida</span>}
                  {u.pending_invoice_url && (
                    <>
                      {' · '}
                      <a href={u.pending_invoice_url} target="_blank" rel="noreferrer" className="adm-a">
                        ver fatura <ArrowSquareOut size={14} aria-hidden="true" />
                      </a>
                    </>
                  )}
                </dd>
              </>
            )}
            <dt>Cliente no Asaas</dt>
            <dd className="adm-mono">{u.asaas_customer_id}</dd>
            <dt>Assinatura no Asaas</dt>
            <dd className="adm-mono">{u.asaas_subscription_id}</dd>
            <dt>Última leitura do Asaas</dt>
            <dd>{relTime(u.synced_at)}</dd>
          </dl>
        ) : (
          <p className="adm-dim">Ainda não começou a assinar.</p>
        )}
      </section>

      <section className="adm-detail-sec">
        <h3>Uso do app</h3>
        <div className="adm-minis">
          <Mini label="Ganhos no mês" value={fmtMoney(t.month_income)} />
          <Mini label="Gastos do dia a dia no mês" value={fmtMoney(t.month_expenses)} />
          <Mini label="Contas fixas por mês" value={fmtMoney(t.fixed_total)} />
          <Mini label="Dias rodados no mês" value={`${fmtNum(t.month_work_days)} · ${fmtNum(Math.round(t.month_km))} km`} />
        </div>
        <dl className="adm-dl adm-dl-compact">
          <dt>Lançamentos de ganho</dt>
          <dd>{fmtNum(t.incomes)}</dd>
          <dt>Gastos do dia a dia</dt>
          <dd>{fmtNum(t.daily_expenses)}</dd>
          <dt>Dias rodados (total)</dt>
          <dd>{fmtNum(t.work_days)}</dd>
          <dt>Contas fixas ativas</dt>
          <dd>{fmtNum(t.fixed_expenses)}</dd>
          <dt>Ganhos fixos ativos</dt>
          <dd>{fmtNum(t.fixed_incomes)}</dd>
          <dt>Reservas</dt>
          <dd>{fmtNum(t.reserves)}</dd>
          <dt>Itens de manutenção</dt>
          <dd>{fmtNum(t.maintenance)}</dd>
          <dt>Primeiro ganho lançado</dt>
          <dd>{isoDay(t.first_income)}</dd>
          <dt>Notificações</dt>
          <dd>
            {t.push_devices
              ? `${plural(t.push_devices, 'aparelho', 'aparelhos')}${u.notify_enabled === false ? ', desligadas' : u.notify_time ? `, às ${u.notify_time.slice(0, 5)}` : ''}`
              : 'não ativou'}
          </dd>
        </dl>
      </section>

      <Actions u={u} hasSub={hasSub} billing={billing} onChanged={onChanged} onDeleted={onDeleted} />

      <section className="adm-detail-sec">
        <h3>Histórico de administração</h3>
        {log.length ? <LogList entries={log} compact hideUser /> : <p className="adm-dim">Nenhuma ação nesta conta.</p>}
      </section>
    </div>
  );
}

function Mini({ label, value }) {
  return (
    <div className="adm-mini">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

// ---------- Ações na conta ----------
function useAction(onDone) {
  const [state, setState] = useState({ busy: null, msg: null, error: null });
  const run = async (name, fn, okMsg) => {
    setState({ busy: name, msg: null, error: null });
    try {
      const r = await fn();
      setState({ busy: null, msg: typeof okMsg === 'function' ? okMsg(r) : okMsg, error: null });
      onDone?.(r);
      return r;
    } catch (err) {
      setState({ busy: null, msg: null, error: err.message });
    }
  };
  return [state, run];
}

function Actions({ u, hasSub, billing, onChanged, onDeleted }) {
  const [state, run] = useAction(onChanged);
  const [days, setDays] = useState(7);
  const [password, setPassword] = useState(null);
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(null);
  const [typed, setTyped] = useState('');
  const [delState, runDelete] = useAction();

  const ask = (name) => setConfirming(name);
  const cancel = () => setConfirming(null);

  const extend = () =>
    run('trial', () => adminApi.extendTrial(u.id, Number(days)), (r) => `Teste grátis liberado até ${fmtDateTime(r.trial_ends_at)}.`);
  const endTrial = () => (cancel(), run('end', () => adminApi.endTrial(u.id), 'Teste grátis encerrado.'));
  const sync = () => run('sync', () => adminApi.sync(u.id), 'Assinatura relida no Asaas.');
  const reset = async () => {
    cancel();
    const r = await run('password', () => adminApi.resetPassword(u.id), null);
    if (r) {
      setPassword(r.password);
      setCopied(false);
    }
  };
  const remove = async () => {
    const ok = await runDelete('delete', () => adminApi.remove(u.id, typed), null);
    if (ok !== undefined) onDeleted();
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
    } catch {
      /* sem permissão: a senha continua visível para copiar à mão */
    }
  };

  return (
    <section className="adm-detail-sec">
      <h3>Ações</h3>

      <div className="adm-action">
        <div className="adm-action-text">
          <strong>
            <Gift size={18} weight="duotone" aria-hidden="true" /> Dar dias grátis
          </strong>
          <span>Soma ao teste grátis (ou começa agora, se já acabou).</span>
        </div>
        <div className="adm-action-ctrl">
          <div className="adm-seg adm-seg-sm" role="group" aria-label="Dias">
            {[7, 15, 30].map((d) => (
              <button key={d} aria-pressed={Number(days) === d} onClick={() => setDays(d)}>
                {d}
              </button>
            ))}
          </div>
          <label className="adm-days">
            <span className="sr-only">Quantidade de dias</span>
            <input type="number" min="1" max="365" value={days} onChange={(e) => setDays(e.target.value)} />
            <span aria-hidden="true">dias</span>
          </label>
          <button className="adm-btn adm-btn-primary" onClick={extend} disabled={state.busy === 'trial' || !(days >= 1 && days <= 365)}>
            {state.busy === 'trial' ? 'Liberando…' : 'Liberar'}
          </button>
        </div>
      </div>

      {u.access === 'trial' && (
        <div className="adm-action">
          <div className="adm-action-text">
            <strong>
              <StopCircle size={18} weight="duotone" aria-hidden="true" /> Encerrar o teste grátis
            </strong>
            <span>A pessoa passa a ver a tela de assinar.</span>
          </div>
          <ConfirmCtrl active={confirming === 'end'} onAsk={() => ask('end')} onCancel={cancel} onConfirm={endTrial} busy={state.busy === 'end'} label="Encerrar" />
        </div>
      )}

      {billing.enabled && hasSub && (
        <div className="adm-action">
          <div className="adm-action-text">
            <strong>
              <ArrowsClockwise size={18} weight="duotone" aria-hidden="true" /> Reler a assinatura no Asaas
            </strong>
            <span>Para quando um pagamento não apareceu.</span>
          </div>
          <button className="adm-btn" onClick={sync} disabled={state.busy === 'sync'}>
            {state.busy === 'sync' ? 'Lendo…' : 'Sincronizar'}
          </button>
        </div>
      )}

      <div className="adm-action">
        <div className="adm-action-text">
          <strong>
            <Key size={18} weight="duotone" aria-hidden="true" /> Senha provisória
          </strong>
          <span>Para quem esqueceu a senha. A senha atual deixa de funcionar.</span>
        </div>
        <ConfirmCtrl
          active={confirming === 'password'}
          onAsk={() => ask('password')}
          onCancel={cancel}
          onConfirm={reset}
          busy={state.busy === 'password'}
          label="Gerar senha"
        />
      </div>
      {password && (
        <div className="adm-secret">
          <div>
            <span>Nova senha (aparece só agora):</span>
            <code>{password}</code>
          </div>
          <button className="adm-btn" onClick={copy}>
            {copied ? <CheckCircle size={18} weight="fill" aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
            {copied ? 'Copiada' : 'Copiar'}
          </button>
        </div>
      )}

      {(state.msg || state.error) && (
        <p className={state.error ? 'adm-error' : 'adm-ok'} role={state.error ? 'alert' : 'status'}>
          {state.error ? <WarningCircle size={18} weight="fill" aria-hidden="true" /> : <CheckCircle size={18} weight="fill" aria-hidden="true" />}
          {state.error || state.msg}
        </p>
      )}

      <div className="adm-danger">
        <strong>
          <Trash size={18} weight="duotone" aria-hidden="true" /> Excluir a conta
        </strong>
        <p>
          Apaga a conta e todos os lançamentos.{hasSub && u.sub_status !== 'canceled' && ' A assinatura no Asaas é cancelada antes, para não haver novas cobranças.'} Não
          dá para desfazer.
        </p>
        <label className="adm-field">
          <span>
            Para confirmar, digite <strong className="adm-mono">{u.email}</strong>
          </span>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck="false" />
        </label>
        {delState.error && (
          <p className="adm-error" role="alert">
            <WarningCircle size={18} weight="fill" aria-hidden="true" /> {delState.error}
          </p>
        )}
        <button className="adm-btn adm-btn-danger" disabled={typed.trim().toLowerCase() !== u.email || delState.busy} onClick={remove}>
          {delState.busy ? 'Excluindo…' : 'Excluir a conta para sempre'}
        </button>
      </div>
    </section>
  );
}

function ConfirmCtrl({ active, onAsk, onCancel, onConfirm, busy, label }) {
  if (!active)
    return (
      <button className="adm-btn" onClick={onAsk} disabled={busy}>
        {busy ? 'Aguarde…' : label}
      </button>
    );
  return (
    <div className="adm-confirm" role="group" aria-label="Confirmar">
      <span>Tem certeza?</span>
      <button className="adm-btn adm-btn-primary" onClick={onConfirm} autoFocus>
        Sim, {label.toLowerCase()}
      </button>
      <button className="adm-btn adm-btn-ghost" onClick={onCancel}>
        Cancelar
      </button>
    </div>
  );
}

// =====================================================================
//  Registro
// =====================================================================
function LogList({ entries, open, compact, hideUser }) {
  if (!entries.length) return <p className="adm-empty">Nenhuma ação registrada ainda.</p>;
  return (
    <ul className={`adm-log${compact ? ' is-compact' : ''}`}>
      {entries.map((e, i) => (
        <li key={i}>
          <span className="adm-log-when" title={fmtDateTime(e.created_at)}>
            {relTime(e.created_at)}
          </span>
          <span className="adm-log-what">
            {describeAction(e)}
            {!hideUser && e.user_email && (
              <>
                {' · '}
                {open && e.user_id && e.action !== 'user_delete' ? (
                  <button className="adm-cell-link" onClick={() => open(e.user_id)}>
                    {e.user_email}
                  </button>
                ) : (
                  <span className="adm-dim">{e.user_email}</span>
                )}
              </>
            )}
          </span>
          <span className="adm-log-who">{e.admin_email}</span>
        </li>
      ))}
    </ul>
  );
}

function LogView({ rev, open }) {
  const [page, setPage] = useState(1);
  const { data, error, reload } = useLoad(() => adminApi.log(page), [page, rev]);
  return (
    <>
      <PageHead title="Registro" sub="Tudo o que os administradores fizeram nas contas." />
      {error && !data && <ErrorBox message={error} onRetry={reload} />}
      {data && (
        <section className="adm-panel">
          <LogList entries={data.entries} open={open} />
        </section>
      )}
      {data && data.total > data.pageSize && (
        <Pager page={page} pages={Math.ceil(data.total / data.pageSize)} total={data.total} size={data.pageSize} onPage={setPage} />
      )}
    </>
  );
}
