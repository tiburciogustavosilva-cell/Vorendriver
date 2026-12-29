import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { auth } from '../api/client.js';
import { wordsFor } from '../lib/words.js';
import { navigate } from '../nav/path.jsx';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // undefined = ainda verificando; null = sem login
  const [user, setUser] = useState(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    auth
      .me()
      .then(setUser)
      .catch((err) => {
        setError(err.message);
        setUser(null);
      });
    // Se a API responder 401 em qualquer chamada, volta para a tela de login
    const onExpired = () => {
      setUser(null);
      navigate('/login', { replace: true });
    };
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, []);

  const login = useCallback(async (email, password) => setUser(await auth.login(email, password)), []);
  const register = useCallback(async (email, password) => setUser(await auth.register(email, password)), []);
  /** { profession, electric?, fuel_type? }: o que não vier continua como está. */
  const setProfession = useCallback(async (changes) => setUser(await auth.setProfession(changes)), []);
  const finishTutorial = useCallback(async () => {
    await auth.finishTutorial();
    setUser((u) => u && { ...u, tutorial_seen: true });
  }, []);
  const logout = useCallback(async () => {
    try {
      await auth.logout();
    } finally {
      setUser(null);
      navigate('/login', { replace: true });
    }
  }, []);

  return <AuthContext.Provider value={{ user, error, login, register, setProfession, finishTutorial, logout }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
/** Textos conforme a profissão (carro/moto, Uber/entregas...) e o tipo de veículo (combustível/recarga). */
export const useWords = () => {
  const { user } = useAuth();
  return wordsFor(user?.profession, user?.electric);
};
