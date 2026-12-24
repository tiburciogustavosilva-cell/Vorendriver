// Frase falada → campos do dia. Ex.: "fiz 280, 60 de gasolina, 150 km" → { amount: 280, fuel: 60, km_total: 150 }
// Nada é salvo daqui: o app só preenche os campos para a pessoa conferir.

const WORDS = {
  dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19,
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
  cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700,
  oitocentos: 800, novecentos: 900,
};
// Quanto ainda cabe depois de cada parte: "duzentos" aceita até 99, "oitenta" até 9, "doze" não aceita nada
const room = (n) => (n >= 100 ? 99 : n >= 20 ? 9 : 0);

// "duzentos e oitenta e sessenta de gasolina" → "280 e 60 de gasolina"
function wordsToDigits(text) {
  const out = [];
  let total = null; // número sendo montado
  let left = 0;
  const flush = () => {
    if (total != null) out.push(String(total));
    total = null;
  };
  const tokens = text.split(/\s+/);
  for (let i = 0; i < tokens.length; i++) {
    const [, word, tail] = tokens[i].match(/^([a-z]*)(.*)$/);
    const value = WORDS[word] ?? (total != null && /^uma?$/.test(word) ? 1 : undefined);
    if (value != null) {
      if (total == null || value > left) {
        flush();
        total = value;
      } else total += value;
      left = room(value);
    } else if (word === 'mil') {
      total = (total ?? 1) * 1000;
      left = 999;
    } else if (word === 'e' && !tail && total != null && (WORDS[tokens[i + 1]?.match(/^[a-z]*/)[0]] ?? Infinity) <= left) {
      continue; // "duzentos E oitenta"
    } else if (word === 'e' && !tail && total != null && left && /^uma?\b/.test(tokens[i + 1] || '')) {
      continue; // "vinte E um"
    } else {
      flush();
      out.push(tokens[i]);
      continue;
    }
    if (tail) {
      flush();
      out[out.length - 1] += tail;
    }
  }
  flush();
  return out.join(' ');
}

function clean(text) {
  const plain = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/r\$/g, ' ')
    .replace(/\bnoventa e nove (pop|app)\b/g, 'app')
    .replace(/\b(na|no|da|do|pela|pelo) (99|noventa e nove)( ?pop)?\b/g, 'na app')
    .replace(/\b99 ?pop\b/g, 'app');
  return wordsToDigits(plain.replace(/\s+/g, ' ').trim())
    .replace(/(\d)\.(?=\d{3}\b)/g, '$1') // 1.250 → 1250
    .replace(/(\d+) mil\b/g, (_, n) => `${n}000`)
    .replace(/(\d+)(?: reais)? e (\d{1,2}) centavos/g, (_, a, b) => `${a},${b.padStart(2, '0')}`)
    .replace(/(\d+) ?(?:h|horas?) e meia\b/g, '$1,5 horas')
    .replace(/(\d+) e meia horas?\b/g, '$1,5 horas')
    .replace(/(\d+) ?(?:h|:) ?([0-5]\d)\b/g, (_, h, m) => `${String(Math.round((Number(h) + m / 60) * 100) / 100).replace('.', ',')} horas`)
    .replace(/(\d+) horas? e (\d{1,2}) min\w*/g, (_, h, m) => `${String(Math.round((Number(h) + m / 60) * 100) / 100).replace('.', ',')} horas`);
}

const FUEL = '(?:gasolina|combustivel|etanol|alcool|gnv|diesel|gas\\b|posto|tanque|recarga|energia|eletroposto|carregador)';
const AFTER = {
  km: /^ ?(?:km|kms|quilometros?|kilometros?)\b/,
  empty: /^ ?(?:km|kms|quilometros?|kilometros?)?,? (?:rodad\w+ )?(?:vazi\w+|sem (?:passageiro|pedido|corrida))/,
  hours: /^ ?(?:h|hs|hrs|horas?)\b/,
  fuel: new RegExp(`^,? ?(?:reais |conto )?(?:(?:de|no|na|em|com|pra|para|pro) (?:a |o )?)?${FUEL}`),
  app: /^ ?(?:reais )?(?:na|no|da|do|pela|pelo) (?:uber|app|indrive|ifood|lalamove|rappi|loggi)\b/,
};
const BEFORE = {
  // sem passar por vírgula: em "carreguei em casa, 280 reais" o 280 não é da recarga
  fuel: new RegExp(`(?:${FUEL},? ?|(?:${FUEL}|abasteci|abastecimento|carreguei)[^\\d,]*)$`),
  km: /(?:rodei|andei|km)(?: uns| so)? ?$/,
  hours: /trabalhei(?: umas| so)? ?$/,
  amount: /(?:fiz|faturei|ganhei|tirei|deu|faturamento|total)(?: de| uns| hoje| ontem| so| total)* ?$/,
};

export function parseSpeech(text) {
  const s = clean(text || '').replace(new RegExp(`\\bsem ${FUEL}`, 'g'), '');
  const out = {};
  const add = (field, value) => {
    if (out[field] == null) out[field] = value;
  };
  let consumed = 0; // até onde o texto já foi usado como unidade de um número anterior
  for (const m of s.matchAll(/\d+(?:[.,]\d+)?/g)) {
    const value = Number(m[0].replace(',', '.'));
    const end = m.index + m[0].length;
    const after = s.slice(end);
    const before = s.slice(consumed, m.index);
    const take = (re) => {
      const hit = after.match(re);
      if (hit) consumed = end + hit[0].length;
      return Boolean(hit);
    };
    consumed = end;
    if (take(AFTER.empty)) add('km_empty', value);
    else if (take(AFTER.km)) add('km_total', value);
    else if (take(AFTER.hours)) add('hours', value);
    else if (take(AFTER.app)) out.amount = (out.amount || 0) + value; // "180 na Uber e 95 na 99": soma
    else if (BEFORE.amount.test(before)) add('amount', value);
    else if (BEFORE.km.test(before)) add('km_total', value);
    else if (BEFORE.hours.test(before)) add('hours', value);
    else if (BEFORE.fuel.test(before)) add('fuel', value);
    else if (take(AFTER.fuel)) add('fuel', value);
    else add('amount', value);
  }
  if (!Object.keys(out).length) return null;
  if (/\bontem\b/.test(s)) out.when = 'ontem';
  else if (/\bhoje\b/.test(s)) out.when = 'hoje';
  return out;
}
