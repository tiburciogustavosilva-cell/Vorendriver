/**
 * API da área dos administradores (/admin).
 * Mostra números e a situação de cada conta, mas não os lançamentos de cada pessoa (só totais).
 * Toda ação que muda uma conta fica registrada em admin_log.
 */
import { randomInt } from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db.js';
import { asyncHandler, HttpError } from '../errors.js';
import { asaas, asaasEnabled, asaasEnv } from '../asaas.js';
import { GRACE_DAYS, PRICE, TRIAL_DAYS, syncSubscription } from '../billing.js';
import { localParts } from '../time.js';
import { checkLock, clearAdminCookie, clearFails, readAdmin, registerFail, requireAdmin, setAdminCookie } from '../adminAuth.js';

const router = Router();
const PAGE_SIZE = 25;
const DUMMY_HASH = bcrypt.hashSync('senha-que-nao-existe', 10); // e-mail que não existe leva o mesmo tempo

const today = () => localParts().iso;

/**
 * Situação de acesso de cada conta, como em accessOf (billing.js). $1 = hoje (YYYY-MM-DD).
 * paying: assinatura em dia · late: pagamento atrasado, ainda na tolerância · trial: teste grátis · blocked: sem acesso
 */
const ACCESS_SQL = `case
    when s.paid_until is not null and s.paid_until + ${GRACE_DAYS} >= $1::date
      then case when s.paid_until >= $1::date then 'paying' else 'late' end
    when u.trial_ends_at > now() then 'trial'
    else 'blocked'
  end`;

const ACCESS = ['paying', 'late', 'trial', 'blocked'];
const PROFESSIONS = ['motorista', 'motoboy', 'none'];
const SORTS = {
  recentes: 'created_at desc',
  ativos: 'last_activity desc nulls last, created_at desc',
  antigos: 'created_at asc',
  email: 'email asc',
};

async function log(req, action, user, details = null) {
  await query(
    `insert into admin_log (admin_id, admin_email, action, user_id, user_email, details) values ($1, $2, $3, $4, $5, $6)`,
    [req.admin.id, req.admin.email, action, user?.id ?? null, user?.email ?? null, details]
  );
}

// ---------------------------------------------------------------------------
//  Entrar e sair
// ---------------------------------------------------------------------------
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) throw new HttpError(400, 'Informe e-mail e senha.');
    checkLock(email);
    const { rows } = await query('select id, email, name, password_hash, active from admins where email = $1', [email]);
    const admin = rows[0];
    const ok = await bcrypt.compare(password, admin?.password_hash || DUMMY_HASH);
    if (!admin || !ok || !admin.active) {
      registerFail(email);
      throw new HttpError(401, 'E-mail ou senha incorretos.');
    }
    clearFails(email);
    await query('update admins set last_login_at = now() where id = $1', [admin.id]);
    setAdminCookie(res, admin);
    res.json({ admin: { email: admin.email, name: admin.name } });
  })
);

router.post('/logout', (_req, res) => {
  clearAdminCookie(res);
  res.status(204).end();
});

router.get(
  '/me',
  asyncHandler(async (req, res) => {
    const admin = await readAdmin(req);
    if (!admin) clearAdminCookie(res);
    res.json({ admin: admin && { email: admin.email, name: admin.name } });
  })
);

// Daqui para baixo, só administrador logado
router.use(requireAdmin);

