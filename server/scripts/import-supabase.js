// Copia usuários e lançamentos do Supabase para o Postgres local.
// - Mantém os IDs, então os lançamentos continuam ligados aos mesmos usuários.
// - As senhas do Supabase já estão em bcrypt: os logins atuais continuam funcionando.
// - Pode rodar mais de uma vez: o que já existe localmente é ignorado.
//
// Uso: defina SUPABASE_DB_URL em server/.env e rode `npm run db:import`.
import pg from 'pg';

const SOURCE_URL = process.env.SUPABASE_DB_URL;
const TARGET_URL = process.env.DATABASE_URL;

if (!SOURCE_URL) {
  console.error(
    'Defina SUPABASE_DB_URL em server/.env.\n' +
      'Supabase > Project Settings > Database > Connection string > "Session pooler".'
  );
  process.exit(1);
}

const TABLES = [
  { name: 'fixed_expenses', cols: ['id', 'user_id', 'description', 'category', 'amount', 'due_day', 'active', 'created_at'] },
  { name: 'daily_expenses', cols: ['id', 'user_id', 'description', 'category', 'amount', 'spent_on', 'created_at'] },
  { name: 'incomes', cols: ['id', 'user_id', 'description', 'category', 'amount', 'received_on', 'created_at'] },
  { name: 'fixed_incomes', cols: ['id', 'user_id', 'description', 'category', 'amount', 'receive_day', 'active', 'created_at'] },
];

// Mantém date/numeric como texto na cópia (sem conversão de fuso nem de casas decimais)
const keepText = {
  getTypeParser: (oid, format) => (oid === 1082 || oid === 1700 ? (v) => v : pg.types.getTypeParser(oid, format)),
};

const source = new pg.Client({ connectionString: SOURCE_URL, ssl: { rejectUnauthorized: false }, types: keepText });
const target = new pg.Client({ connectionString: TARGET_URL, types: keepText });

async function insertRows(table, cols, rows) {
  let inserted = 0;
  for (const row of rows) {
    const { rowCount } = await target.query(
      `insert into ${table} (${cols.join(', ')})
       values (${cols.map((_, i) => `$${i + 1}`).join(', ')})
       on conflict (id) do nothing`,
      cols.map((c) => row[c])
    );
    inserted += rowCount;
  }
  return inserted;
}

let inTransaction = false;
try {
  console.log('Conectando ao Supabase...');
  await source.connect();
  console.log('Conectando ao Postgres local...');
  await target.connect();

  const users = await source.query(
    `select id, lower(email) as email, encrypted_password as password_hash, created_at
       from auth.users
      where email is not null and encrypted_password is not null and encrypted_password <> ''`
  );
  const data = {};
  for (const t of TABLES) {
    data[t.name] = (await source.query(`select ${t.cols.join(', ')} from public.${t.name}`)).rows;
  }

  await target.query('begin');
  inTransaction = true;
  const report = [];
  const insertedUsers = await insertRows('users', ['id', 'email', 'password_hash', 'created_at'], users.rows);
  report.push({ tabela: 'users', noSupabase: users.rows.length, importadas: insertedUsers });
  for (const t of TABLES) {
    const n = await insertRows(t.name, t.cols, data[t.name]);
    report.push({ tabela: t.name, noSupabase: data[t.name].length, importadas: n });
  }
  await target.query('commit');
  inTransaction = false;

  console.log('\nImportação concluída:');
  console.table(report);
  console.log('Linhas que já existiam no banco local foram mantidas como estavam.');
} catch (err) {
  if (inTransaction) await target.query('rollback').catch(() => {});
  console.error('\nErro na importação (nada foi gravado):', err.message);
  if (err.code === '23505') console.error('Já existe um usuário local com um desses e-mails, mas com outro ID.');
  process.exitCode = 1;
} finally {
  await source.end().catch(() => {});
  await target.end().catch(() => {});
}
