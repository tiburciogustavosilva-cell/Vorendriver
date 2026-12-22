import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { asyncHandler, HttpError } from '../errors.js';
import { parse } from '../validation.js';
import { pushEnabled, sendToUser, VAPID_PUBLIC_KEY } from '../push.js';
import { DEFAULT_TZ, isValidTimeZone } from '../time.js';
import { previewNotification } from '../notifier.js';

const router = Router();

const PREF_FIELDS = ['enabled', 'send_time', 'timezone', 'notify_reminder', 'notify_bills', 'notify_goal', 'notify_weekly'];
const DEFAULT_PREFS = {
  enabled: true, send_time: '20:00', timezone: DEFAULT_TZ,
  notify_reminder: true, notify_bills: true, notify_goal: true, notify_weekly: true,
};

const prefsSchema = z.object({
  enabled: z.boolean('Valor inválido.'),
  send_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Horário inválido.'),
  timezone: z.string().refine(isValidTimeZone, 'Fuso horário inválido.'),
  notify_reminder: z.boolean(),
  notify_bills: z.boolean(),
  notify_goal: z.boolean(),
  notify_weekly: z.boolean(),
});

const subscriptionSchema = z.object({
  endpoint: z.url('Inscrição inválida.').refine((u) => u.startsWith('https://'), 'Inscrição inválida.').max(1000),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100) }),
});

async function getPrefs(userId) {
  const { rows } = await query(
    `select enabled, to_char(send_time, 'HH24:MI') as send_time, timezone, notify_reminder, notify_bills, notify_goal, notify_weekly
       from notification_prefs where user_id = $1`,
    [userId]
  );
  return rows[0] || null;
}

async function savePrefs(userId, p) {
  await query(
    `insert into notification_prefs (user_id, ${PREF_FIELDS.join(', ')})
     values ($1, ${PREF_FIELDS.map((_, i) => `$${i + 2}`).join(', ')})
     on conflict (user_id) do update set ${PREF_FIELDS.map((f) => `${f} = excluded.${f}`).join(', ')}, updated_at = now()`,
    [userId, ...PREF_FIELDS.map((f) => p[f])]
  );
  return getPrefs(userId);
}

// Estado dos avisos: chave pública (a privada nunca sai do servidor), preferências e aparelhos inscritos
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { rows } = await query('select count(*)::int as n from push_subscriptions where user_id = $1', [req.userId]);
    res.json({
      available: pushEnabled,
      publicKey: VAPID_PUBLIC_KEY,
      prefs: (await getPrefs(req.userId)) || DEFAULT_PREFS,
      devices: rows[0].n,
    });
  })
);

router.put(
  '/prefs',
  asyncHandler(async (req, res) => {
    res.json(await savePrefs(req.userId, parse(prefsSchema, req.body)));
  })
);

// Inscreve este aparelho (se o endpoint já era de outra conta, passa para a conta atual)
router.post(
  '/subscribe',
  asyncHandler(async (req, res) => {
    if (!pushEnabled) throw new HttpError(503, 'Notificações não configuradas no servidor.');
    const { endpoint, keys } = parse(subscriptionSchema, req.body);
    await query(
      `insert into push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
       values ($1, $2, $3, $4, $5)
       on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
         user_agent = excluded.user_agent`,
      [req.userId, endpoint, keys.p256dh, keys.auth, String(req.get('user-agent') || '').slice(0, 300)]
    );
    // Ao ativar pela primeira vez, cria as preferências padrão (fuso America/Sao_Paulo)
    if (!(await getPrefs(req.userId))) await savePrefs(req.userId, DEFAULT_PREFS);
    res.status(201).json({ ok: true });
  })
);

router.post(
  '/unsubscribe',
  asyncHandler(async (req, res) => {
    const endpoint = String(req.body?.endpoint || '');
    await query('delete from push_subscriptions where user_id = $1 and endpoint = $2', [req.userId, endpoint]);
    res.status(204).end();
  })
);

// Notificação de teste (não conta no limite de 1 por dia)
router.post(
  '/test',
  asyncHandler(async (req, res) => {
    const delivered = await sendToUser(req.userId, {
      title: '🔔 Avisos ligados!',
      body: 'É assim que vão chegar os lembretes e os avisos de contas. Toque para abrir o app.',
      url: '/?tab=uber',
      tag: 'test',
    });
    if (!delivered) throw new HttpError(400, 'Nenhum aparelho inscrito recebeu o teste. Ative os avisos neste aparelho.');
    res.json({ delivered });
  })
);

// Qual notificação sairia agora (para conferir as regras, não envia nada)
router.get(
  '/preview',
  asyncHandler(async (req, res) => {
    res.json(await previewNotification(req.userId));
  })
);

export default router;