// ---------------------------------------------------------------------------
//  Visão geral
// ---------------------------------------------------------------------------
router.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const t = today();
    const [users, activity, usage, subs, signups, recent, actions] = await Promise.all([
      query(
        `select
           count(*)::int as total,
           count(*) filter (where (u.created_at at time zone 'America/Sao_Paulo')::date = $1::date)::int as today,
           count(*) filter (where u.created_at >= now() - interval '7 days')::int as d7,
           count(*) filter (where u.created_at >= now() - interval '30 days')::int as d30,
           count(*) filter (where u.created_at >= now() - interval '60 days' and u.created_at < now() - interval '30 days')::int as prev30,
           count(*) filter (where u.profession = 'motorista')::int as motorista,
           count(*) filter (where u.profession = 'motoboy')::int as motoboy,
           count(*) filter (where u.profession is null)::int as no_profession,
           count(*) filter (where u.electric)::int as electric,
           count(*) filter (where ${ACCESS_SQL} = 'paying')::int as paying,
           count(*) filter (where ${ACCESS_SQL} = 'late')::int as late,
           count(*) filter (where ${ACCESS_SQL} = 'trial')::int as trial,
           count(*) filter (where ${ACCESS_SQL} = 'blocked')::int as blocked,
           count(*) filter (where ${ACCESS_SQL} = 'trial' and u.trial_ends_at < now() + interval '3 days')::int as trial_ending,
           count(*) filter (where ${ACCESS_SQL} = 'blocked' and s.user_id is null)::int as blocked_never_paid
         from users u left join subscriptions s on s.user_id = u.id`,
        [t]
      ),
      // Ativo = abriu o app ou fez um lançamento no período
      query(
        `with act as (
           select user_id, created_at as at from incomes where created_at >= now() - interval '30 days'
           union all select user_id, created_at from daily_expenses where created_at >= now() - interval '30 days'
           union all select id, last_seen_at from users where last_seen_at >= now() - interval '30 days'
         )
         select count(distinct user_id) filter (where at >= now() - interval '1 day')::int as d1,
                count(distinct user_id) filter (where at >= now() - interval '7 days')::int as d7,
                count(distinct user_id)::int as d30
           from act`
      ),
      query(
        `select
           (select count(distinct user_id)::int from (select user_id from incomes union select user_id from daily_expenses) e) as with_entries,
           (select count(*)::int from incomes where created_at >= now() - interval '30 days')
             + (select count(*)::int from daily_expenses where created_at >= now() - interval '30 days') as entries30,
           (select count(*)::int from work_logs w join incomes i on i.id = w.income_id where i.received_on > $1::date - 30) as work_days30,
           (select coalesce(sum(amount), 0) from incomes where received_on > $1::date - 30 and received_on <= $1::date) as revenue30,
           (select coalesce(sum(w.km_total), 0) from work_logs w join incomes i on i.id = w.income_id where i.received_on > $1::date - 30) as km30,
           (select count(distinct user_id)::int from push_subscriptions) as push_users,
           (select count(*)::int from push_subscriptions) as push_devices`,
        [t]
      ),
      query(
        `select
           count(*) filter (where status = 'active')::int as active,
           count(*) filter (where status = 'pending')::int as pending,
           count(*) filter (where status = 'overdue')::int as overdue,
           count(*) filter (where status = 'canceled')::int as canceled,
           count(*) filter (where status in ('active', 'overdue', 'pending') and billing_type = 'PIX')::int as pix,
           count(*) filter (where status in ('active', 'overdue', 'pending') and billing_type = 'CREDIT_CARD')::int as card
         from subscriptions`
      ),
      query(
        `select d::date as day, count(u.id)::int as count
           from generate_series($1::date - 29, $1::date, interval '1 day') d
           left join users u on (u.created_at at time zone 'America/Sao_Paulo')::date = d::date
          group by d order by d`,
        [t]
      ),
      query(
        `select u.id, u.email, u.created_at, u.profession, ${ACCESS_SQL} as access
           from users u left join subscriptions s on s.user_id = u.id
          order by u.created_at desc limit 6`,
        [t]
      ),
      query(`select admin_email, action, user_id, user_email, details, created_at from admin_log order by created_at desc limit 8`),
    ]);
    const u = users.rows[0];
    res.json({
      billing: { enabled: asaasEnabled, env: asaasEnv, price: PRICE, trialDays: TRIAL_DAYS, graceDays: GRACE_DAYS },
      users: u,
      activity: activity.rows[0],
      usage: usage.rows[0],
      subscriptions: subs.rows[0],
      mrr: Math.round((u.paying + u.late) * PRICE * 100) / 100,
      signups: signups.rows,
      recent: recent.rows,
      log: actions.rows,
    });
  })
);

