import { useState } from 'react';
import { useAuth } from '../hooks/useAuth.jsx';
import { Segmented } from '../ui/Field.jsx';
import WelcomeLayout from './WelcomeLayout.jsx';

const PROFESSIONS = [
  { id: 'motorista', label: 'Motorista de aplicativo', hint: 'Uber, 99…' },
  { id: 'motoboy', label: 'Motoboy', hint: 'iFood, entregas…' },
];

/** Combustível do carro ou da moto. */
export const FUELS = [
  { value: 'gasolina', label: 'Gasolina' },
  { value: 'etanol', label: 'Etanol' },
  { value: 'eletrico', label: 'Elétrico' },
];
export const FUEL_HINT = 'Flex? Marque o que você mais usa.';
/** Escolha de FUELS → campos salvos (o elétrico mantém guardado o último combustível). */
export const fuelFields = (id) => (id === 'eletrico' ? { electric: true } : { electric: false, fuel_type: id });

const ProfessionCards = ({ value, busy, onPick }) => (
  <div className="profession-picks">
    {PROFESSIONS.map((p) => (
      <button key={p.id} type="button" className={`profession-pick ${value === p.id ? 'on' : ''}`} aria-pressed={value === p.id} disabled={busy} onClick={() => onPick(p.id)}>
        <img src={`/mascote-${p.id}.webp`} alt="" />
        <strong>{p.label}</strong>
        <small>{p.hint}</small>
      </button>
    ))}
  </div>
);

function useSaveProfession() {
  const { setProfession } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async (changes) => {
    setBusy(true);
    setError('');
    try {
      await setProfession(changes);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const banner = error && (
    <p className="form-banner error" role="alert">
      {error}
    </p>
  );
  return { save, busy, setError, banner };
}

/** Mais > Conta: um toque já salva. */
export function ProfessionPicker() {
  const { user } = useAuth();
  const { save, busy, banner } = useSaveProfession();
  return (
    <>
      <ProfessionCards value={user.profession} busy={busy} onPick={(id) => id !== user.profession && save({ profession: id })} />
      {banner}
    </>
  );
}

/** Primeiro passo obrigatório: sem profissão e combustível escolhidos, o app não abre. */
export default function ProfessionScreen() {
  const { logout } = useAuth();
  const { save, busy, setError, banner } = useSaveProfession();
  const [profession, setProfession] = useState(null);
  const [fuel, setFuel] = useState(null);
  const pick = (set) => (id) => {
    set(id);
    setError('');
  };
  const next = () => {
    if (!profession) return setError('Escolha se você é motorista de aplicativo ou motoboy.');
    if (!fuel) return setError('Escolha o combustível.');
    save({ profession, ...fuelFields(fuel) });
  };
  return (
    <WelcomeLayout mascot="/mascote-grande.webp">
      <img className="auth-logo" src="/logo.svg" alt="Voren Driver" />
      <h1 className="auth-title">Como você trabalha?</h1>
      <p className="auth-lead">Os textos e o seu parceiro de estrada mudam com a escolha. Dá para trocar depois em Mais.</p>
      <div className="stack">
        <ProfessionCards value={profession} busy={busy} onPick={pick(setProfession)} />
        <div className="field">
          <p className="field-label">{`Combustível ${profession === 'motoboy' ? 'da moto' : profession ? 'do carro' : 'do veículo'}`}</p>
          <Segmented label="Combustível" value={fuel} onChange={pick(setFuel)} options={FUELS} />
          <p className="field-hint">{FUEL_HINT}</p>
        </div>
        {banner}
        <button type="button" className="btn primary block" disabled={busy} onClick={next}>
          Continuar
        </button>
      </div>
      <p className="auth-switch">
        <button type="button" className="link-btn" onClick={logout}>
          Sair
        </button>
      </p>
    </WelcomeLayout>
  );
}
