import { daysInMonth, isCurrentMonth, sum, toISODate } from './format.js';

export const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export const isUber = (e) => e.category === 'Uber' || /uber/i.test(e.description);
export const isFuel = (e) => e.category === 'Combustível' || e.category === 'Recarga';
/** Gasto criado junto com um dia rodado (não é um gasto que a pessoa lança à parte). */
export const isDayFuel = (e) => e.description === 'Combustível Uber' || e.description === 'Recarga Uber';
export const isMaintenance = (e) => e.category === 'Manutenção';
export const isVehicle = (e) => e.category === 'Veículo';

// Faturamento da Uber por dia (opcionalmente só até uma data)
export function uberByDay(income, untilIso) {
  const map = new Map();
  for (const e of income) {
    if (!isUber(e) || (untilIso && e.received_on > untilIso)) continue;
    map.set(e.received_on, (map.get(e.received_on) || 0) + Number(e.amount));
  }
  return map;
}

// ---------------------------------------------------------------
//  Datas e dias de trabalho
// ---------------------------------------------------------------
export const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const diffDays = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / 86400000);
// daysOff: dias da semana (0 a 6) e também datas YYYY-MM-DD marcadas como "Não rodei"
export const isDayOff = (d, daysOff) => daysOff.includes(d.getDay()) || daysOff.includes(toISODate(d));

// Dias de trabalho entre from e to (os dois inclusos), pulando as folgas
export function countWorkDays(from, to, daysOff) {
  let n = 0;
  for (let d = startOfDay(from); d <= to; d = addDays(d, 1)) if (!isDayOff(d, daysOff)) n++;
  return n;
}

export function nextWorkDay(from, daysOff) {
  for (let i = 0; i < 14; i++) {
    const d = addDays(from, i);
    if (!isDayOff(d, daysOff)) return d;
  }
  return from;
}

// ---------------------------------------------------------------
//  Manutenção: custo por km (ex.: pneus R$ 1.600 a cada 40.000 km = R$ 0,04/km)
// ---------------------------------------------------------------
export const itemRatePerKm = (item) => Number(item.cost) / Number(item.interval_km);
export const maintenanceRatePerKm = (items) => items.reduce((acc, it) => acc + itemRatePerKm(it), 0);

// ---------------------------------------------------------------
//  Indicadores e lucro real do mês selecionado
// ---------------------------------------------------------------
// logs: dias rodados do mês (GET /uber/days); data: lançamentos do mês
export function monthDriverStats({ logs, data, settings, maintRate, year, month }) {
  const N = daysInMonth(year, month);
  const current = isCurrentMonth(year, month);
  const elapsed = current ? new Date().getDate() : N;
  // parte do mês já passada (custos mensais proporcionais)
  return { current, elapsed, N, ...driverStats({ logs, data, settings, maintRate, share: elapsed / N }) };
}

// Os mesmos indicadores para qualquer período. share: quantos meses de custo mensal contam (1 = um mês inteiro)
export function driverStats({ logs, data, settings, maintRate, share }) {
  const revenue = sum(data.income.filter(isUber));
  const fuel = sum(data.daily.filter(isFuel));
  const km = logs.reduce((a, l) => a + Number(l.km_total || 0), 0);
  const maintenanceReserve = maintRate * km;
  const maintenanceSpent = sum(data.daily.filter(isMaintenance));
  const depreciation = ((Number(settings.car_value) * Number(settings.depreciation_pct)) / 100 / 12) * share;
  const vehicleFixed = sum(data.fixed.filter((f) => f.active && isVehicle(f))) * share;
  const vehicleDaily = sum(data.daily.filter(isVehicle));
  const vehicle = vehicleFixed + vehicleDaily;
  const profit = revenue - fuel - maintenanceReserve - depreciation - vehicle;

  // Indicadores por km e por hora: só com os dias que têm km / horas lançados
  const withKm = logs.filter((l) => Number(l.km_total) > 0);
  const kmLogged = withKm.reduce((a, l) => a + Number(l.km_total), 0);
  const withEmpty = withKm.filter((l) => l.km_empty != null);
  const emptyShare = withEmpty.length
    ? withEmpty.reduce((a, l) => a + Number(l.km_empty), 0) / withEmpty.reduce((a, l) => a + Number(l.km_total), 0)
    : null;
  const withHours = logs.filter((l) => Number(l.hours) > 0);
  const hours = withHours.reduce((a, l) => a + Number(l.hours), 0);
  const fixedCosts = depreciation + vehicle; // custos que não dependem do dia

  const revenuePerKm = kmLogged ? sum(withKm.map((l) => ({ amount: l.revenue }))) / kmLogged : null;
  const costPerKm = kmLogged
    ? sum(withKm.map((l) => ({ amount: l.fuel }))) / kmLogged + maintRate + (km ? fixedCosts / km : 0)
    : null;
  const revenuePerHour = hours ? sum(withHours.map((l) => ({ amount: l.revenue }))) / hours : null;
  const hoursKm = withHours.reduce((a, l) => a + Number(l.km_total || 0), 0);
  const costPerHour = hours
    ? (sum(withHours.map((l) => ({ amount: l.fuel }))) + maintRate * hoursKm) / hours + fixedCosts / hours
    : null;

  return {
    revenue, fuel, km, hours, maintenanceReserve, maintenanceSpent,
    maintenanceBalance: maintenanceReserve - maintenanceSpent,
    depreciation, vehicle, vehicleFixed, vehicleDaily, profit,
    daysLogged: logs.length,
    revenuePerKm, costPerKm,
    profitPerKm: revenuePerKm != null ? revenuePerKm - costPerKm : null,
    revenuePerHour, costPerHour,
    profitPerHour: revenuePerHour != null ? revenuePerHour - costPerHour : null,
    emptyShare,
  };
}