// ---------------------------------------------------------------------------
//  Usuários
// ---------------------------------------------------------------------------
function listQuery(q) {
  const params = [today()];
  const where = [];
  const search = String(q.busca || '').trim().toLowerCase().slice(0, 120);
  if (search) {
    params.push(`%${search.replace(/[\\%_]/g, (c) => '\\' + c)}%`);
    where.push(`email like $${params.length}`);
  }
  if (ACCESS.includes(q.situacao)) {
    params.push(q.situacao);
    where.push(`access = $${params.length}`);
  }
  if (PROFESSIONS.includes(q.profissao)) {
    if (q.profissao === 'none') where.push('profession is null');
    else {
      params.push(q.profissao);
      where.push(`profession = $${params.length}`);
    }
  }
  const order = SORTS[q.ordem] || SORTS.recentes;
  const sql = `select *, count(*) over ()::int as total from (
      select u.id, u.email, u.created_at, u.profession, u.electric, u.trial_ends_at, u.last_seen_at,
             s.status as sub_status, s.billing_type, s.paid_until,
             ${ACCESS_SQL} as access,
             a.entries, a.last_entry,
             greatest(u.last_seen_at, a.last_entry) as last_activity
        from users u
        left join subscriptions s on s.user_id = u.id
        left join lateral (
          select count(*)::int as entries, max(created_at) as last_entry from (
            select created_at from incomes where user_id = u.id
            union all select created_at from daily_expenses where user_id = u.id
          ) e
        ) a on true
    ) x
    ${where.length ? 'where ' + where.join(' and ') : ''}
    order by ${order}`;
  return { sql, params };
}

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number.parseInt(req.query.pagina, 10) || 1);
    const { sql, params } = listQuery(req.query);
    const { rows } = await query(`${sql} limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}`, params);
    res.json({
      total: rows[0]?.total ?? 0,
      page,
      pageSize: PAGE_SIZE,
      users: rows.map(({ total: _t, ...r }) => r),
    });
  })
);

// Planilha (abre no Excel): mesma busca e filtros da lista, sem paginar
const ACCESS_LABEL = { paying: 'Assinante', late: 'Pagamento atrasado', trial: 'Teste grátis', blocked: 'Sem acesso' };
const SUB_LABEL = { none: '', pending: 'Aguardando pagamento', active: 'Ativa', overdue: 'Vencida', canceled: 'Cancelada' };
const csvCell = (v) => {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@]/.test(s)) s = `'${s}`; // não deixa o Excel executar fórmula vinda de um e-mail
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const brDate = (d) => (d ? new Date(d).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '');
const brDay = (iso) => (iso ? iso.split('-').reverse().join('/') : '');

router.get(
  '/users.csv',
  asyncHandler(async (req, res) => {
    const { sql, params } = listQuery(req.query);
    const { rows } = await query(sql, params);
    const head = ['E-mail', 'Cadastro', 'Profissão', 'Elétrico', 'Situação', 'Assinatura', 'Forma de pagamento', 'Pago até', 'Teste grátis até', 'Último acesso', 'Lançamentos'];
    const lines = rows.map((r) =>
      [
        r.email,
        brDate(r.created_at),
        r.profession || '',
        r.electric ? 'sim' : 'não',
        ACCESS_LABEL[r.access],
        SUB_LABEL[r.sub_status] ?? '',
        r.billing_type === 'PIX' ? 'Pix' : r.billing_type === 'CREDIT_CARD' ? 'Cartão' : '',
        brDay(r.paid_until),
        brDate(r.trial_ends_at),
        brDate(r.last_activity),
        r.entries,
      ]
        .map(csvCell)
        .join(';')
    );
    await log(req, 'export_csv', null, { count: rows.length });
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', `attachment; filename="usuarios-voren-${today()}.csv"`);
    res.send('\uFEFF' + [head.join(';'), ...lines].join('\r\n'));
  })
);

