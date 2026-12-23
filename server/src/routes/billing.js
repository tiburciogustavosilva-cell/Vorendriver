import { Router } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { asyncHandler } from '../errors.js';
import { parse, schemas } from '../validation.js';
import { billingStatus, cancelSubscription, checkout, syncBySubscriptionId } from '../billing.js';

const router = Router();

// Situação da assinatura. ?sync=1 relê no Asaas na hora (botão "Já paguei")
router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json(await billingStatus(req.userId, { sync: req.query.sync === '1' }));
  })
);

// Assinar ou trocar a forma de pagamento. Responde com o link da cobrança aberta (página do Asaas)
router.post(
  '/checkout',
  asyncHandler(async (req, res) => {
    const data = parse(schemas.billingCheckout, req.body);
    await checkout(req.userId, data);
    res.json(await billingStatus(req.userId));
  })
);

router.post(
  '/cancel',
  asyncHandler(async (req, res) => {
    await cancelSubscription(req.userId);
    res.json(await billingStatus(req.userId));
  })
);

export default router;

const WEBHOOK_TOKEN = process.env.ASAAS_WEBHOOK_TOKEN || '';
const sameToken = (a, b) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * Webhook do Asaas (sem login): confere o token do cabeçalho asaas-access-token,
 * responde 200 na hora (o Asaas pausa a fila se demorar) e sincroniza em seguida.
 * O conteúdo do evento só serve para achar a assinatura; os valores vêm de uma nova leitura no Asaas.
 */
export function billingWebhook(req, res) {
  if (!WEBHOOK_TOKEN || !sameToken(req.get('asaas-access-token') || '', WEBHOOK_TOKEN))
    return res.status(401).json({ error: 'Token inválido.' });
  res.json({ received: true });
  const subscriptionId = req.body?.payment?.subscription || req.body?.subscription?.id;
  if (typeof subscriptionId === 'string')
    syncBySubscriptionId(subscriptionId).catch((err) => console.error(`Webhook Asaas (${req.body?.event}):`, err.message));
}
