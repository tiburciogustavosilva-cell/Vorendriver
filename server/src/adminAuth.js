/**
 * Login dos administradores (/admin), separado do login dos usuários:
 *  - outro cookie (voren_admin), só enviado para /api/admin, válido por 12 horas;
 *  - outra chave de assinatura: o cookie de um usuário nunca vale como administrador;
 *  - a cada pedido o administrador é relido no banco: desativado (active = false) perde o acesso na hora.
 */
import jwt from 'jsonwebtoken';
import { query } from './db.js';
import { HttpError } from './errors.js';

export const ADMIN_COOKIE = 'voren_admin';
const COOKIE_PATH = '/api/admin';
const MAX_AGE_SECONDS = 60 * 60 * 12;
const AUDIENCE = 'voren-admin';
const secret = () => `${process.env.JWT_SECRET}:admin`;

export function setAdminCookie(res, admin) {
  const token = jwt.sign({ sub: admin.id }, secret(), { expiresIn: MAX_AGE_SECONDS, audience: AUDIENCE });
  res.cookie(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    maxAge: MAX_AGE_SECONDS * 1000,
    path: COOKIE_PATH,
  });
}

export function clearAdminCookie(res) {
  res.clearCookie(ADMIN_COOKIE, { path: COOKIE_PATH });
}

/** Administrador da sessão (relido no banco) ou null. */
export async function readAdmin(req) {
  const token = req.cookies?.[ADMIN_COOKIE];
  if (!token) return null;
  let id;
  try {
    id = jwt.verify(token, secret(), { audience: AUDIENCE }).sub;
  } catch {
    return null;
  }
  const { rows } = await query('select id, email, name from admins where id = $1 and active', [id]);
  return rows[0] || null;
}

export async function requireAdmin(req, _res, next) {
  try {
    const admin = await readAdmin(req);
    if (!admin) return next(new HttpError(401, 'Sessão de administrador expirada. Entre novamente.'));
    req.admin = admin;
    next();
  } catch (err) {
    next(err);
  }
}

// Senha errada 5 vezes seguidas no mesmo e-mail: bloqueia esse e-mail por 15 minutos
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;
const fails = new Map();

export function checkLock(email) {
  const f = fails.get(email);
  if (f?.until && f.until > Date.now()) {
    const min = Math.ceil((f.until - Date.now()) / 60000);
    throw new HttpError(429, `Muitas tentativas erradas. Tente de novo em ${min} minuto${min > 1 ? 's' : ''}.`);
  }
}

export function registerFail(email) {
  const f = fails.get(email);
  const n = (f?.until && f.until <= Date.now() ? 0 : f?.n || 0) + 1;
  fails.set(email, { n, until: n >= MAX_FAILS ? Date.now() + LOCK_MS : null });
  if (fails.size > 5000) fails.clear(); // não deixa a lista crescer sem fim
}

export const clearFails = (email) => fails.delete(email);
