import { useState } from 'react';
import { useAuth } from '../hooks/useAuth.jsx';
import { Toggle } from '../ui/Field.jsx';
import WelcomeLayout from './WelcomeLayout.jsx';

const PROFESSIONS = [
  { id: 'motorista', label: 'Motorista de aplicativo', hint: 'Uber, 99…' },
  { id: 'motoboy', label: 'Motoboy', hint: 'iFood, entregas…' },
];

/** Profissão e tipo de veículo: um toque já salva. Usado no primeiro acesso e em Mais > Conta. */
export function ProfessionPicker() {
  const { user, setProfession } = useAuth();
  // Antes da profissão, a escolha fica só aqui; depois vale sempre o que está salvo
  const [draft, setDraft] = useState(false);
  const electric = user.profession ? user.electric : draft;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async (id, isElectric) => {
    setBusy(true);
    setError('');
    try {
      await setProfession(id, isElectric);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Toggle label="Meu veículo é elétrico" hint="Carro ou moto: o app fala de recarga no lugar de combustível" checked={electric} disabled={busy} onChange={(on) => (user.profession ? save(user.profession, on) : setDraft(on))} />
      <div className="profession-picks">
        {PROFESSIONS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`profession-pick ${user.profession === p.id ? 'on' : ''}`}
            aria-pressed={user.profession === p.id}
            disabled={busy}
            onClick={() => p.id !== user.profession && save(p.id, user.profession ? undefined : draft)}
          >
            <img src={`/mascote-${p.id}.webp`} alt="" />
            <strong>{p.label}</strong>
            <small>{p.hint}</small>
          </button>
        ))}
      </div>
      {error && (
        <p className="form-banner error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

/** Primeiro passo obrigatório: sem profissão escolhida, o app não abre. */
export default function ProfessionScreen() {
  const { logout } = useAuth();
  return (
    <WelcomeLayout mascot="/mascote-grande.webp">
      <img className="auth-logo" src="/logo.svg" alt="Voren Driver" />
      <h1 className="auth-title">Como você trabalha?</h1>
      <p className="auth-lead">Os textos e o seu parceiro de estrada mudam com a escolha. Dá para trocar depois em Mais.</p>
      <ProfessionPicker />
      <p className="auth-switch">
        <button type="button" className="link-btn" onClick={logout}>
          Sair
        </button>
      </p>
    </WelcomeLayout>
  );
}
