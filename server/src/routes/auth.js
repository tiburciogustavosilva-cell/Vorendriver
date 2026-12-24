import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db.js';
import { asyncHandler, HttpError } from '../errors.js';
import { parse, schemas } from '../validation.js';
import { clearSessionCookie, readSession, requireAuth, setSessionCookie } from '../auth.js';
import { TRIAL_DAYS } from '../billing.js';

const router = Router();

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { email, password } = parse(schemas.credentials, req.body);
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await query(
      `insert into users (email, password_hash, trial_ends_at) values ($1, $2, now() + make_interval(days => $3))
       on conflict (email) do nothing
       returning id, email, profession, electric, tutorial_seen`,
      [email, hash, TRIAL_DAYS]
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
    const { rows } = await query('select id, email, profession, electric, tutorial_seen, password_hash from users where email = $1', [email]);
    const user = rows[0];
    const ok = user && (await bcrypt.compare(password, user.password_hash));
    if (!ok) throw new HttpError(401, 'E-mail ou senha incorretos.');
    setSessionCookie(res, user);
    res.json({ user: { id: user.id, email: user.email, profession: user.profession, electric: user.electric, tutorial_seen: user.tutorial_seen } });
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
    const { rows } = await query('select id, email, profession, electric, tutorial_seen from users where id = $1', [session.id]);
    if (!rows.length) {
      clearSessionCookie(res);
      return res.json({ user: null });
    }
    res.json({ user: rows[0] });
  })
);

router.put(
  '/profession',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { profession, electric } = parse(schemas.profession, req.body);
    const { rows } = await query(
      `update users set profession = $2, electric = coalesce($3::boolean, electric) where id = $1
       returning id, email, profession, electric, tutorial_seen`,
      [req.userId, profession, electric ?? null]
    );
    if (!rows.length) throw new HttpError(401, 'Sessão expirada. Entre novamente.');
    res.json({ user: rows[0] });
  })
);

// Fechou ou terminou o tutorial: ele não abre mais sozinho, em nenhum aparelho
router.put(
  '/tutorial',
  requireAuth,
  asyncHandler(async (req, res) => {
    await query('update users set tutorial_seen = true where id = $1', [req.userId]);
    res.status(204).end();
  })
);

export default router;
