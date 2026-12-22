import { createContext, useCallback, useContext, useRef, useState } from 'react';

const ToastContext = createContext(() => {});

/**
 * Aviso rápido na parte de baixo da tela.
 * toast(texto, tipo, duração) ou toast(texto, tipo, { duration, actions: [{ label, onClick }] })
 */
export function ToastProvider({ children }) {
  const [toast, setToast] = useState({ text: '', type: '', show: false, actions: [] });
  const timer = useRef();

  const hide = useCallback(() => {
    clearTimeout(timer.current);
    setToast((t) => ({ ...t, show: false }));
  }, []);

  const show = useCallback((text, type = '', opts = 3000) => {
    const { duration = 3000, actions = [] } = typeof opts === 'number' ? { duration: opts } : opts || {};
    setToast({ text, type, show: true, actions, id: Date.now() });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast((t) => ({ ...t, show: false })), duration);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className={`toast ${toast.show ? `show ${toast.type}` : ''}`} role="status" aria-live="polite">
        <span>{toast.text}</span>
        {toast.show && toast.actions.length > 0 && (
          <span className="toast-actions">
            {toast.actions.map((a) => (
              <button
                key={a.label}
                type="button"
                onClick={() => {
                  hide();
                  a.onClick();
                }}
              >
                {a.label}
              </button>
            ))}
          </span>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
