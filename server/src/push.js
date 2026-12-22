import * as webpush from 'web-push';
import { query } from './db.js';

// As chaves VAPID ficam só no servidor (server/.env). O navegador recebe apenas a pública.
export const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || '';
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || '';
export const pushEnabled = Boolean(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY);

if (pushEnabled) webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.com', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
else console.warn('Notificações desativadas: defina VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY em server/.env.');

/**
 * Envia para todos os aparelhos do usuário. payload: { title, body, url, tag } (sem valores em R$).
 * Inscrições expiradas (404/410) são apagadas. Devolve quantos aparelhos receberam.
 */
export async function sendToUser(userId, payload) {
  if (!pushEnabled) return 0;
  const { rows } = await query('select id, endpoint, p256dh, auth from push_subscriptions where user_id = $1', [userId]);
  let delivered = 0;
  await Promise.all(
    rows.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload),
          { TTL: 60 * 60 * 12, urgency: 'normal' }
        );
        delivered++;
      } catch (err) {
        if (err.statusCode === 404 || err.statusCode === 410) await query('delete from push_subscriptions where id = $1', [s.id]);
        else console.error('Falha ao enviar push:', err.statusCode || '', err.body || err.message);
      }
    })
  );
  return delivered;
}
