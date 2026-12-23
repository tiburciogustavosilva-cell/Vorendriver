import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth.jsx';
import { useBilling } from '../hooks/useBilling.jsx';
import { useToast } from '../hooks/useToast.jsx';
import { useConfirm } from '../ui/useConfirm.jsx';
import { Field } from '../ui/Field.jsx';
import { Skeleton } from '../ui/States.jsx';
import Icon from '../nav/Icon.jsx';
import { fmt, parseISODate } from '../lib/format.js';
import WelcomeLayout from './WelcomeLayout.jsx';

const METHODS = [
  { id: 'PIX', icon: 'pix', label: 'Pix', hint: 'Uma cobrança por mês, paga na hora' },
  { id: 'CREDIT_CARD', icon: 'card', label: 'Cartão de crédito', hint: 'Renova sozinho todo mês' },
];
const methodLabel = (id) => METHODS.find((m) => m.id === id)?.label || 'Pix';

const dayMonth = (iso) => parseISODate(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const dayMonthTs = (ts) => new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

// 000.000.000-00, ou 00.000.000/0000-00 quando passa de 11 dígitos (MEI com CNPJ)
function maskDoc(value) {
  const d = value.replace(/\D/g, '').slice(0, 14);
  if (d.length <= 11)
    return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
  return d
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
}

const isLive = (sub) => Boolean(sub) && !['none', 'canceled'].includes(sub.status);

/**
 * Assinar, pagar a cobrança aberta ou trocar entre Pix e cartão.
 * O pagamento acontece na página do Asaas: o app nunca vê os dados do cartão.
 */
export function SubscribeForm() {
  const { billing, checkout, reload } = useBilling();
  const { subscription: sub, access, price } = billing;
  const live = isLive(sub);
  const [method, setMethod] = useState(sub?.billingType || 'PIX');
  const [name, setName] = useState('');
  const [doc, setDoc] = useState('');
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  // Cobrança para pagar agora: Pix, a primeira do cartão, ou uma que venceu (o cartão recusou)
  const payable = live && sub.invoiceUrl && (sub.billingType !== 'CREDIT_CARD' || sub.invoiceOverdue || !sub.paidUntil || access.status !== 'active');
  const other = METHODS.find((m) => m.id !== sub?.billingType) || METHODS[0];

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setInfo('');
    try {
      await checkout(sub ? { billingType: method } : { billingType: method, name: name.trim(), cpfCnpj: doc });
      setChanging(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const checkPaid = async () => {
    setBusy(true);
    setInfo('');
    const b = await reload(true);
    setBusy(false);
    if (b?.subscription?.invoiceUrl === sub.invoiceUrl)
      setInfo('Ainda não chegou a confirmação. O Pix costuma levar alguns segundos e o cartão até 1 minuto. Tente de novo daqui a pouco.');
  };

  if (live && !changing) {
    return (
      <div className="stack">
        {!sub.invoiceUrl && !sub.paidUntil && (
          <>
            <p className="form-banner info" role="status">
              Preparando a sua cobrança no Asaas. Leva alguns segundos.
            </p>
            <button type="button" className="btn primary xl block" disabled={busy} onClick={() => reload(true)}>
              Atualizar
            </button>
          </>
        )}
        {payable && (
          <>
            <p className={`form-banner ${sub.invoiceOverdue ? 'warn' : 'info'}`}>
              <span>
                {fmt(price)} no {methodLabel(sub.billingType)}, {sub.invoiceOverdue ? 'venceu' : 'vence'} em {dayMonth(sub.invoiceDueDate)}
              </span>
            </p>
            <a className="btn primary xl block" href={sub.invoiceUrl} target="_blank" rel="noopener noreferrer">
              <Icon name={sub.billingType === 'CREDIT_CARD' ? 'card' : 'pix'} size={22} />
              Pagar {fmt(price)}
            </a>
            <button type="button" className="btn ghost block" disabled={busy} onClick={checkPaid}>
              {busy ? 'Conferindo…' : 'Já paguei'}
            </button>
            {info && (
              <p className="form-banner warn" role="status">
                {info}
              </p>
            )}
          </>
        )}
        <p className="auth-switch">
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setMethod(other.id);
              setChanging(true);
            }}
          >
            Pagar com {other.label.toLowerCase()}
          </button>
        </p>
      </div>
    );
  }

  return (
    <form className="stack" onSubmit={submit}>
      <fieldset className="field">
        <legend>Como prefere pagar?</legend>
        <div className="pay-methods" role="radiogroup" aria-label="Forma de pagamento">
          {METHODS.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={method === m.id}
              className={`chip ${method === m.id ? 'on' : ''}`}
              onClick={() => setMethod(m.id)}
            >
              <Icon name={m.icon} size={26} weight="duotone" />
              <span>
                <strong>{m.label}</strong>
                <small>{m.hint}</small>
              </span>
            </button>
          ))}
        </div>
      </fieldset>
      {!sub && (
        <>
          <Field label="Nome completo">
            {(a) => <input {...a} required minLength={3} maxLength={100} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
          <Field label="CPF" hint="O Asaas pede o CPF para emitir a cobrança. Ele não fica salvo no app.">
            {(a) => (
              <input
                {...a}
                required
                inputMode="numeric"
                autoComplete="off"
                placeholder="000.000.000-00"
                value={doc}
                onChange={(e) => setDoc(maskDoc(e.target.value))}
              />
            )}
          </Field>
        </>
      )}
      {error && (
        <p className="form-banner error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn primary xl block" disabled={busy}>
        {busy ? 'Preparando…' : live ? `Trocar para ${methodLabel(method).toLowerCase()}` : 'Continuar para o pagamento'}
      </button>
      {changing ? (
        <p className="auth-switch">
          <button type="button" className="link-btn" onClick={() => setChanging(false)}>
            Voltar
          </button>
        </p>
      ) : (
        <p className="small muted pay-note">
          <Icon name="lock" size={16} /> Pagamento seguro pelo Asaas. Cancele quando quiser em Mais &gt; Assinatura.
        </p>
      )}
    </form>
  );
}

/** Tela no lugar do app quando o teste grátis acaba ou a assinatura vence. Os dados continuam guardados. */
export default function Paywall() {
  const { logout } = useAuth();
  const { billing, reload } = useBilling();

  // Ao voltar da página de pagamento, confere se já pagou
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && reload(true);
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [reload]);

  const expired = billing.access.reason === 'expired';
  return (
    <WelcomeLayout mascot="/mascote-grande.webp">
      <img className="auth-logo" src="/logo.svg" alt="Voren Driver" />
      <h1 className="auth-title">{expired ? 'Sua assinatura venceu' : 'Seu teste grátis acabou'}</h1>
      <p className="auth-lead">
        Continue com a meta do dia, as contas e os relatórios por <strong>{fmt(billing.price)} por mês</strong>. Tudo o que você lançou continua guardado.
      </p>
      <SubscribeForm />
      <p className="auth-switch">
        <button type="button" className="link-btn" onClick={logout}>
          Sair
        </button>
      </p>
    </WelcomeLayout>
  );
}

/** Mais > Assinatura: situação, pagar, trocar a forma de pagamento e cancelar. */
export function SubscriptionSettings() {
  const { billing, reload, cancel } = useBilling();
  const confirm = useConfirm();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    reload();
  }, [reload]);

  if (!billing) return <Skeleton rows={2} tall />;
  const { access, subscription: sub, price } = billing;

  if (!billing.enabled)
    return (
      <section className="tile stack">
        <h2 className="tile-title">Assinatura</h2>
        <p className="muted">Os pagamentos ainda não estão ligados. Por enquanto, o app está liberado.</p>
      </section>
    );

  const live = isLive(sub);
  const card = sub?.billingType === 'CREDIT_CARD';

  const doCancel = async () => {
    const until = sub.paidUntil ? ` Você continua usando até ${dayMonth(sub.paidUntil)}.` : '';
    if (!(await confirm({ title: 'Cancelar a assinatura?', text: `Não haverá novas cobranças.${until}`, action: 'Cancelar assinatura' }))) return;
    setBusy(true);
    try {
      await cancel();
      toast('Assinatura cancelada.');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  let title, text;
  if (access.status === 'trial') {
    title = 'Teste grátis';
    text = `Vai até ${dayMonthTs(access.trialEndsAt)} (${access.daysLeft === 1 ? 'falta 1 dia' : `faltam ${access.daysLeft} dias`}). Depois, ${fmt(price)} por mês.`;
    if (live) text += ` A primeira cobrança vence em ${dayMonth(sub.invoiceDueDate || access.trialEndsAt.slice(0, 10))}.`;
  } else if (live) {
    title = 'Assinatura ativa';
    text = `${fmt(price)} por mês no ${methodLabel(sub.billingType).toLowerCase()}. Próxima cobrança em ${dayMonth(sub.paidUntil)}${card ? ', automática' : ''}.`;
  } else {
    title = 'Assinatura cancelada';
    text = `Sem novas cobranças. Você continua usando até ${dayMonth(access.paidUntil)}.`;
  }

  return (
    <>
      <section className="tile stack">
        <div>
          <h2 className="tile-title">
            {title}
            {access.status === 'active' && live && <span className="tag">Em dia</span>}
          </h2>
          <p className="muted">{text}</p>
        </div>
        {access.late && (
          <p className="form-banner warn" role="alert">
            A cobrança venceu em {dayMonth(access.paidUntil)}. Pague até {dayMonth(access.graceUntil)} para não perder o acesso.
          </p>
        )}
      </section>
      <section className="tile stack">
        {!live && <h2 className="tile-title">{access.status === 'trial' ? 'Assinar agora' : 'Assinar de novo'}</h2>}
        <SubscribeForm />
      </section>
      {live && (
        <button type="button" className="btn ghost block" disabled={busy} onClick={doCancel}>
          Cancelar assinatura
        </button>
      )}
    </>
  );
}
