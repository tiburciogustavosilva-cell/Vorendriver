import { Router } from 'express';
import { query } from '../db.js';
import { asyncHandler, HttpError } from '../errors.js';
import { isUuid, parse, schemas } from '../validation.js';

// Configuração fixa de cada recurso: os nomes de tabela e coluna vêm só daqui,
// nunca da requisição. Os valores sempre vão como parâmetros ($1, $2...).
export const RESOURCES = {
  'fixed-expenses': {
    table: 'fixed_expenses',
    schema: schemas.fixedExpense,
    orderBy: 'due_day asc nulls last, created_at asc',
  },
  'daily-expenses': {
    table: 'daily_expenses',
    schema: schemas.dailyExpense,
    dateField: 'spent_on',
    orderBy: 'spent_on desc, created_at desc',
  },
  incomes: {
    table: 'incomes',
    schema: schemas.income,
    dateField: 'received_on',
    orderBy: 'received_on desc, created_at desc',
  },
  'fixed-incomes': {
    table: 'fixed_incomes',
    schema: schemas.fixedIncome,
    orderBy: 'receive_day asc nulls last, created_at asc',
  },
  'maintenance-items': {
    table: 'maintenance_items',
    schema: schemas.maintenanceItem,
    orderBy: 'created_at asc',
  },
};

function entriesRouter({ table, schema, dateField, orderBy }) {
  const router = Router();
  const partial = schema.partial();

  // Lista (com filtro de período para os recursos com data: start <= data < end)
  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const params = [req.userId];
      let where = 'user_id = $1';
      if (dateField) {
        const { start, end } = parse(schemas.range, req.query);
        if (start) where += ` and ${dateField} >= $${params.push(start)}`;
        if (end) where += ` and ${dateField} < $${params.push(end)}`;
      }
      const { rows } = await query(`select * from ${table} where ${where} order by ${orderBy}`, params);
      res.json(rows);
    })
  );

  router.post(
    '/',
    asyncHandler(async (req, res) => {
      const data = parse(schema, req.body);
      const cols = Object.keys(data);
      const values = cols.map((c) => data[c]);
      const { rows } = await query(
        `insert into ${table} (user_id, ${cols.join(', ')})
         values ($1, ${cols.map((_, i) => `$${i + 2}`).join(', ')})
         returning *`,
        [req.userId, ...values]
      );
      res.status(201).json(rows[0]);
    })
  );

  router.patch(
    '/:id',
    asyncHandler(async (req, res) => {
      const id = req.params.id;
      if (!isUuid(id)) throw new HttpError(404, 'Lançamento não encontrado.');
      const data = parse(partial, req.body);
      const cols = Object.keys(data).filter((c) => data[c] !== undefined);
      if (!cols.length) throw new HttpError(400, 'Nada para atualizar.');
      const { rows } = await query(
        `update ${table} set ${cols.map((c, i) => `${c} = $${i + 3}`).join(', ')}
         where id = $1 and user_id = $2
         returning *`,
        [id, req.userId, ...cols.map((c) => data[c])]
      );
      if (!rows.length) throw new HttpError(404, 'Lançamento não encontrado.');
      res.json(rows[0]);
    })
  );

  router.delete(
    '/:id',
    asyncHandler(async (req, res) => {
      const id = req.params.id;
      if (!isUuid(id)) throw new HttpError(404, 'Lançamento não encontrado.');
      const { rowCount } = await query(`delete from ${table} where id = $1 and user_id = $2`, [id, req.userId]);
      if (!rowCount) throw new HttpError(404, 'Lançamento não encontrado.');
      res.status(204).end();
    })
  );

  return router;
}

export function registerEntryRoutes(app, prefix) {
  for (const [path, cfg] of Object.entries(RESOURCES)) app.use(`${prefix}/${path}`, entriesRouter(cfg));
}
