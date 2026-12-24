// Cálculos do simulador: etanol x gasolina, casa x eletroposto e alugar x financiar

/**
 * Etanol ou gasolina pelo consumo real: custo por km = preço do litro ÷ km por litro.
 * kmPerMonth: km rodados em um mês (km/dia × dias de trabalho).
 */
export function compareFuels({ priceGas, priceEthanol, kmlGas, kmlEthanol, kmPerMonth }) {
  const ok = priceGas > 0 && priceEthanol > 0 && kmlGas > 0 && kmlEthanol > 0;
  if (!ok) return null;
  const perKmGas = priceGas / kmlGas;
  const perKmEthanol = priceEthanol / kmlEthanol;
  const best = perKmEthanol < perKmGas ? 'etanol' : 'gasolina';
  return {
    perKmGas,
    perKmEthanol,
    best,
    savingPerKm: Math.abs(perKmGas - perKmEthanol),
    savingPerMonth: Math.abs(perKmGas - perKmEthanol) * kmPerMonth,
    priceRatio: priceEthanol / priceGas, // regra dos 70% (só referência)
    breakEvenRatio: kmlEthanol / kmlGas, // para o SEU carro, etanol compensa abaixo desta relação de preço
    breakEvenEthanolPrice: priceGas * (kmlEthanol / kmlGas),
  };
}

// Consumo real (km/l) a partir dos registros: km rodado ÷ (gasto com combustível ÷ preço do litro)
export function realConsumption(logs, pricePerLiter) {
  const withBoth = logs.filter((l) => Number(l.km_total) > 0 && Number(l.fuel) > 0);
  if (!withBoth.length || !(pricePerLiter > 0)) return null;
  const km = withBoth.reduce((a, l) => a + Number(l.km_total), 0);
  const liters = withBoth.reduce((a, l) => a + Number(l.fuel), 0) / pricePerLiter;
  return { kml: km / liters, km, liters, days: withBoth.length };
}

/** Recarga em casa ou no eletroposto: custo por km = preço do kWh ÷ km por kWh. */
export function compareCharging({ home, station, kmPerKwh, kmPerDay, days }) {
  if (!(home > 0 && station > 0 && kmPerKwh > 0)) return null;
  const perKmHome = home / kmPerKwh;
  const perKmStation = station / kmPerKwh;
  return {
    perKmHome,
    perKmStation,
    best: home <= station ? 'casa' : 'eletroposto',
    savingPerMonth: Math.abs(perKmHome - perKmStation) * kmPerDay * days,
  };
}

// Parcela fixa (tabela Price)
export function installment(principal, ratePerMonth, months) {
  if (principal <= 0 || months <= 0) return 0;
  if (!ratePerMonth) return principal / months;
  return (principal * ratePerMonth) / (1 - (1 + ratePerMonth) ** -months);
}

/**
 * Alugar x financiar, no mesmo prazo (meses):
 * - Financiar: entrada + parcelas + seguro + IPVA + manutenção + o que a entrada renderia − valor de revenda no fim.
 * - Alugar: aluguel semanal (+ manutenção e seguro, se o aluguel não incluir).
 * Devolve o custo total e o custo médio por mês de cada opção.
 */
export function rentVsFinance(p) {
  const n = Math.max(1, Math.round(p.months));
  const price = p.carPrice;
  const down = Math.min(p.downPayment, price);
  const rate = p.interestPct / 100;
  const parcela = installment(price - down, rate, n);
  const years = n / 12;
  const insurance = p.insurancePerYear * years;
  const ipva = price * (p.ipvaPct / 100) * years;
  const maintenance = p.maintenancePerMonth * n;
  const opportunity = down * ((1 + p.yieldPct / 100) ** n - 1);
  const resale = price * (1 - p.depreciationPct / 100) ** years;
  const financeTotal = down + parcela * n + insurance + ipva + maintenance + opportunity - resale;

  const rentPerMonth = (p.rentPerWeek * 52) / 12;
  const rentTotal =
    rentPerMonth * n + (p.rentIncludesMaintenance ? 0 : maintenance) + (p.rentIncludesInsurance ? 0 : insurance);

  return {
    n, parcela, insurance, ipva, maintenance, opportunity, resale,
    financeTotal, financePerMonth: financeTotal / n,
    // quanto sai do bolso por mês durante o financiamento (sem contar a revenda)
    financeCashPerMonth: parcela + p.insurancePerYear / 12 + (price * p.ipvaPct) / 100 / 12 + p.maintenancePerMonth,
    rentTotal, rentPerMonth: rentTotal / n,
    best: financeTotal < rentTotal ? 'financiar' : 'alugar',
    difference: Math.abs(financeTotal - rentTotal),
  };
}

/** Preço de uma corrida por fora. unit: km | min | hora. Sem valor ou sem medida, devolve null. */
export function ridePrice({ unit, rate, km, min }) {
  const amount = { km, min, hora: min / 60 }[unit];
  return rate > 0 && amount > 0 ? rate * amount : null;
}
