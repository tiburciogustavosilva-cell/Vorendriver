import { useId, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { parseISODate } from '../lib/format.js';
import { parseNumberBR } from '../lib/money.js';
import { useData } from '../data/DataProvider.jsx';
import { MoneyInput } from '../ui/Field.jsx';
import { applyKey, padInput } from '../ui/NumPad.jsx';
import { EmptyState, Skeleton } from '../ui/States.jsx';
import { focusFirstError, isNetworkError, useFormFooter } from './common.jsx';

const dayLabel = (iso) => {
  const d = parseISODate(iso);
  return [d.toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', ''), d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })];
};

/** Colocar em dia: os dias sem lançamento da semana, com um valor ou "Não rodei" em cada um, e um Salvar só. */
export default function CatchUp(props) {
  const { goal, pending } = useData();
  const first = useRef(null); // a lista de quando abriu: não some enquanto a pessoa preenche
  if (goal && !first.current) first.current = pending;
  if (!first.current) return <Skeleton rows={3} />;
  if (!first.current.length) return <EmptyState title="Tudo em dia" text="Não falta nenhum dia de trabalho da última semana." />;
  return <CatchUpForm {...props} days={first.current} />;
}

function CatchUpForm({ days: pending, onDone, setFooter }) {
  const { refresh } = useData();
  const uid = useId();
  const formRef = useRef();
  const [days, setDays] = useState(pending); // os que ainda faltam salvar
  const [values, setValues] = useState({}); // data → texto, ou false = "Não rodei"
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [active, setActive] = useState(pending[0]);
  const [busy, setBusy] = useState(false);
  const undos = useRef([]);
  const saved = useRef(0);

  const set = (iso, value) => {
    setValues((v) => ({ ...v, [iso]: value }));
    setErrors((e) => ({ ...e, [iso]: undefined }));
    setFormError('');
  };
  const toggleSkip = (iso) => {
    const skip = values[iso] !== false;
    set(iso, skip ? false : '');
    // segue para o próximo dia vazio ou, sem nenhum, para um que tenha valor (o teclado não some à toa)
    const others = days.filter((d) => d !== iso && values[d] !== false);
    setActive(skip ? others.find((d) => !values[d]) || others[0] || null : iso);
  };

  const submit = async (ev) => {
    ev?.preventDefault();
    if (busy) return;
    const todo = days.filter((d) => values[d] === false || values[d]);
    if (!todo.length) return setFormError('Digite o valor de um dia ou marque “Não rodei”.');
    const bad = {};
    todo.forEach((d) => {
      if (values[d] !== false && !(parseNumberBR(values[d]) > 0)) bad[d] = 'Confira o valor. Ex.: 250';
    });
    setErrors(bad);
    if (Object.keys(bad).length) return focusFirstError(formRef);
    if (!navigator.onLine) return setFormError('Sem internet: nada foi salvo. Tente de novo quando a conexão voltar.');

    setBusy(true);
    setFormError('');
    const failed = {};
    for (const iso of todo) {
      try {
        if (values[iso] === false) {
          await api.uber.skipDay(iso);
          undos.current.push(() => api.uber.unskipDay(iso));
        } else {
          const res = await api.uber.createDay({ date: iso, amount: parseNumberBR(values[iso]) });
          undos.current.push(() => api.uber.removeDay(res.log.id));
        }
        saved.current++;
      } catch (err) {
        failed[iso] = isNetworkError(err) ? 'Sem conexão. Este dia não foi salvo.' : err.message;
      }
    }
    setBusy(false);
    if (Object.keys(failed).length) {
      setErrors(failed);
      setDays((list) => list.filter((d) => failed[d] || !todo.includes(d)));
      setFormError('Alguns dias não foram salvos. Os outros já estão guardados.');
      refresh();
      return;
    }
    const list = undos.current;
    onDone({
      plain: true,
      title: saved.current === 1 ? '1 dia colocado em dia.' : `${saved.current} dias colocados em dia.`,
      undo: () => Promise.all(list.map((fn) => fn())),
    });
  };

  useFormFooter({
    setFooter,
    pad: active != null,
    label: 'Salvar tudo',
    busy,
    onKey: (key) => set(active, applyKey(values[active] || '', key)),
    onSave: submit,
  });

  return (
    <form className="launch-form quick" onSubmit={submit} noValidate ref={formRef}>
      <p className="muted small">Só o faturamento já basta. O resto (km, custos) dá para completar depois, em Resultados.</p>
      <ul className="quick-rows">
        {days.map((iso, i) => {
          const [name, date] = dayLabel(iso);
          const id = `${uid}-${iso}`;
          const skipped = values[iso] === false;
          return (
            <li key={iso} className={`quick-row catch ${active === iso ? 'active' : ''} ${errors[iso] ? 'has-error' : ''}`}>
              <label htmlFor={id}>
                <span>
                  {name}
                  <small>{date}</small>
                </span>
              </label>
              {skipped ? (
                <span className="catch-off">Sem rodar</span>
              ) : (
                <MoneyInput
                  id={id}
                  value={values[iso] || ''}
                  onChange={(v) => set(iso, v)}
                  onFocus={() => setActive(iso)}
                  autoFocus={i === 0}
                  placeholder="0"
                  aria-invalid={errors[iso] ? true : undefined}
                  aria-describedby={errors[iso] ? `${id}-erro` : undefined}
                  {...padInput}
                />
              )}
              <button type="button" className={`skip ${skipped ? 'on' : ''}`} aria-pressed={skipped} aria-label={`Não rodei: ${name}, ${date}`} onClick={() => toggleSkip(iso)}>
                Não rodei
              </button>
              {errors[iso] && (
                <p className="field-error" id={`${id}-erro`} role="alert">
                  {errors[iso]}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {formError && (
        <p className="form-banner error" role="alert">
          {formError}
        </p>
      )}
      <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
    </form>
  );
}
