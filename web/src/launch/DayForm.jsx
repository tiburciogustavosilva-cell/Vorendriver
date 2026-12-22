import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { fmt, parseISODate, toISODate } from '../lib/format.js';
import { parseNumberBR, toInputBR } from '../lib/money.js';
import { useWords } from '../hooks/useAuth.jsx';
import { useData } from '../data/DataProvider.jsx';
import { Field, MoneyInput, NumberInput, Segmented } from '../ui/Field.jsx';
import Icon from '../nav/Icon.jsx';
import { useDraft } from '../ui/useDraft.js';
import { useConfirm } from '../ui/useConfirm.jsx';
import { DateChoice, dateFromChoice, choiceFromDate, isNetworkError, nextIso, OFFLINE_MSG, SheetActions } from './common.jsx';

const DETAILS_KEY = 'lancar-mais-detalhes';
const blank = () => ({ when: 'hoje', other: '', amount: '', fuel: '', km_total: '', km_empty: '', hours: '' });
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

/** Lançar (ou editar) o dia na Uber: faturamento, combustível e km; horas e km vazio em "mais detalhes". */
export default function DayForm({ editLog, onDone, onRemoved, setFooter }) {
  const confirm = useConfirm();
  const { driver } = useData();
  const w = useWords();
  const [editing, setEditing] = useState(editLog || null);
  const draftKey = editing ? `rascunho-dia-${editing.id}` : 'rascunho-dia';
  const [form, setForm, draft] = useDraft(draftKey, () => (editing ? fromLog(editing) : blank()));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [details, setDetails] = useState(() => localStorage.getItem(DETAILS_KEY) === '1' || Boolean(form.hours || form.km_empty));
  const [found, setFound] = useState(null); // dia já lançado na data escolhida

  const date = dateFromChoice(form.when, form.other);
  const set = (field) => (value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
    setFormError('');
  };

  // Já existe registro nessa data? (procura nos dados carregados e, se precisar, pergunta à API)
  const known = useMemo(() => [...driver.monthLogs, ...driver.recent.logs], [driver.monthLogs, driver.recent.logs]);
  useEffect(() => {
    let alive = true;
    setFound(null);
    if (!date) return;
    const local = known.find((l) => l.date === date && l.id !== editing?.id);
    if (local) return setFound(local);
    api.uber
      .listDays({ start: date, end: nextIso(date) })
      .then((list) => {
        const other = list.find((l) => l.date === date && l.id !== editing?.id);
        if (alive && other) setFound(other);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [date, known, editing?.id]);

  const toggleDetails = () => {
    setDetails((d) => {
      localStorage.setItem(DETAILS_KEY, d ? '0' : '1');
      return !d;
    });
  };

  const switchToEdit = (log) => {
    draft.clear();
    setEditing(log);
    setFound(null);
    setErrors({});
    setFormError('');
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
    if (!date) e.when = 'Escolha a data do dia rodado.';
    else if (date > toISODate(new Date())) e.when = 'Essa data ainda não chegou. Escolha hoje ou um dia que já passou.';
    if (amount == null) e.amount = 'Informe quanto você faturou. Ex.: 250,00';
    else if (Number.isNaN(amount)) e.amount = 'Não entendi o valor. Use só números, ex.: 250,50';
    else if (amount <= 0) e.amount = 'O faturamento precisa ser maior que zero.';
    if (Number.isNaN(fuel)) e.fuel = 'Não entendi o valor. Ex.: 60,00';
    if (Number.isNaN(km)) e.km_total = 'Não entendi o número. Ex.: 180';
    else if (km > 5000) e.km_total = 'Km muito alto. Confira o número.';
    if (Number.isNaN(kmEmpty)) e.km_empty = 'Não entendi o número. Ex.: 40';
    else if (kmEmpty != null && km != null && kmEmpty > km) e.km_empty = `Não pode passar do km rodado (${km} km).`;
    if (Number.isNaN(hours)) e.hours = 'Não entendi o número. Ex.: 8,5';
    else if (hours != null && (hours < 0 || hours > 24)) e.hours = 'As horas do dia vão de 0 a 24.';
    if ((e.km_empty || e.hours) && !details) setDetails(true);
    setErrors(e);
    if (Object.keys(e).length) return null;
    return { date, amount, fuel: fuel || 0, km_total: km, km_empty: kmEmpty, hours };
  };

  const submit = async (ev) => {
    ev?.preventDefault();
    if (busy) return;
    const payload = validate();
    if (!payload) return;
    if (found) return setFormError('Esse dia já foi lançado. Toque em "Editar esse dia" para corrigir os valores.');
    if (!navigator.onLine) return setFormError(OFFLINE_MSG);
    setBusy(true);
    setFormError('');
    try {
      let undo;
      if (editing) {
        const before = toPayload(editing);
        await api.uber.updateDay(editing.id, payload);
        undo = () => api.uber.updateDay(editing.id, before);
      } else {
        const res = await api.uber.createDay(payload);
        undo = () => api.uber.removeDay(res.log.id);
      }
      draft.clear();
      onDone({ title: editing ? 'Dia atualizado!' : 'Dia salvo!', day: payload, date: payload.date, undo });
    } catch (err) {
      if (err.status === 409 && err.data?.dayId) {
        const list = await api.uber.listDays({ start: payload.date, end: nextIso(payload.date) }).catch(() => []);
        setFound(list.find((l) => l.id === err.data.dayId) || { id: err.data.dayId, date: payload.date });
        setFormError(err.message);
      } else setFormError(isNetworkError(err) ? OFFLINE_MSG : err.message);
    } finally {
      setBusy(false);
    }
  };

  // Botão Salvar no rodapé do painel (fica visível com o teclado aberto)
  const submitRef = useRef(submit);
  submitRef.current = submit;

  const remove = async () => {
    const ok = await confirm({
      title: `Excluir o dia ${dm(editing.date)}?`,
      text: `O ganho de ${fmt(editing.revenue)}, o combustível, os km e as horas desse dia saem juntos.`,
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
  const removeRef = useRef(remove);
  removeRef.current = remove;
  useEffect(() => {
    setFooter(
      <SheetActions
        label={editing ? 'Salvar alterações' : 'Salvar dia'}
        busy={busy}
        disabled={Boolean(found)}
        onSave={() => submitRef.current()}
        onDelete={editing ? () => removeRef.current() : null}
      />
    );
  }, [busy, found, editing, setFooter]);

  const hasDraftValues = draft.restored && (form.amount || form.fuel || form.km_total);

  return (
    <form className="launch-form" onSubmit={submit} noValidate>
      {editing && (
        <p className="form-banner info">
          Editando o dia {dm(editing.date)}. Ao salvar, ganho, combustível, km e horas são atualizados juntos.
        </p>
      )}
      {hasDraftValues && (
        <p className="form-banner warn" role="status">
          Este lançamento ainda não foi salvo.{' '}
          <button type="button" className="link-btn" onClick={() => draft.clear(editing ? fromLog(editing) : blank())}>
            Descartar rascunho
          </button>
        </p>
      )}

      <Field label="Data" error={errors.when}>
        {(a) => (
          <DateChoice
            {...a}
            when={form.when}
            other={form.other}
            onWhen={set('when')}
            onOther={set('other')}
          />
        )}
      </Field>

      {found && (
        <div className="form-banner warn" role="status">
          <span>
            Você já lançou {dm(found.date)}
            {found.revenue != null ? `: ${fmt(found.revenue)} de faturamento` : ''}.
          </span>
          <button type="button" className="btn ghost sm" onClick={() => switchToEdit(found)}>
            Editar esse dia
          </button>
        </div>
      )}

      <Field label="Faturamento do dia" error={errors.amount} hint="Valor bruto do app, antes de tirar o combustível.">
        {(a) => <MoneyInput {...a} big value={form.amount} onChange={set('amount')} autoFocus={!editing} />}
      </Field>
      <div className="field-row">
        <Field label="Combustível" error={errors.fuel} hint="Opcional">
          {(a) => <MoneyInput {...a} value={form.fuel} onChange={set('fuel')} />}
        </Field>
        <Field label="Km rodado" error={errors.km_total} hint={`Total, com e ${w.empty}`}>
          {(a) => <NumberInput {...a} value={form.km_total} onChange={set('km_total')} suffix="km" placeholder="0" />}
        </Field>
      </div>

      <button type="button" className="disclosure" aria-expanded={details} onClick={toggleDetails}>
        <Icon name="down" size={18} />
        {details ? 'Esconder horas e' : 'Adicionar horas e'} km {w.empty}
      </button>
      {details && (
        <div className="field-row">
          <Field label="Horas trabalhadas" error={errors.hours}>
            {(a) => <NumberInput {...a} value={form.hours} onChange={set('hours')} suffix="h" placeholder="Ex.: 8,5" />}
          </Field>
          <Field label={`Km ${w.empty}`} error={errors.km_empty}>
            {(a) => <NumberInput {...a} value={form.km_empty} onChange={set('km_empty')} suffix="km" placeholder="0" />}
          </Field>
        </div>
      )}

      {formError && (
        <p className="form-banner error" role="alert">
          {formError}
        </p>
      )}
      <p className="muted small">O faturamento entra em Ganhos ({w.app}) e o combustível em Gastos. Os dois ficam ligados a este dia.</p>
      {/* Enter no teclado também salva */}
      <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
    </form>
  );
}
