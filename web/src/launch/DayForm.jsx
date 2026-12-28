import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { fmt, parseISODate } from '../lib/format.js';
import { parseNumberBR, toInputBR } from '../lib/money.js';
import { usualValues } from '../lib/quick.js';
import { parseSpeech } from '../lib/voice.js';
import { useWords } from '../hooks/useAuth.jsx';
import { useData } from '../data/DataProvider.jsx';
import { GoalRoad } from '../screens/Home.jsx';
import { MoneyInput, NumberInput } from '../ui/Field.jsx';
import { applyKey, padInput, TOUCH } from '../ui/NumPad.jsx';
import Icon from '../nav/Icon.jsx';
import { useDraft } from '../ui/useDraft.js';
import { useConfirm } from '../ui/useConfirm.jsx';
import { speechSupported, useSpeech } from '../ui/useSpeech.js';
import {
  choiceFromDate, dateFromChoice, DatePill, focusFirstError, isNetworkError, keepChoice, nextIso, OFFLINE_MSG, restoreDraftDate, startChoice, useFormFooter,
} from './common.jsx';

const DETAILS_KEY = 'lancar-mais-detalhes';
const VOICE_KEY = 'voz-avisada';
// Mantém a data do último lançamento, menos se esse dia já foi lançado (abriria somando nele sem querer)
const startDay = (logs) => {
  const choice = startChoice();
  return logs.some((l) => l.date === choice.other) ? { when: 'hoje', other: '' } : choice;
};
const VALUES = ['amount', 'fuel', 'km_total', 'km_empty', 'hours'];
const blank = (logs) => ({ ...startDay(logs), amount: '', fuel: '', km_total: '', km_empty: '', hours: '' });
const dm = (iso) => parseISODate(iso).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });

function fromLog(log) {
  const { when, other } = choiceFromDate(log.date);
  return {
    when,
    other,
    amount: toInputBR(log.revenue),
    fuel: Number(log.fuel) ? toInputBR(log.fuel) : '',
    km_total: log.km_total != null ? toInputBR(log.km_total, 1) : '',
    km_empty: log.km_empty != null ? toInputBR(log.km_empty, 1) : '',
    hours: log.hours != null ? toInputBR(log.hours, 2) : '',
  };
}

const toPayload = (log) => ({
  date: log.date,
  amount: Number(log.revenue),
  fuel: Number(log.fuel) || 0,
  km_total: log.km_total ?? null,
  km_empty: log.km_empty ?? null,
  hours: log.hours ?? null,
});

const findDay = (date) =>
  api.uber.listDays({ start: date, end: nextIso(date) }).then((list) => list.find((l) => l.date === date) || null);

const plus = (a, b) => (a == null && b == null ? null : Math.round(((Number(a) || 0) + (b || 0)) * 100) / 100);
// O que já estava lançado + o que a pessoa digitou agora
const addTo = (before, now) => ({
  date: before.date,
  amount: plus(before.amount, now.amount),
  fuel: plus(before.fuel, now.fuel) || 0,
  km_total: plus(before.km_total, now.km_total),
  km_empty: plus(before.km_empty, now.km_empty),
  hours: plus(before.hours, now.hours),
});

// Traz o aviso para a parte visível do painel quando ele aparece
const reveal = (el) => el?.scrollIntoView({ block: 'nearest' });

