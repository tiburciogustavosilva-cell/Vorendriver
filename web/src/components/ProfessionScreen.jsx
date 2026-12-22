import { useState } from 'react';
import { useAuth } from '../hooks/useAuth.jsx';
import WelcomeLayout from './WelcomeLayout.jsx';

const PROFESSIONS = [
  { id: 'motorista', label: 'Motorista de aplicativo', hint: 'Uber, 99…' },
  { id: 'motoboy', label: 'Motoboy', hint: 'iFood, entregas…' },
];

/** Opções de profissão: um toque já salva. Usado no primeiro acesso e em Mais > Conta. */
export function ProfessionPicker() {
  const { user, setProfession } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const choose = async (id) => {
    if (id === user.profession) return;
    setBusy(true);
    setError('');
    try {
      await setProfession(id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="profession-picks">
        {PROFESSIONS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`profession-pick ${user.profession === p.id ? 'on' : ''}`}
            aria-pressed={user.profession === p.id}
            disabled={busy}
            onClick={() => choose(p.id)}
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
