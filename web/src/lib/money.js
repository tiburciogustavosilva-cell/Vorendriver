// Leitura de números digitados no padrão brasileiro: "1.234,56", "1234,5", "1234.5", "R$ 80".
// Devolve null quando o campo está vazio e NaN quando não dá para entender.
export function parseNumberBR(text) {
  if (text == null) return null;
  let s = String(text).trim().replace(/^R\$\s*/i, '').replace(/\s/g, '');
  if (!s) return null;
  if (!/^-?[\d.,]+$/.test(s)) return NaN;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) {
    // O último separador é o decimal; o outro é de milhar
    s = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (lastComma >= 0) {
    s = (s.match(/,/g).length > 1 ? s.replace(/,/g, '') : s.replace(',', '.'));
  } else if (lastDot >= 0 && (s.match(/\./g).length > 1 || /\.\d{3}$/.test(s))) {
    // "1.234" ou "1.234.567": ponto de milhar
    s = s.replace(/\./g, '');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

// Número → texto para editar no campo ("1234.5" → "1234,50"; inteiros sem casas)
export function toInputBR(value, decimals = 2) {
  if (value == null || value === '' || Number.isNaN(Number(value))) return '';
  const n = Number(value);
  return Number.isInteger(n) ? String(n) : n.toFixed(decimals).replace('.', ',');
}
