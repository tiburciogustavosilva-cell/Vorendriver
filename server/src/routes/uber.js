import { Router } from 'express';
import { query, transaction } from '../db.js';
import { asyncHandler, HttpError } from '../errors.js';
import { isUuid, parse, schemas } from '../validation.js';
import { userTimeZone } from '../stats.js';
import { localParts } from '../time.js';

const router = Router();

// Id do registro do dia nessa data (ignorando o próprio, na edição)
async function findDay(db, userId, date, exceptId = null) {
  const { rows } = await db.query(
    `select w.id from work_logs w join incomes i on i.id = w.income_id
      where w.user_id = $1 and i.received_on = $2 and ($3::uuid is null or w.id <> $3) limit 1`,
    [userId, date, exceptId]
  );
  return rows[0]?.id || null;
}

// Grava o gasto do dia com energia: recarga no veículo elétrico, combustível nos outros
async function insertFuel(db, userId, amount, date) {
  const { rows } = await db.query(
    `insert into daily_expenses (user_id, description, category, amount, spent_on)
     select id, case when electric then 'Recarga Uber' else 'Combustível Uber' end,
            case when electric then 'Recarga' else 'Combustível' end, $2::numeric, $3::date
       from users where id = $1 returning *`,
    [userId, amount, date]
  );
  return rows[0];
}

// Lista os dias rodados no período (start <= data < end).
// Faturamento e data vêm do ganho ligado ao dia; o combustível, do gasto ligado.
router.get(
  '/days',
  asyncHandler(async (req, res) => {
    const { start, end } = parse(schemas.range, req.query);
    const params = [req.userId];
    let where = 'w.user_id = $1';
    if (start) where += ` and i.received_on >= $${params.push(start)}`;
    if (end) where += ` and i.received_on < $${params.push(end)}`;
    const { rows } = await query(
      `select w.id, i.received_on as date, i.amount as revenue, coalesce(e.amount, 0) as fuel, e.category as fuel_category,
              w.km_total, w.km_empty, w.hours, w.income_id, w.fuel_expense_id
         from work_logs w
         join incomes i on i.id = w.income_id
         left join daily_expenses e on e.id = w.fuel_expense_id
        where ${where}
        order by i.received_on desc, w.created_at desc`,
      params
    );
    res.json(rows);
  })
);

// Registra um dia na Uber: o faturamento vira um ganho, o combustível um gasto e
// km/horas ficam no registro do dia, tudo na mesma transação.
router.post(
  '/days',
  asyncHandler(async (req, res) => {
    const { date, amount, fuel, km_total, km_empty, hours } = parse(schemas.uberDay, req.body);
    const result = await transaction(async (db) => {
      // Um registro por dia: se a data já foi lançada, o app oferece editar em vez de duplicar
      await db.query('select pg_advisory_xact_lock(hashtext($1))', [req.userId + date]);
      const existing = await findDay(db, req.userId, date);
      if (existing) throw new HttpError(409, 'Esse dia já foi lançado. Edite o registro existente.', { dayId: existing });
      const income = (
        await db.query(
          `insert into incomes (user_id, description, category, amount, received_on)
           values ($1, 'Uber', 'Uber', $2, $3) returning *`,
          [req.userId, amount, date]
        )
      ).rows[0];
      const expense = fuel > 0 ? await insertFuel(db, req.userId, fuel, date) : null;
      const log = (
        await db.query(
          `insert into work_logs (user_id, income_id, fuel_expense_id, km_total, km_empty, hours)
           values ($1, $2, $3, $4, $5, $6) returning *`,
          [req.userId, income.id, expense?.id ?? null, km_total ?? null, km_empty ?? null, hours ?? null]
        )
      ).rows[0];
      return { income, expense, log };
    });
    res.status(201).json(result);
  })
);

