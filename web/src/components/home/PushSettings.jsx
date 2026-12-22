import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { currentSubscription, disablePush, enablePush, iosSupportsPush, isIOS, isStandalone, pushSupported } from '../../lib/push.js';
import { useToast } from '../../hooks/useToast.jsx';
import Icon from '../../nav/Icon.jsx';
import { Toggle } from '../../ui/Field.jsx';
import { Skeleton } from '../../ui/States.jsx';

const TIMEZONES = [
  ['America/Sao_Paulo', 'Brasília (SP, RJ, MG, Sul, GO, DF...)'],
  ['America/Bahia', 'Bahia'],
  ['America/Fortaleza', 'Fortaleza (CE, MA, PI, RN, PB)'],
  ['America/Recife', 'Recife (PE)'],
  ['America/Maceio', 'Maceió (AL, SE)'],
  ['America/Belem', 'Belém (PA, AP)'],
  ['America/Araguaina', 'Tocantins'],
  ['America/Cuiaba', 'Cuiabá (MT)'],
  ['America/Campo_Grande', 'Campo Grande (MS)'],
  ['America/Manaus', 'Manaus (AM, RR, RO)'],
  ['America/Rio_Branco', 'Rio Branco (AC)'],
  ['America/Noronha', 'Fernando de Noronha'],
];
const TYPES = [
  ['notify_bills', 'Conta vencendo', '3 dias antes e no dia'],
  ['notify_reminder', 'Lembrete para lançar o dia', 'Só nos dias de trabalho'],
  ['notify_goal', 'Meta do dia batida', ''],
  ['notify_weekly', 'Resumo da semana', 'Toda segunda-feira'],
];

// Instruções para o iPhone: push só funciona com o app na Tela de Início (iOS 16.4+)
export function IOSInstallHint() {
  if (!isIOS() || isStandalone()) return null;
  if (!iosSupportsPush())
    return <p className="note">Para receber avisos no iPhone, atualize para o iOS 16.4 ou superior.</p>;
  return (
    <div className="note ios-hint">
      <strong>No iPhone, os avisos só funcionam com o app na Tela de Início</strong> (iOS 16.4 ou superior):
      <ol>
        <li>
          Toque em <strong>Compartilhar</strong> (o quadrado com a seta para cima) no Safari.
        </li>
        <li>
          Escolha <strong>Adicionar à Tela de Início</strong> e confirme.
        </li>
        <li>Abra o app pelo ícone novo e ative os avisos por lá.</li>
      </ol>
    </div>
  );
}

// Por que o aparelho não pode receber avisos (ou null se pode)
export function pushBlocker(status) {
  if (status && !status.available) return 'As notificações não estão configuradas no servidor.';
  if (!window.isSecureContext) return 'As notificações precisam de uma conexão segura (HTTPS). No computador, use http://localhost.';
  if (isIOS() && !isStandalone()) return 'ios';
  if (!pushSupported()) return 'Este navegador não suporta notificações.';
  if (Notification.permission === 'denied') return 'As notificações estão bloqueadas para este site. Libere nas configurações do navegador.';
  return null;
}

export default function PushSettings({ hasLaunch, onOpenDaysOff }) {
  const toast = useToast();
  const [status, setStatus] = useState(null);
  const [prefs, setPrefs] = useState(null);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.push
      .status()
      .then((s) => {
        setStatus(s);
        setPrefs(s.prefs);
      })
      .catch((err) => toast('Erro ao carregar avisos: ' + err.message, 'error'));
    currentSubscription().then((s) => setSubscribed(Boolean(s)));
  }, [toast]);

  if (!status || !prefs) return <Skeleton rows={2} />;
  const blocker = pushBlocker(status);
  const set = (k) => (e) => setPrefs((p) => ({ ...p, [k]: e.target.value }));

  const run = async (fn) => {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const enable = () =>
    run(async () => {
      await enablePush(status.publicKey);
      setSubscribed(true);
      toast('Avisos ativados neste aparelho!', 'ok');
    });
  const disable = () =>
    run(async () => {
      await disablePush();
      setSubscribed(false);
      toast('Avisos desativados neste aparelho.', 'ok');
    });
  const save = () =>
    run(async () => {
      setPrefs(await api.push.savePrefs(prefs));
      toast('Preferências salvas!', 'ok');
    });
  const test = () =>
    run(async () => {
      await api.push.test();
      toast('Notificação de teste enviada.', 'ok');
    });

  const flip = (k) => (v) => setPrefs((p) => ({ ...p, [k]: v }));

  return (
    <>
      <section className="tile stack">
        <h2 className="tile-title">Este aparelho</h2>
        {blocker === 'ios' ? <IOSInstallHint /> : blocker && <p className="note">{blocker}</p>}
        {!blocker &&
          (subscribed ? (
            <>
              <p className="ok-text">
                <Icon name="done" size={20} weight="fill" /> Este aparelho recebe avisos.
              </p>
              <div className="actions">
                <button type="button" className="btn ghost" disabled={busy} onClick={disable}>
                  Desativar aqui
                </button>
                <button type="button" className="btn soft" disabled={busy} onClick={test}>
                  Enviar teste
                </button>
              </div>
            </>
          ) : hasLaunch ? (
            <button type="button" className="btn primary block" disabled={busy} onClick={enable}>
              Ativar avisos neste aparelho
            </button>
          ) : (
            <p className="muted">Faça o seu primeiro lançamento para poder ativar os avisos.</p>
          ))}
      </section>

      <section className="tile stack">
        <h2 className="tile-title">O que avisar</h2>
        <Toggle label="Receber notificações" hint="Desligue para parar tudo" checked={prefs.enabled} onChange={flip('enabled')} />
        <fieldset className="plain stack" disabled={!prefs.enabled}>
          {TYPES.map(([k, label, hint]) => (
            <Toggle key={k} label={label} hint={hint} checked={prefs[k]} onChange={flip(k)} />
          ))}
          <div className="field-row">
            <label className="field">
              <span className="field-label">Horário</span>
              <input type="time" value={prefs.send_time} onChange={set('send_time')} />
            </label>
            <label className="field">
              <span className="field-label">Fuso horário</span>
              <select value={prefs.timezone} onChange={set('timezone')}>
                {TIMEZONES.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
                {!TIMEZONES.some(([id]) => id === prefs.timezone) && <option value={prefs.timezone}>{prefs.timezone}</option>}
              </select>
            </label>
          </div>
        </fieldset>
        <p className="muted small">
          No máximo 1 aviso por dia, sem valores em R$. Contas a vencer têm prioridade. Não há lembrete em dia de folga nem se o dia já foi
          lançado.{' '}
          <button type="button" className="link-btn" onClick={onOpenDaysOff}>
            Mudar minhas folgas
          </button>
        </p>
        <button type="button" className="btn primary block" disabled={busy} onClick={save}>
          Salvar preferências
        </button>
      </section>
    </>
  );
}
