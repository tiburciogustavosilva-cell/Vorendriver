import pg from 'pg';

// date (1082) volta como texto "YYYY-MM-DD": evita o fuso horário mudar o dia
pg.types.setTypeParser(1082, (v) => v);
// numeric (1700) volta como número
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL não definida. Copie server/.env.example para server/.env.');
  process.exit(1);
}

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

export const query = (text, params) => pool.query(text, params);

// Executa fn dentro de uma transação
export async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const result = await fn(client);
    await client.query('commit');
    return result;
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }
}
