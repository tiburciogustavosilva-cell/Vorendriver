import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api/client.js';

const BillingContext = createContext(null);

/**
 * Situação da assinatura (teste grátis, em dia, bloqueado) vinda de /api/billing.
 * Se qualquer chamada responder 402, relê na hora e o app troca para a tela de assinatura.
 */
export function BillingProvider({ children }) {
  // undefined = carregando; null = não deu para ler (o app abre e a API decide)
  const [billing, setBilling] = useState(undefined);

  const reload = useCallback(async (sync = false) => {
    try {
      const b = await api.billing.get(sync);
      setBilling(b);
      return b;
    } catch {
      setBilling((b) => (b === undefined ? null : b));
      return null;
    }
  }, []);

  useEffect(() => {
    reload();
    const onRequired = () => reload(true);
    window.addEventListener('billing:required', onRequired);
    return () => window.removeEventListener('billing:required', onRequired);
  }, [reload]);

  const checkout = useCallback(async (data) => {
    const b = await api.billing.checkout(data);
    setBilling(b);
    return b;
  }, []);

  const cancel = useCallback(async () => {
    const b = await api.billing.cancel();
    setBilling(b);
    return b;
  }, []);

  return <BillingContext.Provider value={{ billing, reload, checkout, cancel }}>{children}</BillingContext.Provider>;
}

export const useBilling = () => useContext(BillingContext);
