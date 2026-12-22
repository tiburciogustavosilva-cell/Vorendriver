import { useEffect, useId, useRef } from 'react';
import Icon from '../nav/Icon.jsx';
import { TOUCH } from './NumPad.jsx';

/**
 * Painel que sobe de baixo (no computador, uma janela no centro).
 * Acompanha a área visível quando o teclado abre, para o botão Salvar continuar à vista.
 * head: conteúdo no lugar do título (que continua valendo para o leitor de tela).
 */
export default function Sheet({ title, head, onClose, children, footer, className = '' }) {
  const titleId = useId();
  const wrapRef = useRef();
  const panelRef = useRef();
  const beforeRef = useRef(document.activeElement); // para onde o foco volta ao fechar
  const startRef = useRef(null); // quem recebe o foco ao abrir
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const before = beforeRef.current;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    // O campo com autoFocus fica com o foco, a não ser que isso abra o teclado do celular por cima do painel
    const el = document.activeElement;
    const keep = panelRef.current?.contains(el) && (!TOUCH || el.inputMode === 'none');
    startRef.current ??= keep ? el : panelRef.current;
    startRef.current?.focus({ preventScroll: true });

    // Teclado do celular: ajusta o painel à parte da tela que continua visível
    const vv = window.visualViewport;
    const fit = () => {
      if (!vv || !wrapRef.current) return;
      wrapRef.current.style.setProperty('--vv-h', `${vv.height}px`);
      wrapRef.current.style.setProperty('--vv-top', `${vv.offsetTop}px`);
    };
    fit();
    vv?.addEventListener('resize', fit);
    vv?.addEventListener('scroll', fit);

    const onKey = (e) => {
      // com a confirmação aberta, o Esc é só dela
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) onCloseRef.current();
      if (e.key !== 'Tab' || !panelRef.current) return;
      // Mantém o foco dentro do painel
      const items = [...panelRef.current.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(
        (el) => !el.disabled && el.offsetParent !== null
      );
      if (!items.length) return;
      const first = items[0];
      const last = items.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      vv?.removeEventListener('resize', fit);
      vv?.removeEventListener('scroll', fit);
      document.removeEventListener('keydown', onKey);
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <div className="sheet-wrap" ref={wrapRef}>
      <div className="sheet-backdrop" onClick={() => onClose()} />
      <div className={`sheet ${className}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} ref={panelRef}>
        <div className="sheet-head">
          <h2 id={titleId} className={head ? 'sr-only' : undefined}>
            {title}
          </h2>
          {head}
          <button type="button" className="icon-btn" onClick={() => onClose()} aria-label="Fechar">
            <Icon name="close" />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>
  );
}