const isUuid = (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

async function findUser(id) {
  if (!isUuid(id)) throw new HttpError(404, 'Usuário não encontrado.');
  const { rows } = await query(
    `select u.id, u.email, u.trial_ends_at, s.asaas_subscription_id, s.status as sub_status
       from users u left join subscriptions s on s.user_id = u.id where u.id = $1`,
    [id]
  );
  if (!rows.length) throw new HttpError(404, 'Usuário não encontrado.');
  return rows[0];
}

router.get(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const user = await findUser(req.params.id);
    const t = today();
    const monthStart = `${t.slice(0, 8)}01`;
    const [info, totals, actions] = await Promise.all([
      query(
        `select u.id, u.email, u.created_at, u.profession, u.electric, u.tutorial_seen, u.trial_ends_at, u.last_seen_at,
                ${ACCESS_SQL} as access,
                s.asaas_customer_id, s.asaas_subscription_id, s.billing_type, s.status as sub_status, s.paid_until,
                s.credit_until, s.pending_invoice_url, s.pending_due_date, s.pending_status, s.synced_at,
                d.fuel_type, d.car_value,
                n.enabled as notify_enabled, n.send_time as notify_time
           from users u
           left join subscriptions s on s.user_id = u.id
           left join driver_settings d on d.user_id = u.id
           left join notification_prefs n on n.user_id = u.id
          where u.id = $2`,
        [t, user.id]
      ),
      query(
        `select
           (select count(*)::int from incomes where user_id = $1) as incomes,
           (select count(*)::int from daily_expenses where user_id = $1) as daily_expenses,
           (select count(*)::int from fixed_expenses where user_id = $1 and active) as fixed_expenses,
           (select count(*)::int from fixed_incomes where user_id = $1 and active) as fixed_incomes,
           (select count(*)::int from work_logs where user_id = $1) as work_days,
           (select count(*)::int from personal_reserves where user_id = $1) as reserves,
           (select count(*)::int from maintenance_items where user_id = $1) as maintenance,
           (select count(*)::int from push_subscriptions where user_id = $1) as push_devices,
           (select min(received_on) from incomes where user_id = $1) as first_income,
           (select greatest(
              (select max(created_at) from incomes where user_id = $1),
              (select max(created_at) from daily_expenses where user_id = $1))) as last_entry,
           (select coalesce(sum(amount), 0) from incomes where user_id = $1 and received_on between $2::date and $3::date) as month_income,
           (select coalesce(sum(amount), 0) from daily_expenses where user_id = $1 and spent_on between $2::date and $3::date) as month_expenses,
           (select coalesce(sum(amount), 0) from fixed_expenses where user_id = $1 and active) as fixed_total,
           (select count(*)::int from work_logs w join incomes i on i.id = w.income_id
             where w.user_id = $1 and i.received_on between $2::date and $3::date) as month_work_days,
           (select coalesce(sum(w.km_total), 0) from work_logs w join incomes i on i.id = w.income_id
             where w.user_id = $1 and i.received_on between $2::date and $3::date) as month_km`,
        [user.id, monthStart, t]
      ),
      query(
        `select admin_email, action, details, created_at from admin_log where user_id = $1 order by created_at desc limit 20`,
        [user.id]
      ),
    ]);
    res.json({ user: info.rows[0], totals: totals.rows[0], log: actions.rows, billing: { enabled: asaasEnabled } });
  })
);

