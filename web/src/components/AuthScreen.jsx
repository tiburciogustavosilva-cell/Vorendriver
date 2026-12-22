import { useState } from 'react';
import { useAuth } from '../hooks/useAuth.jsx';

export default function AuthScreen() {
  const { login, register, error: startupError } = useAuth();
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(startupError || '');

  const toggle = (e) => {
    e.preventDefault();
    setSignup((s) => !s);
    setMsg('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      if (signup) await register(email.trim(), password);
      else await login(email.trim(), password);
    } catch (err) {
      setMsg(err.message || 'Erro inesperado. Tente novamente.');
      setPassword('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="screen">
      <div className="auth-card">
        <h1>💰 Controle Financeiro</h1>
        <p className="muted">{signup ? 'Crie sua conta para começar' : 'Entre para acessar seus gastos'}</p>
        <form className="form" onSubmit={submit}>
          <label>
            E-mail
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>
            Senha
            <input
              type="password"
              required
              minLength={6}
              autoComplete={signup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button type="submit" className="btn primary block" disabled={busy}>
            {signup ? 'Criar conta' : 'Entrar'}
          </button>
        </form>
        <p className="muted small center">
          <span>{signup ? 'Já tem conta?' : 'Não tem conta?'}</span>{' '}
          <a href="#" onClick={toggle}>
            {signup ? 'Entrar' : 'Criar conta'}
          </a>
        </p>
        <p className={`msg ${msg ? 'error' : ''}`}>{msg}</p>
      </div>
    </section>
  );
}
