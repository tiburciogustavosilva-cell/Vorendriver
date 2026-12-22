import { useEffect, useId, useRef, useState } from 'react';
import Icon from '../nav/Icon.jsx';
import { findPlaces, parseCep } from '../lib/places.js';
import { Field } from '../ui/Field.jsx';

/** Endereço com sugestões enquanto digita. value: { label, lat, lon } ou null. near: ponto que puxa os resultados para perto. */
export default function PlaceInput({ label, value, onPick, near, children }) {
  const listId = useId();
  const inputRef = useRef();
  const [text, setText] = useState('');
  const [list, setList] = useState(null); // null = fechada
  const [active, setActive] = useState(0);
  const [error, setError] = useState('');
  const query = value ? '' : text.trim();
  const lat = near?.lat.toFixed(2); // o bairro basta para ordenar os resultados
  const lon = near?.lon.toFixed(2);

  useEffect(() => {
    setError('');
    // CEP pela metade: espera completar
    if (query.length < 3 || (/^[\d.-]+$/.test(query) && !parseCep(query))) return setList(null);
    let alive = true;
    const timer = setTimeout(async () => {
      try {
        const places = await findPlaces(query, lat && { lat, lon });
        if (!alive) return;
        // Já saiu do campo sem tocar na lista: vale a primeira sugestão
        if (places.length && document.activeElement !== inputRef.current) return onPick(places[0]);
        setList(places);
        setActive(0);
      } catch (err) {
        if (!alive) return;
        setList(null);
        setError(err.message);
      }
    }, 350);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query, lat, lon, onPick]);

  const pick = (place) => {
    setList(null);
    onPick(place);
  };
  const onKeyDown = (e) => {
    if (!list?.length) return;
    if (e.key === 'ArrowDown') setActive((active + 1) % list.length);
    else if (e.key === 'ArrowUp') setActive((active - 1 + list.length) % list.length);
    else if (e.key === 'Enter') pick(list[active]);
    else if (e.key === 'Escape') setList(null);
    else return;
    e.preventDefault();
  };

  return (
    <div className="place">
      <Field label={label} error={error}>
        {(a) => (
          <input
            {...a}
            ref={inputRef}
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={Boolean(list?.length)}
            aria-controls={listId}
            aria-activedescendant={list?.length ? `${listId}-${active}` : undefined}
            autoComplete="off"
            maxLength={200}
            placeholder="Endereço, lugar ou CEP"
            value={value ? value.label : text}
            onChange={(e) => {
              setText(e.target.value);
              if (value) onPick(null);
            }}
            onFocus={(e) => value && e.target.select()}
            onBlur={(e) => {
              if (document.activeElement === e.target) return; // só trocou de app ou de aba
              if (list?.length) pick(list[active]);
              else setList(null);
            }}
            onKeyDown={onKeyDown}
          />
        )}
      </Field>
      <ul id={listId} role="listbox" aria-label={`Sugestões para ${label.toLowerCase()}`} className="place-list" hidden={!list?.length}>
        {list?.map((p, i) => (
          // mousedown sem efeito: o campo não perde o foco antes do toque na sugestão
          <li
            key={`${p.lat},${p.lon}`}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            className="item"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(p)}
          >
            <Icon name="pin" size={22} />
            <span className="item-main">
              <strong>{p.label}</strong>
              <small>{p.detail}</small>
              {p.missing && <small>Sem o número {p.missing}: vale um ponto da rua</small>}
            </span>
          </li>
        ))}
      </ul>
      <p className="muted small" role="status">
        {list?.length === 0 && 'Nada encontrado. Tente incluir a cidade.'}
      </p>
      {children}
    </div>
  );
}