// Edita o dia inteiro de uma vez: ganho (valor e data), combustível (cria, altera ou remove), km e horas
router.put(
  '/days/:id',
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    if (!isUuid(id)) throw new HttpError(404, 'Dia não encontrado.');
    const { date, amount, fuel, km_total, km_empty, hours } = parse(schemas.uberDay, req.body);
    const result = await transaction(async (db) => {
      const { rows } = await db.query('select income_id, fuel_expense_id from work_logs where id = $1 and user_id = $2 for update', [
        id,
        req.userId,
      ]);
      if (!rows.length) throw new HttpError(404, 'Dia não encontrado.');
      const { income_id, fuel_expense_id } = rows[0];
      await db.query('select pg_advisory_xact_lock(hashtext($1))', [req.userId + date]);
      const other = await findDay(db, req.userId, date, id);
      if (other) throw new HttpError(409, 'Já existe outro registro nessa data. Escolha outra data ou edite aquele dia.', { dayId: other });

      const income = (
        await db.query('update incomes set amount = $1, received_on = $2 where id = $3 and user_id = $4 returning *', [
          amount,
          date,
          income_id,
          req.userId,
        ])
      ).rows[0];
      let fuelId = fuel_expense_id;
      if (fuel > 0 && fuelId) {
        await db.query('update daily_expenses set amount = $1, spent_on = $2 where id = $3 and user_id = $4', [fuel, date, fuelId, req.userId]);
      } else if (fuel > 0) {
        fuelId = (await insertFuel(db, req.userId, fuel, date)).id;
      } else if (fuelId) {
        await db.query('update work_logs set fuel_expense_id = null where id = $1', [id]);
        await db.query('delete from daily_expenses where id = $1 and user_id = $2', [fuelId, req.userId]);
        fuelId = null;
      }
      const log = (
        await db.query(
          'update work_logs set fuel_expense_id = $1, km_total = $2, km_empty = $3, hours = $4 where id = $5 returning *',
          [fuelId, km_total ?? null, km_empty ?? null, hours ?? null, id]
        )
      ).rows[0];
      return { income, log };
    });
    res.json(result);
  })
);

// Exclui o dia: remove o ganho (e com ele o registro) e o combustível ligado
router.delete(
  '/days/:id',
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    if (!isUuid(id)) throw new HttpError(404, 'Dia não encontrado.');
    await transaction(async (db) => {
      const { rows } = await db.query('select income_id, fuel_expense_id from work_logs where id = $1 and user_id = $2', [
        id,
        req.userId,
      ]);
      if (!rows.length) throw new HttpError(404, 'Dia não encontrado.');
      const { income_id, fuel_expense_id } = rows[0];
      if (fuel_expense_id)
        await db.query('delete from daily_expenses where id = $1 and user_id = $2', [fuel_expense_id, req.userId]);
      await db.query('delete from incomes where id = $1 and user_id = $2', [income_id, req.userId]);
    });
    res.status(204).end();
  })
);

// "Não rodei": marca o dia sem trabalho (repetir não muda nada).
// Se o dia receber faturamento depois, a marca é ignorada (ver skippedDays em stats.js).
router.put(
  '/skips/:date',
  asyncHandler(async (req, res) => {
    const { date } = parse(schemas.day, req.params);
    const today = localParts(new Date(), await userTimeZone(req.userId)).iso;
    if (date > today) throw new HttpError(400, 'Essa data ainda não chegou.');
    await transaction(async (db) => {
      await db.query('select pg_advisory_xact_lock(hashtext($1))', [req.userId + date]);
      const { rowCount } = await db.query(
        "select 1 from incomes where user_id = $1 and received_on = $2 and (category = 'Uber' or description ilike '%uber%') limit 1",
        [req.userId, date]
      );
      if (rowCount) throw new HttpError(409, 'Esse dia já tem faturamento lançado.');
      await db.query('insert into skipped_days (user_id, day) values ($1, $2) on conflict do nothing', [req.userId, date]);
    });
    res.status(204).end();
  })
);

router.delete(
  '/skips/:date',
  asyncHandler(async (req, res) => {
    const { date } = parse(schemas.day, req.params);
    await query('delete from skipped_days where user_id = $1 and day = $2', [req.userId, date]);
    res.status(204).end();
  })
);

export default router;
