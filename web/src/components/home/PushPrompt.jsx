import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import Icon from '../../nav/Icon.jsx';
import { currentSubscription } from '../../lib/push.js';
import { IOSInstallHint, pushBlocker } from './PushSettings.jsx';

const PROMPT_KEY = 'avisos-convite-dispensado';

// Convite para ativar os avisos: só depois do primeiro lançamento, explicando o benefício
export default function PushPrompt({ hasLaunch, onOpenSettings }) {
  const [show, setShow] = useState(false);
  const [blocker, setBlocker] = useState(null);
  useEffect(() => {
    if (!hasLaunch || localStorage.getItem(PROMPT_KEY)) return;
    let alive = true;
    api.push
      .status()
      .then(async (status) => {
        const b = pushBlocker(status);
        const sub = b ? null : await currentSubscription();
        if (!alive) return;
        // Mostra o convite se der para ativar (ou a instrução do iPhone); nunca se estiver bloqueado ou já ativo
        if (b === 'ios' || (!b && !sub && Notification.permission === 'default')) {
          setBlocker(b);
          setShow(true);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [hasLaunch]);

  if (!show) return null;
  const dismiss = () => {
    localStorage.setItem(PROMPT_KEY, '1');
    setShow(false);
  };
  return (
    <div className="tile push-prompt">
      <div>
        <strong>
          <Icon name="bell" size={22} weight="duotone" /> Quer ajuda para não esquecer?
        </strong>
        <p className="small">
          Avisamos quando uma conta estiver para vencer, lembramos de lançar o dia e contamos quando a meta for batida. No máximo 1 aviso
          por dia, sem valores na notificação.
        </p>
        {blocker === 'ios' && <IOSInstallHint />}
      </div>
      <div className="actions">
        <button type="button" className="btn ghost" onClick={dismiss}>
          Agora não
        </button>
        {blocker !== 'ios' && (
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              setShow(false);
              onOpenSettings();
            }}
          >
            Ativar avisos
          </button>
        )}
      </div>
    </div>
  );
}
