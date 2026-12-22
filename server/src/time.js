// Datas no fuso do usuário (padrão America/Sao_Paulo)
export const DEFAULT_TZ = 'America/Sao_Paulo';

export function isValidTimeZone(tz) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

// Data (YYYY-MM-DD), hora, minuto e dia da semana (0 = domingo) no fuso informado
export function localParts(date = new Date(), tz = DEFAULT_TZ) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value])
  );
  const iso = `${parts.year}-${parts.month}-${parts.day}`;
  return { iso, hour: Number(parts.hour), minute: Number(parts.minute), weekday: weekdayOf(iso) };
}

// Aritmética de datas em texto YYYY-MM-DD (sem fuso: meio-dia UTC evita erro de horário de verão)
const toUTC = (iso) => new Date(`${iso}T12:00:00Z`);
export const addDaysIso = (iso, n) => {
  const d = toUTC(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const diffDaysIso = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 86400000);
export const weekdayOf = (iso) => toUTC(iso).getUTCDay();
// Segunda-feira da semana da data
export const mondayOf = (iso) => addDaysIso(iso, -((weekdayOf(iso) + 6) % 7));
