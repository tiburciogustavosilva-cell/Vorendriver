import { useCallback, useState } from 'react';
import { toISODate } from '../lib/format.js';

/**
 * Estado de formulário guardado no aparelho enquanto a pessoa digita.
 * Se o painel fechar ou a internet cair, o rascunho volta na próxima vez (e o app avisa que não foi salvo).
 * restore ajusta o rascunho antes de usar: savedOn é o dia em que ele foi escrito.
 */
export function useDraft(key, initial, restore = (saved) => saved) {
  const [state, setState] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null');
      if (saved && typeof saved === 'object') return { value: { ...initial(), ...restore(saved) }, restored: true };
    } catch {
      /* rascunho corrompido: começa do zero */
    }
    return { value: initial(), restored: false };
  });

  const setValue = useCallback(
    (updater) =>
      setState((s) => {
        const value = typeof updater === 'function' ? updater(s.value) : updater;
        try {
          localStorage.setItem(key, JSON.stringify({ ...value, savedOn: toISODate(new Date()) }));
        } catch {
          /* sem espaço: segue sem rascunho */
        }
        return { ...s, value };
      }),
    [key]
  );

  // Descarta o rascunho (depois de salvar ou quando a pessoa pede)
  const clear = useCallback(
    (next = initial()) => {
      localStorage.removeItem(key);
      setState({ value: next, restored: false });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key]
  );

  return [state.value, setValue, { restored: state.restored, clear }];
}

// Rascunho existe? (para avisar antes de abrir o painel)
export const hasDraft = (key) => Boolean(localStorage.getItem(key));