// Dar dias grátis: soma ao teste grátis (ou a partir de agora, se já acabou)
router.post(
  '/users/:id/trial',
  asyncHandler(async (req, res) => {
    const user = await findUser(req.params.id);
    const days = Number(req.body?.days);
    if (!Number.isInteger(days) || days < 1 || days > 365) throw new HttpError(400, 'Informe de 1 a 365 dias.');
    const { rows } = await query(
      `update users set trial_ends_at = greatest(trial_ends_at, now()) + make_interval(days => $2)
        where id = $1 returning trial_ends_at`,
      [user.id, days]
    );
    await log(req, 'trial_extend', user, { days, from: user.trial_ends_at, to: rows[0].trial_ends_at });
    res.json({ trial_ends_at: rows[0].trial_ends_at });
  })
);

// Encerrar o teste grátis agora (ex.: conta criada para burlar o teste)
router.post(
  '/users/:id/trial/end',
  asyncHandler(async (req, res) => {
    const user = await findUser(req.params.id);
    await query(`update users set trial_ends_at = least(trial_ends_at, now()) where id = $1`, [user.id]);
    await log(req, 'trial_end', user, { from: user.trial_ends_at });
    res.status(204).end();
  })
);

// Reler a assinatura no Asaas (pagamento que não apareceu, por exemplo)
router.post(
  '/users/:id/sync',
  asyncHandler(async (req, res) => {
    const user = await findUser(req.params.id);
    if (!asaasEnabled) throw new HttpError(400, 'A cobrança está desligada (sem ASAAS_API_KEY).');
    if (!user.asaas_subscription_id) throw new HttpError(400, 'Esta conta ainda não começou uma assinatura.');
    await syncSubscription(user.id);
    await log(req, 'asaas_sync', user);
    res.status(204).end();
  })
);

// Nova senha provisória: aparece uma vez para o administrador passar à pessoa
const PASS_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';
router.post(
  '/users/:id/password',
  asyncHandler(async (req, res) => {
    const user = await findUser(req.params.id);
    const password = Array.from({ length: 10 }, () => PASS_CHARS[randomInt(PASS_CHARS.length)]).join('');
    await query('update users set password_hash = $2 where id = $1', [user.id, await bcrypt.hash(password, 10)]);
    await log(req, 'password_reset', user);
    res.json({ password });
  })
);

// Excluir a conta e todos os dados. Cancela antes a assinatura no Asaas, para a pessoa não continuar sendo cobrada.
router.delete(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const user = await findUser(req.params.id);
    if (String(req.body?.confirm || '').trim().toLowerCase() !== user.email)
      throw new HttpError(400, 'Digite o e-mail da conta para confirmar.');
    let canceled = false;
    if (user.asaas_subscription_id && user.sub_status !== 'canceled') {
      if (!asaasEnabled) throw new HttpError(400, 'A conta tem assinatura no Asaas, mas a cobrança está desligada aqui. Cancele no Asaas antes.');
      try {
        await asaas('DELETE', `/subscriptions/${user.asaas_subscription_id}`);
        canceled = true;
      } catch (err) {
        if (err.asaasStatus !== 404)
          throw new HttpError(502, 'Não consegui cancelar a assinatura no Asaas. Nada foi apagado. Tente de novo.');
      }
    }
    await query('delete from users where id = $1', [user.id]);
    await log(req, 'user_delete', user, { subscription_canceled: canceled });
    res.status(204).end();
  })
);

// Registro de ações dos administradores
router.get(
  '/log',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number.parseInt(req.query.pagina, 10) || 1);
    const { rows } = await query(
      `select admin_email, action, user_id, user_email, details, created_at, count(*) over ()::int as total
         from admin_log order by created_at desc limit 50 offset $1`,
      [(page - 1) * 50]
    );
    res.json({ total: rows[0]?.total ?? 0, page, pageSize: 50, entries: rows.map(({ total: _t, ...r }) => r) });
  })
);

export default router;
