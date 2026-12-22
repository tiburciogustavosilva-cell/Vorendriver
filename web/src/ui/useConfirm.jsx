import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const ConfirmContext = createContext(async () => false);

/**
 * Janela de confirmação do app (no lugar do confirm() do navegador).
 * const ok = await confirm({ title, text, action: 'Excluir' })
 */
export function ConfirmProvider({ children }) {
  const [ask, setAsk] = useState(null);
  const ref = useRef();
  const confirm = useCallback((opts) => new Promise((resolve) => setAsk({ ...opts, resolve })), []);

  const answer = (value) => {
    ask?.resolve(value);
    setAsk(null);
  };
  const answerRef = useRef(answer);
  answerRef.current = answer;

  useEffect(() => {
    if (!ask) return;
    ref.current.showModal(); // o navegador cuida do foco e do Esc
    const onPop = () => answerRef.current(false); // Voltar do celular
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [ask]);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {ask && (
        <dialog
          ref={ref}
          className="confirm"
          aria-labelledby="confirma-titulo"
          onCancel={(e) => {
            e.preventDefault();
            answer(false);
          }}
          onClick={(e) => e.target === ref.current && answer(false)}
        >
          <div className="confirm-box">
            <h2 id="confirma-titulo">{ask.title}</h2>
            {ask.text && <p>{ask.text}</p>}
            <div className="confirm-actions">
              <button type="button" className="btn ghost" autoFocus onClick={() => answer(false)}>
                Cancelar
              </button>
              <button type="button" className="btn danger" onClick={() => answer(true)}>
                {ask.action || 'Excluir'}
              </button>
            </div>
          </div>
        </dialog>
      )}
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmContext);
