/**
 * Assinatura mensal pelo Asaas.
 *  - Conta nova: TRIAL_DAYS dias grátis (users.trial_ends_at).
 *  - Cada pagamento confirmado libera o app até a próxima cobrança (vencimento + 1 mês),
 *    com GRACE_DAYS dias de tolerância para quem paga o Pix no dia ou um pouco depois.
 *  - Sem acesso, a API responde 402 e o app mostra a tela de assinatura. Os dados ficam guardados.
 * O Asaas é a fonte da verdade: o webhook e o botão "Já paguei" só disparam syncSubscription,
 * que relê a assinatura e os pagamentos lá e recalcula tudo (então repetir não faz mal).
 * Sem ASAAS_API_KEY a cobrança fica desligada e todo mundo tem acesso.
 */
import { pool, query } from './db.js';
import { asaas, asaasEnabled } from './asaas.js';
import { HttpError } from './errors.js';
import { addDaysIso, localParts } from './time.js';

export const PRICE = Number(process.env.BILLING_PRICE) || 9.9;
const trialEnv = Number.parseInt(process.env.BILLING_TRIAL_DAYS, 10);
export const TRIAL_DAYS = Number.isNaN(trialEnv) ? 7 : Math.max(0, trialEnv);
export const GRACE_DAYS = 3;
export const BILLING_TYPES = ['PIX', 'CREDIT_CARD'];

const PAID = new Set(['RECEIVED', 'CONFIRMED', 'RECEIVED_IN_CASH']);
const OPEN = new Set(['PENDING', 'OVERDUE']);
const SYNC_EVERY_MS = 30 * 1000;

const todayIso = () => localParts().iso;
const maxIso = (...dates) => dates.filter(Boolean).sort().at(-1) ?? null;

// Mesmo dia no mês seguinte; 31/01 + 1 mês = 28/02 (ou 29)
export function addMonthsIso(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}

/** Situação de acesso: free (cobrança desligada) | active | trial | blocked. */
export function accessOf(row, now = new Date()) {
  if (!asaasEnabled) return { status: 'free' };
  const today = localParts(now).iso;
  const paidUntil = row.paid_until || null;
  const trialEndsAt = row.trial_ends_at ? new Date(row.trial_ends_at) : null;
  if (paidUntil && addDaysIso(paidUntil, GRACE_DAYS) >= today)
    return { status: 'active', paidUntil, late: paidUntil < today, graceUntil: addDaysIso(paidUntil, GRACE_DAYS) };
  if (trialEndsAt && trialEndsAt > now)
    return { status: 'trial', trialEndsAt: trialEndsAt.toISOString(), daysLeft: Math.ceil((trialEndsAt - now) / 86400000) };
  return { status: 'blocked', reason: paidUntil ? 'expired' : 'trial_over', paidUntil };
}

/** Condição SQL "tem acesso" para consultas em lote (ex.: notificações). u = users, s = subscriptions. */
export const hasAccessSql = (u, s) =>
  asaasEnabled ? `(${u}.trial_ends_at > now() or ${s}.paid_until + ${GRACE_DAYS} >= current_date)` : 'true';

async function loadRow(userId, db = { query }) {
  const { rows } = await db.query(
    `select u.id, u.email, u.trial_ends_at, s.asaas_customer_id, s.asaas_subscription_id, s.billing_type, s.status,
            s.paid_until, s.credit_until, s.pending_invoice_url, s.pending_due_date, s.pending_status, s.synced_at
       from users u left join subscriptions s on s.user_id = u.id
      where u.id = $1`,
    [userId]
  );
  return rows[0] || null;
}

