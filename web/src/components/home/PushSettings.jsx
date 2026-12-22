import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { WEEKDAYS } from '../../lib/driver.js';
import { currentSubscription, disablePush, enablePush, iosSupportsPush, isIOS, isStandalone, pushSupported } from '../../lib/push.js';
import { useToast } from '../../hooks/useToast.jsx';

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
  ['notify_bills', 'Conta vencendo (3 dias antes e no dia)'],
  ['notify_reminder', 'Lembrete para lançar o dia'],
  ['notify_goal', 'Meta do dia batida'],
  ['notify_weekly', 'Resumo da semana (segunda-feira)'],
];

// Instruções para o iPhone: push só funciona com o app na Tela de Início (iOS 16.4+)
export function IOSInstallHint() {
  if (!isIOS() || isStandalone()) return null;
  if (!iosSupportsPush())
    return <p className="goal-alt">Para receber avisos no iPhone, atualize para o iOS 16.4 ou superior.</p>;
  return (
    <div className="goal-alt ios-hint">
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

export default function PushSettings({ settings, onSettingsSaved, hasLaunch, onDeviceChange }) {
  const toast = useToast();
  const [status, setStatus] = useState(null);
  const [prefs, setPrefs] = useState(null);
  const [subscribed, setSubscribed] = useState(false);
  const [daysOff, setDaysOff] = useState(settings.days_off || []);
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
  useEffect(() => setDaysOff(settings.days_off || []), [settings.days_off]);

  if (!status || !prefs) return <p className="muted small">Carregando…</p>;
  const blocker = pushBlocker(status);
  const set = (k) => (e) => setPrefs((p) => ({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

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
      onDeviceChange?.(true);
      toast('Avisos ativados neste aparelho!', 'ok');
    });
  const disable = () =>
    run(async () => {
      await disablePush();
      setSubscribed(false);
      onDeviceChange?.(false);
      toast('Avisos desativados neste aparelho.', 'ok');
    });
  const save = () =>
    run(async () => {
      setPrefs(await api.push.savePrefs(prefs));
      if (daysOff.join() !== (settings.days_off || []).join()) onSettingsSaved(await api.settings.save({ ...settings, days_off: daysOff }));
      toast('Preferências salvas!', 'ok');
    });
  const test = () =>
    run(async () => {
      await api.push.test();
      toast('Notificação de teste enviada.', 'ok');
    });

  return (
    <div className="push-settings">
      {blocker === 'ios' ? <IOSInstallHint /> : blocker && <p className="goal-alt">{blocker}</p>}

      {!blocker && (
        <div className="actions push-device">
          {subscribed ? (
            <>
              <span className="positive small">✓ Este aparelho recebe avisos.</span>
              <button className="btn ghost" disabled={busy} onClick={test}>
                Enviar teste
              </button>
              <button className="btn ghost" disabled={busy} onClick={disable}>
                Desativar neste aparelho
              </button>
            </>
          ) : hasLaunch ? (
            <button className="btn primary" disabled={busy} onClick={enable}>
              Ativar avisos neste aparelho
            </button>
          ) : (
            <span className="muted small">Faça o seu primeiro lançamento para poder ativar os avisos.</span>
          )}
        </div>
      )}

      <div className="settings-block">
        <label className="check">
          <input type="checkbox" checked={prefs.enabled} onChange={set('enabled')} />
          <strong>Receber notificações</strong> (desmarque para desativar tudo)
        </label>
      </div>
      <fieldset className="plain" disabled={!prefs.enabled}>
        <div className="row">
          <label>
            Horário
            <input type="time" value={prefs.send_time} onChange={set('send_time')} />
          </label>
          <label className="grow">
            Fuso horário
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
        <div className="settings-block">
          {TYPES.map(([k, label]) => (
            <label key={k} className="check">
              <input type="checkbox" checked={prefs[k]} onChange={set(k)} />
              {label}
            </label>
          ))}
        </div>
        <div className="settings-block">
          <h4>Folgas (sem lembrete nesses dias)</h4>
          <div className="weekday-picks">
            {WEEKDAYS.map((name, d) => (
              <label key={d} className={daysOff.includes(d) ? 'on' : ''}>
                <input
                  type="checkbox"
                  checked={daysOff.includes(d)}
                  onChange={() => setDaysOff((x) => (x.includes(d) ? x.filter((v) => v !== d) : [...x, d]))}
                />
                {name}
              </label>
            ))}
          </div>
          <p className="muted small">As folgas são as mesmas usadas na meta.</p>
        </div>
      </fieldset>
      <p className="muted small">
        No máximo 1 aviso por dia, com prioridade para contas a vencer. Sem lembrete em folga ou se o dia já foi lançado. As notificações
        não mostram valores em R$.
      </p>
      <div className="actions">
        <button className="btn primary" disabled={busy || daysOff.length > 6} onClick={save}>
          Salvar preferências
        </button>
      </div>
    </div>
  );
}
