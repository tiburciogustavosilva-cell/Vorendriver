import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { auth } from '../api/client.js';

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
    const onExpired = () => setUser(null);
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, []);

  const login = useCallback(async (email, password) => setUser(await auth.login(email, password)), []);
  const register = useCallback(async (email, password) => setUser(await auth.register(email, password)), []);
  const logout = useCallback(async () => {
    try {
      await auth.logout();
    } finally {
      setUser(null);
    }
  }, []);

  return <AuthContext.Provider value={{ user, error, login, register, logout }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