/** Linha de um campo: nome, valores de costume (um toque preenche) e o número. */
function QuickRow({ id, label, icon, error, active, usual = [], format, value, onPick, children }) {
  return (
    <div className={`quick-row ${active ? 'active' : ''} ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>
        <Icon name={icon} size={20} />
        {label}
      </label>
      {usual.length > 0 && (
        <span className="usual">
          {usual.map((v) => {
            const on = parseNumberBR(value) === v;
            return (
              <button key={v} type="button" className={on ? 'on' : ''} aria-pressed={on} aria-label={`${label}: ${format(v)}`} onClick={() => onPick(on ? '' : String(v))}>
                {v}
              </button>
            );
          })}
        </span>
      )}
      {children}
      {error && (
        <p className="field-error" id={`${id}-erro`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** A meta de hoje andando enquanto a pessoa digita. */
function GoalPreview({ goal, revenue }) {
  if (goal.todayOff) return <p className="quick-goal">{goal.todaySkipped ? 'Hoje está sem meta.' : 'Hoje é folga, sem meta.'}</p>;
  const left = goal.meta - revenue;
  const hit = revenue > 0 && left <= 0.005;
  return (
    <div className={`quick-goal ${hit ? 'hit' : ''}`}>
      <GoalRoad value={revenue} meta={goal.meta} min={goal.levels.min} />
      <p>{revenue <= 0 ? `Meta de hoje: ${fmt(goal.meta)}` : hit ? `Meta batida! Passou ${fmt(-left)}` : `Faltam ${fmt(left)} para a meta`}</p>
    </div>
  );
}

/**
 * Meu dia: um número e pronto. O mesmo formulário lança, soma ao que o dia já tem e corrige (editLog).
 * Só o valor é obrigatório; combustível, km e o resto são opcionais.
 */
export default function DayForm({ editLog, onDone, onRemoved, setFooter }) {
  const confirm = useConfirm();
  const { driver, goal, todayIso } = useData();
  const w = useWords();
  const uid = useId();
  const formRef = useRef();
  const [editing, setEditing] = useState(editLog || null);
  const draftKey = editing ? `rascunho-dia-${editing.id}` : 'rascunho-dia';
  const [form, setForm, draft] = useDraft(draftKey, () => (editing ? fromLog(editing) : blank(driver.recent.logs)), restoreDraftDate);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState('amount'); // campo que recebe o teclado do app
  const [details, setDetails] = useState(() => localStorage.getItem(DETAILS_KEY) === '1' || Boolean(form.hours || form.km_empty));
  const [remote, setRemote] = useState(null); // dia já lançado que não estava nos dados carregados
  const [voiceNote, setVoiceNote] = useState(null); // 'aviso' (primeiro uso) ou { text, ok }

  const date = dateFromChoice(form.when, form.other);
  const dayName = { hoje: 'hoje', ontem: 'ontem' }[form.when] || (date ? `em ${dm(date)}` : 'nesse dia');
  const set = (field) => (value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
    setFormError('');
  };

  // Já existe registro nessa data? Então o que for digitado soma a ele.
  // (procura nos dados carregados e, se precisar, pergunta à API)
  const known = useMemo(() => [...driver.monthLogs, ...driver.recent.logs], [driver.monthLogs, driver.recent.logs]);
  const sameDate = (l) => l && l.date === date && l.id !== editing?.id;
  const local = known.find(sameDate);
  const found = local || (sameDate(remote) ? remote : null);
  const hasLocal = Boolean(local);
  const adding = Boolean(found) && !editing;
  useEffect(() => {
    if (!date || hasLocal) return;
    let alive = true;
    findDay(date)
      .then((log) => alive && setRemote(log))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [date, hasLocal]);

  const toggleDetails = () => {
    localStorage.setItem(DETAILS_KEY, details ? '0' : '1');
    setDetails(!details);
  };

  const switchToEdit = (log) => {
    draft.clear();
    setEditing(log);
    setErrors({});
    setFormError('');
    setActive('amount');
  };
  // Ao trocar para edição, carrega os valores daquele dia
  useEffect(() => {
    // (sem virar rascunho: só os valores salvos daquele dia)
    if (editing && !draft.restored) draft.clear(fromLog(editing));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing?.id]);

  const validate = () => {
    const e = {};
    const amount = parseNumberBR(form.amount);
    const fuel = parseNumberBR(form.fuel);
    const km = parseNumberBR(form.km_total);
    const kmEmpty = parseNumberBR(form.km_empty);
    const hours = parseNumberBR(form.hours);
    // Ao somar, os limites valem para o total do dia
    const total = addTo(adding ? toPayload(found) : { date }, { km_total: km, km_empty: kmEmpty, hours });
    if (!date) e.when = 'Escolha a data do dia rodado.';
    else if (date > todayIso) e.when = 'Essa data ainda não chegou. Escolha hoje ou um dia que já passou.';
    if (adding && VALUES.every((f) => !form[f])) e.amount = 'Digite o que quer somar ao dia.';
    else if (amount == null && !adding) e.amount = 'Digite quanto você fez. Ex.: 250';
    else if (Number.isNaN(amount)) e.amount = 'Não entendi o valor. Use só números, ex.: 250,50';
    else if (amount != null && amount <= 0) e.amount = adding ? 'Deixe vazio se não quiser somar ao faturamento.' : 'O valor precisa ser maior que zero.';
    if (Number.isNaN(fuel)) e.fuel = 'Não entendi o valor. Ex.: 60,00';
    if (Number.isNaN(km)) e.km_total = 'Não entendi o número. Ex.: 180';
    else if (total.km_total > 5000) e.km_total = 'Km muito alto. Confira o número.';
    if (Number.isNaN(kmEmpty)) e.km_empty = 'Não entendi o número. Ex.: 40';
    else if (total.km_empty != null && total.km_total != null && total.km_empty > total.km_total)
      e.km_empty = `Não pode passar do km rodado (${total.km_total} km).`;
    if (Number.isNaN(hours)) e.hours = 'Não entendi o número. Ex.: 8,5';
    else if (total.hours > 24) e.hours = 'As horas do dia vão de 0 a 24.';
    if ((e.km_empty || e.hours) && !details) setDetails(true);
    setErrors(e);
    if (Object.keys(e).length) {
      setActive(VALUES.find((f) => e[f]) || null);
      focusFirstError(formRef);
      return null;
    }
    return { date, amount, fuel: fuel || 0, km_total: km, km_empty: kmEmpty, hours };
  };

  const submit = async (ev) => {
    ev?.preventDefault();
    if (busy) return;
    const payload = validate();
    if (!payload) return;
    if (editing && found) return setFormError('Já existe outro lançamento nessa data. Escolha outra data ou corrija aquele dia.');
    if (!navigator.onLine) return setFormError(OFFLINE_MSG);
    setBusy(true);
    setFormError('');
    try {
      let undo;
      let day = payload;
      // Ao somar, lê o dia de novo: ele pode ter mudado em outro aparelho
      const current = adding ? await findDay(date) : null;
      if (adding && !current && payload.amount == null) {
        setFormError('Esse dia não está mais lançado. Digite quanto você fez.');
        return;
      }
      if (current) {
        const before = toPayload(current);
        day = addTo(before, payload);
        await api.uber.updateDay(current.id, day);
        undo = () => api.uber.updateDay(current.id, before);
      } else if (editing) {
        const before = toPayload(editing);
        await api.uber.updateDay(editing.id, payload);
        undo = () => api.uber.updateDay(editing.id, before);
      } else {
        const res = await api.uber.createDay(payload);
        undo = () => api.uber.removeDay(res.log.id);
      }
      if (!editing) keepChoice(form);
      draft.clear();
      onDone({ title: current ? 'Somado ao dia!' : editing ? 'Dia atualizado!' : 'Dia salvo!', day, date, undo });
    } catch (err) {
      if (err.status === 409 && err.data?.dayId) {
        setRemote(await findDay(date).catch(() => null));
        setFormError(editing ? err.message : 'Esse dia já tinha um lançamento. Confira o total e salve para somar.');
      } else setFormError(isNetworkError(err) ? OFFLINE_MSG : err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: `Excluir o dia ${dm(editing.date)}?`,
      text: `O ganho de ${fmt(editing.revenue)}, ${w.theFuel}, os km e as horas desse dia saem juntos.`,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api.uber.removeDay(editing.id);
      draft.clear();
      onRemoved('Dia excluído.');
    } catch (err) {
      setFormError('Não deu para excluir: ' + err.message);
      setBusy(false);
    }
  };

  // "Não rodei": o dia conta como folga
  const skipped = Boolean(date && driver.stats?.skipped?.includes(date));
  const toggleSkip = async () => {
    if (busy) return;
    if (!navigator.onLine) return setFormError('Sem internet: não deu para anotar. Tente de novo quando a conexão voltar.');
    setBusy(true);
    setFormError('');
    const mark = () => api.uber.skipDay(date);
    const unmark = () => api.uber.unskipDay(date);
    try {
      await (skipped ? unmark() : mark());
      draft.clear();
      onDone({
        plain: true,
        title: skipped ? 'Pronto, o dia voltou a contar.' : `Anotado: você não rodou ${dayName}.`,
        date,
        undo: skipped ? mark : unmark,
      });
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  // Voz: só preenche; quem confere e salva é a pessoa
  const speech = useSpeech((text) => {
    const said = parseSpeech(text);
    if (!said) return setVoiceNote({ text });
    const { when, ...numbers } = said;
    setForm((f) => ({
      ...f,
      ...Object.fromEntries(Object.entries(numbers).map(([k, v]) => [k, toInputBR(v)])),
      ...(when && !editing ? { when, other: '' } : {}),
    }));
    if (numbers.hours != null || numbers.km_empty != null) setDetails(true);
    setErrors({});
    setFormError('');
    setVoiceNote({ text, ok: true });
    formRef.current?.scrollIntoView({ block: 'start' }); // a frase pode ter mudado até a data
  });
  const listen = () => {
    setVoiceNote(null);
    speech.start();
  };
  const onMic = () => {
    if (speech.listening) speech.stop();
    else if (localStorage.getItem(VOICE_KEY)) listen();
    else setVoiceNote('aviso');
  };

  useFormFooter({
    setFooter,
    pad: active != null,
    label: editing ? 'Salvar alterações' : adding ? 'Somar ao dia' : 'Salvar dia',
    busy,
    onKey: (key) => set(active)(applyKey(form[active], key)),
    onSave: submit,
    onDelete: editing ? remove : null,
  });

  const amount = parseNumberBR(form.amount) || 0;
  const fuelName = (editing || found)?.fuel_category || w.fuel; // um dia antigo continua com a energia da época
  const empty = VALUES.every((f) => !form[f]);
  const usual = useMemo(
    () => ({ fuel: usualValues(driver.recent.logs.filter((l) => l.fuel_category === w.fuel), 'fuel', w.electric ? 1 : 10), km_total: usualValues(driver.recent.logs, 'km_total') }),
    [driver.recent.logs, w]
  );
  const input = (name) => ({
    id: `${uid}-${name}`,
    value: form[name],
    onChange: set(name),
    onFocus: () => setActive(name),
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${uid}-${name}-erro` : undefined,
    ...padInput,
  });
  const row = (name) => ({
    id: `${uid}-${name}`,
    error: errors[name],
    active: active === name,
    value: form[name],
    onPick: (v) => {
      set(name)(v);
      setActive(name);
    },
  });

  return (
    <form className="launch-form quick" onSubmit={submit} noValidate ref={formRef}>
      <DatePill key={editing?.id || 'novo'} when={form.when} other={form.other} onWhen={set('when')} onOther={set('other')} error={errors.when} />

      {draft.restored && !empty && (
        <p className="form-banner warn" role="status">
          Este lançamento ainda não foi salvo.{' '}
          <button type="button" className="link-btn" onClick={() => draft.clear(editing ? fromLog(editing) : blank(driver.recent.logs))}>
            Descartar rascunho
          </button>
        </p>
      )}
      {adding && (
        <div className="form-banner info" role="status">
          <span>
            Já lançado: <strong>{fmt(found.revenue)}</strong>
            {amount > 0 && (
              <>
                <br />
                Total fica <strong>{fmt(Number(found.revenue) + amount)}</strong>
              </>
            )}
          </span>
          <button type="button" className="link-btn" onClick={() => switchToEdit(found)}>
            Corrigir valores
          </button>
        </div>
      )}
      {skipped && !adding && !editing && (
        <div className="form-banner info" role="status">
          <span>Você anotou que não rodou {dayName}. Lançar um valor desfaz isso.</span>
          <button type="button" className="link-btn" disabled={busy} onClick={toggleSkip}>
            Desmarcar
          </button>
        </div>
      )}

      <div className={`quick-amount ${active === 'amount' ? 'active' : ''} ${errors.amount ? 'has-error' : ''}`}>
        <label htmlFor={`${uid}-amount`}>{adding ? 'Quanto quer somar?' : 'Quanto você fez?'}</label>
        <div className="quick-amount-line">
          <MoneyInput {...input('amount')} big placeholder="0" autoFocus />
          {speechSupported && (
            <button
              type="button"
              className={`mic ${speech.listening ? 'on' : ''}`}
              aria-pressed={speech.listening}
              aria-label={speech.listening ? 'Parar de ouvir' : 'Lançar por voz'}
              onClick={onMic}
            >
              <Icon name="mic" size={26} weight={speech.listening ? 'fill' : 'regular'} />
            </button>
          )}
        </div>
        {errors.amount && (
          <p className="field-error" id={`${uid}-amount-erro`} role="alert">
            {errors.amount}
          </p>
        )}
      </div>

      {voiceNote === 'aviso' ? (
        <div className="form-banner info voice" ref={reveal}>
          <span>Fale assim: “fiz 280, 60 de {w.fuel.toLowerCase()}, 150 km”. Para entender, o navegador pode enviar o áudio ao Google ou à Apple.</span>
          <button
            type="button"
            className="btn primary sm"
            onClick={() => {
              localStorage.setItem(VOICE_KEY, '1');
              listen();
            }}
          >
            Entendi, falar
          </button>
        </div>
      ) : speech.listening ? (
        <p className="quick-voice" aria-live="polite">
          <strong>Ouvindo…</strong> {speech.heard || `Ex.: fiz 280, 60 de ${w.fuel.toLowerCase()}, 150 km`}
        </p>
      ) : speech.error ? (
        <p className="quick-voice" role="status">
          {speech.error}
        </p>
      ) : voiceNote ? (
        <p className={`quick-voice ${voiceNote.ok ? 'ok' : ''}`} role="status">
          {voiceNote.ok
            ? `Entendi “${voiceNote.text}”. Confira e salve.`
            : `Ouvi “${voiceNote.text}”, mas sem nenhum valor. Tente: “fiz 280, 60 de ${w.fuel.toLowerCase()}”.`}
        </p>
      ) : null}
      {date === todayIso && goal && voiceNote !== 'aviso' && !speech.listening && (
        <GoalPreview goal={goal} revenue={goal.todayRevenue - (editing?.date === todayIso ? Number(editing.revenue) : 0) + amount} />
      )}

      <div className="quick-rows">
        <QuickRow {...row('fuel')} label={fuelName} icon={w.icon(fuelName)} usual={usual.fuel} format={fmt}>
          <MoneyInput {...input('fuel')} placeholder="0" />
        </QuickRow>
        <QuickRow {...row('km_total')} label="Km rodado" icon="path" usual={usual.km_total} format={(v) => `${v} km`}>
          <NumberInput {...input('km_total')} suffix="km" placeholder="0" />
        </QuickRow>
        {details && (
          <>
            <QuickRow {...row('km_empty')} label={`Km ${w.empty}`} icon="user">
              <NumberInput {...input('km_empty')} suffix="km" placeholder="0" />
            </QuickRow>
            <QuickRow {...row('hours')} label="Horas trabalhadas" icon="clock">
              <NumberInput {...input('hours')} suffix="h" placeholder="0" />
            </QuickRow>
          </>
        )}
      </div>

      <div className="quick-more">
        <button type="button" className="disclosure" aria-expanded={details} onClick={toggleDetails}>
          <Icon name="down" size={18} />
          {details ? 'Menos detalhes' : 'Mais detalhes'}
        </button>
        {!editing && !adding && !skipped && empty && date && date <= todayIso && (
          <button type="button" className="btn ghost sm" disabled={busy} onClick={toggleSkip}>
            Não rodei {form.when === 'outra' ? 'nesse dia' : dayName}
          </button>
        )}
        {editing && TOUCH && active != null && (
          <button type="button" className="btn ghost sm danger-text" disabled={busy} onClick={remove}>
            <Icon name="trash" size={18} />
            Excluir dia
          </button>
        )}
      </div>

      {formError && (
        <p className="form-banner error" role="alert">
          {formError}
        </p>
      )}
      {/* Enter no teclado também salva */}
      <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
    </form>
  );
}
