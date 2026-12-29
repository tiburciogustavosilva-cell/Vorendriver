// Roda depois do `vite build` (npm run build). Deixa o site pronto para o Google:
// - dist/index.html: o site (/) já em HTML, com descrição, imagem de compartilhamento e dados estruturados
// - dist/app.html: a página vazia de sempre, para /login, /cadastro e /painel (fora da busca)
// - dist/robots.txt e dist/sitemap.xml
// Endereço do site: SITE_URL (padrão https://driver.voren.tech).
import { readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

const SITE = (process.env.SITE_URL || 'https://driver.voren.tech').replace(/\/$/, '');
const root = join(import.meta.dirname, '..');
// PRERENDER_DIST / PRERENDER_TMP: para testar sem mexer em web/ (o dev server observa a pasta)
const dist = process.env.PRERENDER_DIST || join(root, 'dist');
const tmp = process.env.PRERENDER_TMP || join(root, '.prerender');

const TITLE = 'Controle financeiro para motorista de aplicativo | Voren Driver';
const DESCRIPTION =
  'App de gestão financeira para motorista de aplicativo e motoboy: meta diária, controle de gastos, dívidas e lucro real. Saiba quanto rodar por dia. 7 dias grátis.';
// O Google não usa a tag keywords para ranquear (vale o texto da página), mas outros buscadores ainda leem
const KEYWORDS = [
  'motorista de aplicativo', 'controle financeiro motorista de aplicativo', 'gestão financeira para motorista', 'app para motorista de aplicativo',
  'motorista com dívidas', 'motorista endividado', 'quanto rodar por dia', 'meta diária motorista', 'lucro real motorista',
  'custo por km', 'controle de gastos uber', 'motorista uber', 'motorista 99', 'indrive', 'planilha motorista de aplicativo',
  'motoboy', 'entregador', 'controle financeiro motoboy', 'finanças motorista',
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// 1. Compila só o site para rodar no Node
await build({
  root,
  logLevel: 'warn',
  cacheDir: join(tmp, '.vite'), // não mexe no cache do dev server (web/node_modules/.vite)
  build: { ssr: 'src/landing/entry-server.jsx', outDir: tmp, emptyOutDir: true },
  ssr: { noExternal: true }, // tudo num arquivo só: roda de qualquer pasta
});
const entry = await import(pathToFileURL(join(tmp, 'entry-server.js')).href);
const body = entry.render();

const price = entry.PRICE.replace(',', '.');
const jsonLd = [
  {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Voren Driver',
    url: `${SITE}/`,
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'Web, Android, iOS',
    description: DESCRIPTION,
    inLanguage: 'pt-BR',
    keywords: KEYWORDS.join(', '),
    offers: { '@type': 'Offer', price, priceCurrency: 'BRL', description: `${entry.TRIAL_DAYS} dias grátis, depois R$ ${entry.PRICE} por mês` },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: entry.FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  },
];

const head = `<title>${esc(TITLE)}</title>
  <meta name="description" content="${esc(DESCRIPTION)}" />
  <meta name="keywords" content="${esc(KEYWORDS.join(', '))}" />
  <link rel="canonical" href="${SITE}/" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="pt_BR" />
  <meta property="og:site_name" content="Voren Driver" />
  <meta property="og:url" content="${SITE}/" />
  <meta property="og:title" content="Quanto você precisa fazer hoje? | Voren Driver" />
  <meta property="og:description" content="${esc(DESCRIPTION)}" />
  <meta property="og:image" content="${SITE}/og-image.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="Voren Driver: a meta do dia para motorista de aplicativo e motoboy" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="Quanto você precisa fazer hoje? | Voren Driver" />
  <meta name="twitter:description" content="${esc(DESCRIPTION)}" />
  <meta name="twitter:image" content="${SITE}/og-image.png" />
  <script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>`;

// 2. As duas páginas
const shell = await readFile(join(dist, 'index.html'), 'utf8');
if (!shell.includes('<div id="root"></div>') || !shell.includes('<title>Voren Driver</title>')) {
  throw new Error('prerender: index.html compilado não tem <div id="root"></div> ou <title>Voren Driver</title>');
}
const app = shell.replace('<meta charset="UTF-8" />', '<meta charset="UTF-8" />\n  <meta name="robots" content="noindex" />');
const site = shell
  .replace('<title>Voren Driver</title>', head)
  .replace('<div id="root"></div>', `<div id="root" data-prerendered>${body}</div>`);
await writeFile(join(dist, 'app.html'), app);
await writeFile(join(dist, 'index.html'), site);

// 3. Robôs e mapa do site
const today = new Date().toISOString().slice(0, 10);
await writeFile(join(dist, 'robots.txt'), `User-agent: *\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`);
await writeFile(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE}/</loc><lastmod>${today}</lastmod></url>\n</urlset>\n`
);

await rm(tmp, { recursive: true, force: true });
console.log(`prerender: site pronto para ${SITE} (${Math.round(site.length / 1024)} KB)`);
