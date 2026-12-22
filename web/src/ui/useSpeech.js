import { useCallback, useEffect, useRef, useState } from 'react';

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
export const speechSupported = Boolean(Recognition);

const ERRORS = {
  'not-allowed': 'O microfone está bloqueado. Libere nas permissões do navegador ou digite o valor.',
  'service-not-allowed': 'A voz não está disponível neste aparelho. Digite o valor.',
  'audio-capture': 'Não encontramos o microfone. Digite o valor.',
  network: 'A voz precisa de internet. Digite o valor.',
  'no-speech': 'Não ouvimos nada. Toque no microfone e fale de novo.',
};

/** Reconhecimento de voz do navegador, uma frase por vez. onText recebe a frase final. */
export function useSpeech(onText) {
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState(''); // o que já foi entendido, enquanto a pessoa fala
  const [error, setError] = useState('');
  const recRef = useRef(null);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  const stop = useCallback(() => recRef.current?.stop(), []);

  const start = useCallback(() => {
    if (recRef.current) return;
    const rec = new Recognition();
    rec.lang = 'pt-BR';
    rec.interimResults = true;
    let text = '';
    let failed = false;
    rec.onresult = (e) => {
      text = [...e.results].map((r) => r[0].transcript).join(' ');
      setHeard(text);
    };
    rec.onerror = (e) => {
      failed = true;
      if (e.error !== 'aborted') setError(ERRORS[e.error] || 'A voz falhou. Tente de novo ou digite o valor.');
    };
    rec.onend = () => {
      if (recRef.current !== rec) return; // painel fechado
      recRef.current = null;
      setListening(false);
      if (text && !failed) onTextRef.current(text);
      else if (!failed) setError(ERRORS['no-speech']);
    };
    setHeard('');
    setError('');
    try {
      rec.start();
      recRef.current = rec;
      setListening(true);
    } catch {
      setError(ERRORS['service-not-allowed']);
    }
  }, []);

  useEffect(
    () => () => {
      const rec = recRef.current;
      recRef.current = null;
      rec?.abort();
    },
    []
  );

  return { listening, heard, error, start, stop };
}
