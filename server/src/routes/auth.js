import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db.js';
import { asyncHandler, HttpError } from '../errors.js';
import { parse, schemas } from '../validation.js';
import { clearSessionCookie, readSession, setSessionCookie } from '../auth.js';

const router = Router();

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { email, password } = parse(schemas.credentials, req.body);
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await query(
      `insert into users (email, password_hash) values ($1, $2)
       on conflict (email) do nothing
       returning id, email`,
      [email, hash]
    );
    if (!rows.length) throw new HttpError(409, 'Este e-mail já está cadastrado. Faça login.');
    setSessionCookie(res, rows[0]);
    res.status(201).json({ user: rows[0] });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const { rows } = await query('select id, email, password_hash from users where email = $1', [email]);
    const user = rows[0];
    const ok = user && (await bcrypt.compare(password, user.password_hash));
    if (!ok) throw new HttpError(401, 'E-mail ou senha incorretos.');
    setSessionCookie(res, user);
    res.json({ user: { id: user.id, email: user.email } });
  })
);

router.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.status(204).end();
});

router.get(
  '/me',
  asyncHandler(async (req, res) => {
    const session = readSession(req);
    if (!session) return res.json({ user: null });
    // Confere se o usuário ainda existe
    const { rows } = await query('select id, email from users where id = $1', [session.id]);
    if (!rows.length) {
      clearSessionCookie(res);
      return res.json({ user: null });
    }
    res.json({ user: rows[0] });
  })
);

export default router;
