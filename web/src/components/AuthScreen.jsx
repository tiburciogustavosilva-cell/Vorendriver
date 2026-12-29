import { useState } from 'react';
import { useAuth } from '../hooks/useAuth.jsx';
import Icon from '../nav/Icon.jsx';
import { Field } from '../ui/Field.jsx';
import WelcomeLayout from './WelcomeLayout.jsx';
import { isStandalone, Link, navigate } from '../nav/path.jsx';

/** /login e /cadastro: trocar entre os dois muda o endereço, sem criar passo no histórico. */
export default function AuthScreen({ signup = false }) {
  const { login, register, error: startupError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(startupError || '');

  const toggle = () => {
    navigate(signup ? '/login' : '/cadastro', { replace: true });
    setMsg('');
  };
  const logo = <img className="auth-logo" src="/logo.svg" alt="Voren Driver" />;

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
    <WelcomeLayout mascot="/mascote-grande.webp">
      <h1>
        {isStandalone() ? (
          logo
        ) : (
          <Link to="/" className="auth-home" title="Conhecer o Voren Driver">
            {logo}
          </Link>
        )}
      </h1>
      <p className="auth-lead">{signup ? 'Crie sua conta e saiba quanto precisa fazer por dia.' : 'Entre para ver a sua meta de hoje.'}</p>
      <form className="stack" onSubmit={submit}>
        <Field label="E-mail">
          {(a) => <input {...a} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
        <Field label="Senha" hint={signup ? 'Pelo menos 6 caracteres' : undefined}>
          {(a) => (
            <div className="password">
              <input
                {...a}
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={signup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button type="button" className="icon-btn" aria-label={showPassword ? 'Esconder senha' : 'Mostrar senha'} onClick={() => setShowPassword((v) => !v)}>
                <Icon name={showPassword ? 'eye-off' : 'eye'} size={22} />
              </button>
            </div>
          )}
        </Field>
        {msg && (
          <p className="form-banner error" role="alert">
            {msg}
          </p>
        )}
        <button type="submit" className="btn primary xl block" disabled={busy}>
          {signup ? 'Criar conta' : 'Entrar'}
        </button>
      </form>
      <p className="auth-switch">
        {signup ? 'Já tem conta?' : 'Não tem conta?'}
        <button type="button" className="link-btn" onClick={toggle}>
          {signup ? 'Entrar' : 'Criar conta'}
        </button>
      </p>
    </WelcomeLayout>
  );
}
