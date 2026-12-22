// Notificações push no navegador (Web Push com chave VAPID pública vinda da API)
import { api } from '../api/client.js';

export const pushSupported = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// App aberto pelo ícone da Tela de Início (no iPhone, só assim o push funciona)
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;

// Versão do iOS ([major, minor]) ou null
export function iosVersion() {
  const m = navigator.userAgent.match(/OS (\d+)[_.](\d+)/);
  return m ? [Number(m[1]), Number(m[2])] : null;
}
export const iosSupportsPush = () => {
  const v = iosVersion();
  return !v || v[0] > 16 || (v[0] === 16 && v[1] >= 4);
};

export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('/sw.js');
  } catch (err) {
    console.warn('Service worker não registrado:', err.message);
    return null;
  }
}

function urlBase64ToUint8Array(base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function currentSubscription() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}

// Pede permissão (só chamar a partir de um clique do usuário) e inscreve este aparelho na API
export async function enablePush(publicKey) {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted')
    throw new Error(
      permission === 'denied'
        ? 'As notificações estão bloqueadas para este site. Libere nas configurações do navegador.'
        : 'Permissão não concedida.'
    );
  const reg = (await navigator.serviceWorker.getRegistration()) || (await registerServiceWorker());
  if (!reg) throw new Error('Não foi possível preparar as notificações neste navegador.');
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) }));
  await api.push.subscribe(sub.toJSON());
  return sub;
}

export async function disablePush() {
  const sub = await currentSubscription();
  if (!sub) return;
  await api.push.unsubscribe(sub.endpoint).catch(() => {});
  await sub.unsubscribe();
}
