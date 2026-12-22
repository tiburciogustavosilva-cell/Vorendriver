import { useEffect, useState } from 'react';
import { fmt } from '../lib/format.js';
import { parseNumberBR, toInputBR } from '../lib/money.js';
import { findRoute } from '../lib/places.js';
import { ridePrice } from '../lib/simulate.js';
import Icon from '../nav/Icon.jsx';
import { Field, MoneyInput, NumberInput, Segmented } from '../ui/Field.jsx';
import PlaceInput from './PlaceInput.jsx';

const UNITS = [
  { value: 'km', label: 'Por km' },
  { value: 'min', label: 'Por minuto' },
  { value: 'hora', label: 'Por hora' },
];

const locate = () =>
  new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ label: 'Minha localização', lat: coords.latitude, lon: coords.longitude }),
      reject,
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    )
  );

/** Preço de uma corrida combinada direto com o cliente. A rota preenche km e minutos; dá para corrigir os dois. */
export default function RideQuote() {
  const [from, setFrom] = useState(null);
  const [to, setTo] = useState(null);
  const [here, setHere] = useState(null);
  const [unit, setUnit] = useState('km');
  const [rate, setRate] = useState('');
  const [km, setKm] = useState('');
  const [min, setMin] = useState('');
  const [busy, setBusy] = useState(''); // o que está sendo buscado
  const [error, setError] = useState('');

  const price = ridePrice({ unit, rate: parseNumberBR(rate), km: parseNumberBR(km), min: parseNumberBR(min) });

  const measured = parseNumberBR(unit === 'km' ? km : min) > 0;
  const missing =
    price != null || busy || error ? '' : measured ? 'Informe o valor que você quer cobrar.' : !from ? 'Escolha a saída.' : !to ? 'Escolha o destino.' : '';

  // Localização já liberada antes: usa para sugerir primeiro o que está perto (sem abrir o pedido de permissão)
  useEffect(() => {
    navigator.permissions
      ?.query({ name: 'geolocation' })
      .then((p) => p.state === 'granted' && locate().then(setHere))
      .catch(() => {});
  }, []);

  const startHere = async () => {
    setBusy('Buscando sua localização…');
    setError('');
    try {
      const place = await locate();
      setHere(place);
      setFrom(place);
    } catch {
      setError('Não deu para pegar sua localização. Libere o acesso no navegador ou digite o endereço.');
    }
    setBusy('');
  };

  // Os dois lugares escolhidos: busca a rota. Mudou um deles: a rota antiga não vale mais
  useEffect(() => {
    setKm('');
    setMin('');
    setError('');
    if (!from || !to) return;
    let alive = true;
    setBusy('Calculando a rota…');
    findRoute(from, to)
      .then((r) => {
        if (!alive) return;
        setKm(toInputBR(Math.max(0.1, r.km), 1)); // mesmo lugar: o mínimo, para o preço não sumir
        setMin(String(Math.max(1, Math.round(r.min))));
      })
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setBusy(''));
    return () => {
      alive = false;
      setBusy('');
    };
  }, [from, to]);

  return (
    <section className="tile stack">
      <PlaceInput label="Saída" value={from} onPick={setFrom} near={here}>
        <button type="button" className="disclosure" onClick={startHere} disabled={Boolean(busy)}>
          <Icon name="locate" size={20} />
          Usar minha localização
        </button>
      </PlaceInput>
      <PlaceInput label="Destino" value={to} onPick={setTo} near={from || here} />
      <Segmented
        label="Cobrar por"
        options={UNITS}
        value={unit}
        onChange={(u) => {
          setUnit(u);
          setRate('');
        }}
      />
      <div className="field-row">
        <Field label={UNITS.find((u) => u.value === unit).label.replace('Por', 'Valor por')}>
          {(a) => <MoneyInput {...a} value={rate} onChange={setRate} />}
        </Field>
        {unit === 'km' ? (
          <Field label="Distância" hint="Vem da rota, mas dá para mudar">
            {(a) => <NumberInput {...a} value={km} onChange={setKm} suffix="km" placeholder="0" />}
          </Field>
        ) : (
          <Field label="Tempo" hint="Sem trânsito. Ajuste se precisar">
            {(a) => <NumberInput {...a} value={min} onChange={setMin} suffix="min" placeholder="0" />}
          </Field>
        )}
      </div>
      {error && (
        <p className="form-banner error" role="alert">
          {error}
        </p>
      )}
      <p role="status">
        <span className="label">{busy || 'Preço a cobrar'}</span>
        <strong className="huge">{price == null ? 'R$ -' : fmt(price)}</strong>
        {missing && <span className="muted small">{missing}</span>}
      </p>
      <p className="muted small">
        Mapa: ©{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          OpenStreetMap
        </a>
        . O que você digita aqui e a localização vão para o serviço de mapa, só para achar o lugar e a rota.
      </p>
    </section>
  );
}
