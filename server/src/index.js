// Datas do cálculo da meta usam o fuso do servidor: padrão America/Sao_Paulo
process.env.TZ ||= 'America/Sao_Paulo';

import { join } from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { pool } from './db.js';
import { requireAuth } from './auth.js';
import authRoutes from './routes/auth.js';
import adminRoutes from './routes/admin.js';
import uberRoutes from './routes/uber.js';
import settingsRoutes from './routes/settings.js';
import reservesRoutes from './routes/reserves.js';
import statsRoutes from './routes/stats.js';
import pushRoutes from './routes/push.js';
import billingRoutes, { billingWebhook } from './routes/billing.js';
import { requireAccess } from './billing.js';
import { startNotifier } from './notifier.js';
import { registerEntryRoutes } from './routes/entries.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('select 1');
    res.json({ ok: true });
  } catch {
    res.status(503).json({ ok: false, error: 'Banco de dados indisponível.' });
  }
});

app.use('/api/auth', authRoutes);
// Área dos administradores: login próprio (cookie voren_admin), não usa o login dos usuários
app.use('/api/admin', adminRoutes);
// Webhook do Asaas: sem login, autenticado pelo token do cabeçalho
app.post('/api/billing/webhook', billingWebhook);

// Daqui para baixo, tudo exige login
app.use('/api', requireAuth);
// Assinatura: aberta mesmo sem acesso, para dar para pagar
app.use('/api/billing', billingRoutes);
// Daqui para baixo, exige teste grátis ou assinatura em dia (402 se não tiver)
app.use('/api', requireAccess);
app.use('/api/uber', uberRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/reserves', reservesRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/push', pushRoutes);
registerEntryRoutes(app, '/api');

app.use('/api', (_req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));

// No Docker, o front-end compilado fica em server/public. Com npm run dev a pasta não existe e quem serve é o Vite
const publicDir = join(import.meta.dirname, '../public');
app.use(express.static(publicDir));
// Entrada, painel e área dos administradores: a página vazia do app (app.html, gerada no build), fora da busca do Google.
// / é o site já pronto em HTML (index.html). Outros caminhos continuam 404.
app.get(['/login', '/cadastro', '/painel', '/admin'], (_req, res, next) => {
  res.set('X-Robots-Tag', 'noindex');
  res.sendFile(join(publicDir, 'app.html'), (err) => err && res.sendFile(join(publicDir, 'index.html'), (err2) => err2 && next()));
});

// Tratamento de erros: sempre responde { error: mensagem }
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err.status) return res.status(err.status).json({ error: err.message, ...(err.details || {}) });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido.' });
  if (err.code === 'ECONNREFUSED' || err.code === '57P03')
    return res.status(503).json({ error: 'Banco de dados indisponível. O Docker está rodando? (npm run db:up)' });
  if (err.code === '42P01')
    return res.status(500).json({ error: 'Tabelas não encontradas. Rode: npm run db:migrate' });
  if (err.code === '23514' || err.code === '22P02')
    return res.status(400).json({ error: 'Dados inválidos.' });
  console.error(err);
  res.status(500).json({ error: 'Erro interno no servidor.' });
});

const port = Number(process.env.PORT) || 3001;
app.listen(port, () => {
  console.log(`API rodando em http://localhost:${port}`);
  startNotifier();
});
