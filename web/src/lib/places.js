// Endereços e rotas, direto do navegador: os serviços limitam as buscas por IP, e assim cada pessoa tem o próprio limite.
// ponytail: servidores públicos e grátis do OpenStreetMap (Photon e OSRM), sem garantia e sem trânsito.
// Com muitos usuários ou uso comercial, trocar por um serviço contratado (Google, Mapbox) ou servidor próprio.
const PHOTON = 'https://photon.komoot.io/api/';
const OSRM = 'https://router.project-osrm.org/route/v1/driving/';
// Pontos que repetem o nome do lugar e só atrapalham a lista
const HIDDEN = ['!amenity:bicycle_parking', '!amenity:bicycle_rental', '!highway:bus_stop', '!public_transport', '!railway:stop'];

async function getJson(url, retry = true) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const data = await res.json();
    if (res.ok || data.code === 'NoRoute') return data;
  } catch {
    // sem internet, fora do ar ou buscas demais em sequência
  }
  if (!retry) throw new Error('O mapa não respondeu. Tente de novo ou digite a distância e o tempo.');
  await new Promise((r) => setTimeout(r, 1200));
  return getJson(url, false);
}

/** "Rua Augusta 1507, São Paulo" → ["Rua Augusta, São Paulo", "1507"]. Número que faz parte do nome fica: "Rua 25 de Março", "BR 101". */
export function splitNumber(text) {
  const number = /(?<=\p{L}{2})(?<!(?:^|\s)(?:rua|av|avenida|travessa|alameda|br|km|quadra|qd|lote|bloco|setor)\.?),?\s+(\d{1,5})(?!\s+de\s)(?=[\s,]|$)/iu;
  const m = text.match(number);
  return m ? [text.replace(number, ''), m[1]] : [text, null];
}

async function search(q, near) {
  const p = new URLSearchParams({ q, limit: '8', countrycode: 'BR', ...near });
  HIDDEN.forEach((tag) => p.append('osm_tag', tag));
  const { features = [] } = await getJson(`${PHOTON}?${p}`);
  return features.map(({ properties: f, geometry }) => {
    const street = f.street && [f.street, f.housenumber].filter(Boolean).join(', ');
    return {
      label: f.name || street || f.city,
      detail: [...new Set([f.name && street, f.district, f.city, f.state])].filter((x) => x && x !== f.name).join(', '),
      street: f.street || f.name,
      isStreet: f.type === 'street',
      number: f.housenumber,
      lon: geometry.coordinates[0],
      lat: geometry.coordinates[1],
    };
  });
}

/**
 * Junta a busca com número e a busca só pela rua. Número exato só vale na rua pedida; depois vem a rua,
 * com "missing" = número que ficou de fora. Sem repetidos, no máximo 5.
 */
export function mergePlaces(places, streets, number) {
  const exact = places.filter((p) => p.number === number && streets.some((s) => s.street === p.street));
  const all = number ? [...exact, ...streets.map((s) => (s.isStreet ? { ...s, missing: number } : s)), ...places] : places;
  const seen = new Set();
  return all
    .filter((p) => {
      const key = `${p.label}|${p.detail}`;
      return !seen.has(key) && seen.add(key);
    })
    .slice(0, 5);
}

/** CEP, com ou sem o número da casa: "01310-100", "01310100, 1000" → { cep, number }. Senão, null. */
export function parseCep(text) {
  const m = text.trim().match(/^(\d{2})\.?(\d{3})-?(\d{3})(?:[\s,]+(\d{1,5}))?$/);
  return m && { cep: m[1] + m[2] + m[3], number: m[4] || null };
}

async function searchCep({ cep, number }) {
  const a = await getJson(`https://viacep.com.br/ws/${cep}/json/`);
  if (a.erro) throw new Error('CEP não encontrado. Confira os números ou digite o endereço.');
  const city = `${a.localidade}, ${a.uf}`;
  if (!a.logradouro) return (await search(city)).slice(0, 1); // cidade pequena: um CEP só para a cidade toda
  const street = number ? `${a.logradouro} ${number}` : a.logradouro;
  let all = [];
  for (const q of [`${street}, ${a.bairro}, ${city}`, `${street}, ${city}`]) {
    all = await findPlaces(q);
    // Só a rua do CEP: sem os comércios que ficam nela
    const found = all.filter((p) => p.isStreet || (number && p.number === number));
    if (found.length) return found;
  }
  return all; // praça ou largo: o mapa não trata como rua
}

/** Sugestões para o que foi digitado: nome, endereço ou CEP. near: { lat, lon } puxa os resultados para perto. */
export async function findPlaces(q, near) {
  const cep = parseCep(q);
  if (cep) return searchCep(cep);
  const [streetOnly, number] = splitNumber(q);
  const [places, streets] = await Promise.all([search(q, near), number ? search(streetOnly, near) : []]);
  return mergePlaces(places, streets, number);
}

/** Distância e tempo de carro entre dois pontos. */
export async function findRoute(from, to) {
  const { routes } = await getJson(`${OSRM}${from.lon},${from.lat};${to.lon},${to.lat}?overview=false`);
  if (!routes?.length) throw new Error('Não achei um caminho de carro entre esses dois lugares.');
  return { km: routes[0].distance / 1000, min: routes[0].duration / 60 };
}