/** Bloqueia as rotas do app para quem não tem acesso (402). */
export async function requireAccess(req, _res, next) {
  if (!asaasEnabled) return next();
  try {
    const row = await loadRow(req.userId);
    if (!row) return next(new HttpError(401, 'Sessão expirada. Entre novamente.'));
    if (accessOf(row).status === 'blocked')
      return next(new HttpError(402, 'Ative a sua assinatura para continuar usando o app.', { code: 'subscription_required' }));
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Relê no Asaas a assinatura e os pagamentos dela e grava o resultado.
 * knownSub: a assinatura que o Asaas acabou de devolver ao criar ou alterar. Logo depois de criada,
 * a leitura dela no sandbox às vezes demora mais de 15 s, então não lemos de novo.
 */
export async function syncSubscription(userId, knownSub = null) {
  const row = await loadRow(userId);
  if (!row?.asaas_subscription_id) return row;
  const id = row.asaas_subscription_id;

  let sub, payments;
  try {
    [sub, payments] = await Promise.all([
      knownSub?.id === id ? knownSub : asaas('GET', `/subscriptions/${id}`),
      asaas('GET', `/subscriptions/${id}/payments?limit=100`),
    ]);
  } catch (err) {
    if (err.asaasStatus !== 404) throw err;
    // Assinatura apagada no Asaas: vale o que já estava pago
    await query(
      `update subscriptions set status = 'canceled', pending_invoice_url = null, pending_due_date = null, pending_status = null,
              synced_at = now(), updated_at = now() where user_id = $1`,
      [userId]
    );
    return loadRow(userId);
  }

  let paidUntil = null;
  let open = null;
  for (const p of payments?.data || []) {
    if (p.deleted) continue;
    if (PAID.has(p.status)) paidUntil = maxIso(paidUntil, addMonthsIso(p.dueDate, 1));
    else if (OPEN.has(p.status) && (!open || p.dueDate < open.dueDate)) open = p;
  }
  paidUntil = maxIso(paidUntil, row.credit_until); // o que sobrou de uma assinatura anterior continua valendo

  const canceled = sub.deleted || sub.status !== 'ACTIVE';
  // Assinatura cancelada pode voltar sem a lista de pagamentos: o período já pago não diminui
  if (canceled) paidUntil = maxIso(paidUntil, row.paid_until);
  const status = canceled ? 'canceled' : open?.status === 'OVERDUE' ? 'overdue' : paidUntil && paidUntil >= todayIso() ? 'active' : 'pending';
  await query(
    `update subscriptions
        set status = $2, billing_type = $3, paid_until = $4,
            pending_invoice_url = $5, pending_due_date = $6, pending_status = $7,
            synced_at = now(), updated_at = now()
      where user_id = $1`,
    [
      userId,
      status,
      BILLING_TYPES.includes(sub.billingType) ? sub.billingType : row.billing_type,
      paidUntil,
      canceled ? null : open?.invoiceUrl ?? null,
      canceled ? null : open?.dueDate ?? null,
      canceled ? null : open?.status ?? null,
    ]
  );
  return loadRow(userId);
}

/** Webhook: acha o dono da assinatura e sincroniza. */
export async function syncBySubscriptionId(subscriptionId) {
  const { rows } = await query('select user_id from subscriptions where asaas_subscription_id = $1', [subscriptionId]);
  if (rows.length) await syncSubscription(rows[0].user_id);
}

// Uma operação de pagamento por vez para cada usuário (dois cliques não criam duas assinaturas)
async function withUserLock(userId, fn) {
  const client = await pool.connect();
  try {
    await client.query('select pg_advisory_lock(hashtext($1))', [`billing:${userId}`]);
    return await fn();
  } finally {
    await client.query('select pg_advisory_unlock(hashtext($1))', [`billing:${userId}`]).catch(() => {});
    client.release();
  }
}

/**
 * Assinar (ou trocar a forma de pagamento). Na primeira vez cria o cliente no Asaas com nome e CPF/CNPJ
 * (o CPF não é guardado aqui). A primeira cobrança vence hoje, ou no fim do teste grátis / do período
 * já pago, para ninguém perder dias que já tinha.
 */
export async function checkout(userId, { billingType, name, cpfCnpj }) {
  if (!asaasEnabled) throw new HttpError(503, 'Os pagamentos ainda não foram configurados.');
  return withUserLock(userId, async () => {
    const row = await loadRow(userId);
    if (!row) throw new HttpError(401, 'Sessão expirada. Entre novamente.');

    let customerId = row.asaas_customer_id;
    let knownSub = null;
    if (!customerId) {
      if (!name || !cpfCnpj) throw new HttpError(400, 'Informe seu nome completo e CPF.');
      const customer = await asaas('POST', '/customers', { name, cpfCnpj, email: row.email, externalReference: userId });
      customerId = customer.id;
      await query(
        `insert into subscriptions (user_id, asaas_customer_id) values ($1, $2)
         on conflict (user_id) do update set asaas_customer_id = excluded.asaas_customer_id, updated_at = now()`,
        [userId, customerId]
      );
    }

    if (row.asaas_subscription_id && row.status !== 'canceled') {
      if (row.billing_type !== billingType) {
        knownSub = await asaas('POST', `/subscriptions/${row.asaas_subscription_id}`, { billingType, updatePendingPayments: true });
        await query('update subscriptions set billing_type = $2, updated_at = now() where user_id = $1', [userId, billingType]);
      }
    } else {
      const today = todayIso();
      const credit = row.paid_until && row.paid_until >= today ? row.paid_until : null;
      const trialEnd = row.trial_ends_at ? localParts(new Date(row.trial_ends_at)).iso : null;
      const sub = (knownSub = await asaas('POST', '/subscriptions', {
        customer: customerId,
        billingType,
        value: PRICE,
        nextDueDate: maxIso(today, trialEnd, credit),
        cycle: 'MONTHLY',
        description: 'Voren Driver - assinatura mensal',
        externalReference: userId,
      }));
      await query(
        `update subscriptions
            set asaas_subscription_id = $2, billing_type = $3, status = 'pending', credit_until = $4, paid_until = $4,
                pending_invoice_url = null, pending_due_date = null, pending_status = null, updated_at = now()
          where user_id = $1`,
        [userId, sub.id, billingType, credit]
      );
    }
    // A assinatura já está gravada: se a leitura no Asaas falhar agora, a tela pede para atualizar
    try {
      return await syncSubscription(userId, knownSub);
    } catch (err) {
      console.error('Asaas sync depois de assinar:', err.message);
      return loadRow(userId);
    }
  });
}

/** Cancela a renovação. O acesso continua até o fim do período já pago. */
export async function cancelSubscription(userId) {
  return withUserLock(userId, async () => {
    const row = await loadRow(userId);
    if (!row?.asaas_subscription_id || row.status === 'canceled') throw new HttpError(400, 'Você não tem uma assinatura ativa.');
    try {
      await asaas('DELETE', `/subscriptions/${row.asaas_subscription_id}`);
    } catch (err) {
      if (err.asaasStatus !== 404) throw err;
    }
    await query(
      `update subscriptions set status = 'canceled', pending_invoice_url = null, pending_due_date = null, pending_status = null,
              updated_at = now() where user_id = $1`,
      [userId]
    );
    return loadRow(userId);
  });
}

/** Situação para o app. Sincroniza com o Asaas se a última leitura for antiga (ou se pedirem). */
export async function billingStatus(userId, { sync = false } = {}) {
  let row = await loadRow(userId);
  if (!row) throw new HttpError(401, 'Sessão expirada. Entre novamente.');
  const stale = !row.synced_at || Date.now() - new Date(row.synced_at).getTime() > SYNC_EVERY_MS;
  if (asaasEnabled && row.asaas_subscription_id && row.status !== 'canceled' && (sync || stale)) {
    try {
      row = await syncSubscription(userId);
    } catch (err) {
      console.error('Asaas sync:', err.message); // mostra o último estado conhecido
    }
  }
  return {
    enabled: asaasEnabled,
    price: PRICE,
    trialDays: TRIAL_DAYS,
    access: accessOf(row),
    subscription: row.asaas_customer_id
      ? {
          status: row.asaas_subscription_id ? row.status : 'none',
          billingType: row.billing_type,
          paidUntil: row.paid_until,
          invoiceUrl: row.pending_invoice_url,
          invoiceDueDate: row.pending_due_date,
          invoiceOverdue: row.pending_status === 'OVERDUE',
        }
      : null,
  };
}
