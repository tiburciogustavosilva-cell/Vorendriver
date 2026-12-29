/**
 * Agendador de notificações: roda a cada minuto dentro da API.
 * Para cada usuário com avisos ligados e algum aparelho inscrito, no horário escolhido (no fuso dele),
 * envia NO MÁXIMO 1 notificação por dia, por prioridade:
 *   1. contas vencendo hoje ou em 3 dias
 *   2. lembrete de lançamento (não em folga, nem em dia marcado como "Não rodei", nem se o dia já foi lançado)
 *   3. meta do dia batida
 *   4. resumo semanal (a partir de segunda, uma vez por semana)
 * As mensagens nunca mostram valores em R$. Ao tocar, abrem a tela certa do app.
 */
import { query } from './db.js';
import { pushEnabled, sendToUser } from './push.js';
import { loadGoal } from './goalData.js';
import { addDaysIso, localParts, mondayOf, weekdayOf } from './time.js';
import { launchedDays, skippedDays } from './stats.js';
import { hasAccessSql } from './billing.js';

const INTERVAL_MS = 60 * 1000;

const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m: 1-12
// Data (YYYY-MM-DD) em que uma conta com vencimento no dia "day" vence no mês da data iso
function dueDateInMonth(iso, day) {
  const [y, m] = iso.split('-').map(Number);
  return `${iso.slice(0, 8)}${String(Math.min(day, daysInMonth(y, m))).padStart(2, '0')}`;
}

const list = (names) => (names.length <= 1 ? names[0] : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`);

async function billsMessage(userId, todayIso) {
  const in3 = addDaysIso(todayIso, 3);
  const { rows } = await query('select description, due_day from fixed_expenses where user_id = $1 and active and due_day is not null', [userId]);
  const today = rows.filter((r) => dueDateInMonth(todayIso, r.due_day) === todayIso).map((r) => r.description);
  const soon = rows.filter((r) => dueDateInMonth(in3, r.due_day) === in3).map((r) => r.description);
  if (!today.length && !soon.length) return null;
  const parts = [];
  if (today.length) parts.push(`${list(today)} ${today.length > 1 ? 'vencem' : 'vence'} hoje`);
  if (soon.length) parts.push(`${list(soon)} ${soon.length > 1 ? 'vencem' : 'vence'} em 3 dias`);
  return {
    kind: 'bills',
    title: '📅 Conta vencendo',
    body: `${parts.join('; ')}. Toque para ver se o seu ritmo cobre.`,
    url: '/painel?tela=contas',
    tag: 'bills',
  };
}

async function pickNotification(user, local) {

  if (user.notify_bills) {
    const msg = await billsMessage(user.user_id, local.iso);
    if (msg) return msg;
  }

  const isOff =
    (user.days_off || []).includes(local.weekday) || (await skippedDays(user.user_id, user.timezone)).some((s) => s.day === local.iso);
  const launchedToday = (await launchedDays(user.user_id, user.timezone)).includes(local.iso);
  if (user.notify_reminder && !isOff && !launchedToday)
    return {
      kind: 'reminder',
      title: '🛣️ Como foi o dia?',
      body: 'Toque e digite quanto você fez. Leva poucos segundos.',
      url: '/painel?lancar=dia',
      day: local.iso,
      actions: [{ action: 'nao-rodei', title: 'Não rodei hoje' }], // o service worker marca sem abrir o app
      tag: 'reminder',
    };

  if (user.notify_goal && launchedToday) {
    const goal = await loadGoal(user.user_id, local.iso);
    if (goal.todayRevenue > 0 && goal.todayRevenue >= goal.meta - 0.005)
      return {
        kind: 'goal',
        title: '🎉 Meta de hoje batida!',
        body: 'Toque para ver quanto sobrou e como fica o resto da semana.',
        url: '/painel',
        tag: 'goal',
      };
  }

  if (user.notify_weekly) {
    const monday = mondayOf(local.iso);
    const { rowCount } = await query("select 1 from notification_log where user_id = $1 and kind = 'weekly' and sent_on >= $2", [
      user.user_id,
      monday,
    ]);
    const lastWeek = await query(
      `select 1 from incomes where user_id = $1 and received_on >= $2 and received_on < $3 limit 1`,
      [user.user_id, addDaysIso(monday, -7), monday]
    );
    if (!rowCount && lastWeek.rowCount)
      return {
        kind: 'weekly',
        title: '📊 Seu resumo da semana chegou',
        body: 'Veja o lucro da semana passada, o melhor dia e a comparação com a anterior.',
        url: '/painel?tela=resultados&foco=semana',
        tag: 'weekly',
      };
  }
  return null;
}

async function tick() {
  const { rows: users } = await query(
    `select p.*, coalesce(s.days_off, '{}') as days_off
       from notification_prefs p
       join users u on u.id = p.user_id
       left join driver_settings s on s.user_id = p.user_id
       left join subscriptions b on b.user_id = p.user_id
      where p.enabled and exists (select 1 from push_subscriptions x where x.user_id = p.user_id)
        and ${hasAccessSql('u', 'b')}`
  );
  for (const user of users) {
    try {
      const local = localParts(new Date(), user.timezone);
      const [hh, mm] = user.send_time.split(':').map(Number);
      if (local.hour * 60 + local.minute < hh * 60 + mm) continue; // ainda não chegou o horário
      const sent = await query('select 1 from notification_log where user_id = $1 and sent_on = $2', [user.user_id, local.iso]);
      if (sent.rowCount) continue; // já recebeu a notificação de hoje

      const msg = await pickNotification(user, local);
      if (!msg) continue;
      // Reserva o envio do dia (a chave primária garante 1 por dia mesmo com dois processos)
      const reserved = await query(
        'insert into notification_log (user_id, sent_on, kind) values ($1, $2, $3) on conflict do nothing',
        [user.user_id, local.iso, msg.kind]
      );
      if (!reserved.rowCount) continue;
      const { kind, ...payload } = msg;
      const delivered = await sendToUser(user.user_id, payload);
      if (!delivered) await query('delete from notification_log where user_id = $1 and sent_on = $2', [user.user_id, local.iso]);
    } catch (err) {
      console.error('Erro ao processar notificações de um usuário:', err.message);
    }
  }
}

export function startNotifier() {
  if (!pushEnabled) return;
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await tick();
    } catch (err) {
      console.error('Erro no agendador de notificações:', err.message);
    } finally {
      running = false;
    }
  };
  setTimeout(run, 5000);
  setInterval(run, INTERVAL_MS);
  console.log('Agendador de notificações ligado (verifica a cada minuto).');
}

// Para testes: escolhe a notificação de agora sem enviar
export async function previewNotification(userId) {
  const { rows } = await query(
    `select p.*, coalesce(s.days_off, '{}') as days_off from notification_prefs p
       left join driver_settings s on s.user_id = p.user_id where p.user_id = $1`,
    [userId]
  );
  if (!rows[0]) return null;
  const local = localParts(new Date(), rows[0].timezone);
  return { local, weekday: weekdayOf(local.iso), message: await pickNotification(rows[0], local) };
}
