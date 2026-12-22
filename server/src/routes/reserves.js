import { Router } from 'express';
import { query, transaction } from '../db.js';
import { asyncHandler, HttpError } from '../errors.js';
import { isUuid, parse, schemas } from '../validation.js';

const router = Router();

const LIST_SQL = `
  select r.*, coalesce(sum(m.amount), 0) as saved
    from personal_reserves r
    left join reserve_moves m on m.reserve_id = r.id
   where r.user_id = $1 %EXTRA%
   group by r.id
   order by r.created_at`;

const reserveId = (id) => {
  if (!isUuid(id)) throw new HttpError(404, 'Reserva não encontrada.');
  return id;
};

// Reservas com o total guardado
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { rows } = await query(LIST_SQL.replace('%EXTRA%', ''), [req.userId]);
    res.json(rows);
  })
);

// Movimentos no período (start <= data < end): usados para tirar do saldo o que foi guardado
router.get(
  '/moves',
  asyncHandler(async (req, res) => {
    const { start, end } = parse(schemas.range, req.query);
    const params = [req.userId];
    let where = 'user_id = $1';
    if (start) where += ` and moved_on >= $${params.push(start)}`;
    if (end) where += ` and moved_on < $${params.push(end)}`;
    const { rows } = await query(`select * from reserve_moves where ${where} order by moved_on desc, created_at desc`, params);
    res.json(rows);
  })
);

const values = (r) => [r.kind, r.name, r.target_amount ?? null, r.target_date ?? null, r.monthly_amount ?? null];

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const r = parse(schemas.reserve, req.body);
    const { rows } = await query(
      `insert into personal_reserves (user_id, kind, name, target_amount, target_date, monthly_amount)
       values ($1, $2, $3, $4, $5, $6) returning *, 0 as saved`,
      [req.userId, ...values(r)]
    );
    res.status(201).json(rows[0]);
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = reserveId(req.params.id);
    const r = parse(schemas.reserve, req.body);
    const { rowCount } = await query(
      `update personal_reserves set kind = $3, name = $4, target_amount = $5, target_date = $6, monthly_amount = $7
        where id = $1 and user_id = $2`,
      [id, req.userId, ...values(r)]
    );
    if (!rowCount) throw new HttpError(404, 'Reserva não encontrada.');
    const { rows } = await query(LIST_SQL.replace('%EXTRA%', 'and r.id = $2'), [req.userId, id]);
    res.json(rows[0]);
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = reserveId(req.params.id);
    const { rowCount } = await query('delete from personal_reserves where id = $1 and user_id = $2', [id, req.userId]);
    if (!rowCount) throw new HttpError(404, 'Reserva não encontrada.');
    res.status(204).end();
  })
);

// Guardar (valor positivo) ou usar (valor negativo) dinheiro da reserva
router.post(
  '/:id/moves',
  asyncHandler(async (req, res) => {
    const id = reserveId(req.params.id);
    const { amount, date } = parse(schemas.reserveMove, req.body);
    const move = await transaction(async (db) => {
      // trava a reserva para o saldo não ficar negativo com dois cliques seguidos
      const r = await db.query('select id from personal_reserves where id = $1 and user_id = $2 for update', [id, req.userId]);
      if (!r.rowCount) throw new HttpError(404, 'Reserva não encontrada.');
      const { rows } = await db.query('select coalesce(sum(amount), 0) as saved from reserve_moves where reserve_id = $1', [id]);
      if (Number(rows[0].saved) + amount < -0.001) throw new HttpError(400, 'Você não tem esse valor guardado nessa reserva.');
      return (
        await db.query(
          'insert into reserve_moves (user_id, reserve_id, amount, moved_on) values ($1, $2, $3, $4) returning *',
          [req.userId, id, amount, date]
        )
      ).rows[0];
    });
    res.status(201).json(move);
  })
);

export default router;
