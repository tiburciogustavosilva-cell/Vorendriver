import jwt from 'jsonwebtoken';
import { HttpError } from './errors.js';

const SECRET = process.env.JWT_SECRET;
if (!SECRET || SECRET.length < 16) {
  console.error('JWT_SECRET não definido (ou muito curto) em server/.env.');
  process.exit(1);
}

export const COOKIE_NAME = 'financa_session';
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 dias

export function setSessionCookie(res, user) {
  const token = jwt.sign({ sub: user.id, email: user.email }, SECRET, { expiresIn: MAX_AGE_SECONDS });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: MAX_AGE_SECONDS * 1000,
    path: '/',
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, { path: '/' });
}

export function readSession(req) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, SECRET);
    return { id: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}

export function requireAuth(req, _res, next) {
  const user = readSession(req);
  if (!user) return next(new HttpError(401, 'Sessão expirada. Entre novamente.'));
  req.user = user;
  req.userId = user.id;
  next();
}
