/* Páginas para o Google (SEO): geradas no servidor da Vercel a partir do Supabase.
 * Arquivos que começam com "_" não viram rotas; este é só a biblioteca comum. */
const SB_URL = 'https://osnjruiqgukplbvhuqfc.supabase.co';
// chave pública (anon): só lê imóveis publicados e configurações, conforme as regras (RLS) do banco
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9zbmpydWlxZ3VrcGxidmh1cWZjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIwODQ1NzIsImV4cCI6MjEwNzY2MDU3Mn0.KWP3upub6qo1knltOtI-oeIC6d-QGZ8vhJYIZ9xOsg0';

const REGIONS = {
  'aquiraz-riviera': { name: 'Aquiraz Riviera', city: 'Aquiraz', intro: 'O Aquiraz Riviera é o endereço mais desejado do litoral cearense: condomínio planejado à beira-mar, com campo de golfe de 18 buracos, lagos, praia, clube, alta gastronomia e segurança 24 horas, a cerca de 30 minutos de Fortaleza. Aqui você encontra lotes, casas e oportunidades de investimento selecionados pela corretora Camila Severiano, especialista no Riviera.' },
  'eusebio': { name: 'Eusébio', city: 'Eusébio', intro: 'O Eusébio reúne os condomínios mais procurados da Região Metropolitana de Fortaleza, como Alphaville, Cidade Alpha e Jardins do Lago: ruas arborizadas, ótimas escolas, comércio completo e acesso rápido pela CE-040. Veja casas em condomínio, duplex e casas térreas de alto padrão à venda no Eusébio.' },
  'aquiraz': { name: 'Aquiraz', city: 'Aquiraz', intro: 'Aquiraz, a primeira capital do Ceará, combina praias, natureza e condomínios em crescimento, como os do Jacundá, perto da CE-040. Casas duplex, sítios, lotes amplos e imóveis para morar ou investir em Aquiraz e arredores.' },
  'porto-das-dunas': { name: 'Porto das Dunas', city: 'Aquiraz', intro: 'Porto das Dunas, em Aquiraz, é um dos destinos de praia mais valorizados do Ceará, com flats e casas de praia de forte demanda de temporada: renda e lazer a minutos de Fortaleza.' },
  'caponga': { name: 'Caponga', city: 'Cascavel', intro: 'A Caponga, em Cascavel, tem clima de vila, mar calmo e casas de praia com ótimo custo-benefício, ideais para veraneio ou renda de temporada no litoral leste do Ceará.' },
  'taiba': { name: 'Taíba', city: 'São Gonçalo do Amarante', intro: 'A Taíba, em São Gonçalo do Amarante, é referência mundial em kitesurf, com ventos constantes e público internacional. Pousadas, casas de praia e negócios de turismo à venda na Taíba.' },
  'fortaleza': { name: 'Fortaleza', city: 'Fortaleza', intro: 'Casas e mansões à venda em Fortaleza, em bairros como Messejana, com amplos terrenos, privacidade e acesso rápido ao litoral leste e à Região Metropolitana.' }
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const brl = (v) => (v ? Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : 'Sob consulta');
const digits = (s) => String(s || '').replace(/\D/g, '');

function baseUrl(req) {
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'camila-severiano-site.vercel.app';
  return `https://${host}`;
}
const abs = (base, src) => (/^https?:\/\//.test(src) ? src : `${base}/${String(src).replace(/^\//, '')}`);

async function sb(path) {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` } });
  if (!r.ok) throw new Error('Supabase ' + r.status);
  return r.json();
}
async function loadProps() {
  const rows = await sb('cs_properties?select=id,data&published=eq.true&order=created_at.desc');
  return rows.map((x) => ({ ...x.data, id: x.id })).filter((p) => p.published !== false);
}
async function loadSettings() {
  try { const r = await sb('cs_settings?select=data&id=eq.main'); return (r[0] && r[0].data) || {}; } catch (e) { return {}; }
}

function waLink(settings, text) {
  let d = digits(settings.whatsapp || '5585996106765');
  if (d.length <= 11) d = '55' + d;
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}

function specsLine(p) {
  const out = [];
  const unit = /Pousada|Comercial/.test(p.type) ? 'unidades' : 'quartos';
  if (p.bedrooms) out.push(`${p.bedrooms} ${unit}`);
  if (p.suites) out.push(`${p.suites} suíte${p.suites > 1 ? 's' : ''}`);
  if (p.parking) out.push(`${p.parking} vagas`);
  if (p.area) out.push(`${String(p.area).replace('.', ',')} m² construídos`);
  if (p.land) out.push(`terreno de ${Number(p.land).toLocaleString('pt-BR')} m²`);
  return out.join(' · ');
}

function agentLd(base, settings) {
  return {
    '@context': 'https://schema.org', '@type': 'RealEstateAgent',
    name: 'Camila Severiano Imóveis', url: base + '/', image: base + '/assets/img/camila-retrato.jpg', logo: base + '/assets/icons/icon-512.png',
    telephone: '+' + (digits(settings.whatsapp) || '5585996106765'), email: settings.email || undefined,
    description: 'Corretora de imóveis especialista no Aquiraz Riviera, Eusébio, Aquiraz e litoral leste do Ceará.',
    address: { '@type': 'PostalAddress', addressLocality: 'Eusébio', addressRegion: 'CE', addressCountry: 'BR' },
    areaServed: Object.values(REGIONS).map((r) => ({ '@type': 'Place', name: `${r.name}, CE` })),
    sameAs: [`https://instagram.com/${settings.instagram || 'camilaseveriano_imoveis'}`],
    identifier: settings.creci || undefined
  };
}

function layout({ base, path, title, description, image, jsonld, body, settings }) {
  const url = base + path;
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="theme-color" content="#FBF8F3">
<meta property="og:type" content="website"><meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="Camila Severiano Imóveis">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">${image ? `<meta property="og:image" content="${esc(image)}">` : ''}
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/icons/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Manrope:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
:root{--ivory:#FBF8F3;--paper:#fff;--sand:#F4EDE3;--gold:#A87B45;--bronze:#6A4A30;--ink:#34261C;--muted:#857565;--sage:#56684B;--line:rgba(52,38,28,.12)}
*{box-sizing:border-box}body{margin:0;background:var(--ivory);color:var(--ink);font:16px/1.6 Manrope,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
a{color:inherit}img{max-width:100%;display:block}
.w{width:min(1120px,100% - 32px);margin-inline:auto}
header.t{border-bottom:1px solid var(--line);background:var(--ivory)}header.t .w{display:flex;align-items:center;justify-content:space-between;gap:12px;height:76px}
header.t img{height:48px;width:auto}.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:12px 20px;border-radius:999px;font-weight:700;text-decoration:none;font-size:15px}
.wa{background:#1F8F5F;color:#fff}.gh{border:1px solid var(--gold);color:var(--bronze);background:#fff}
h1,h2{font-family:'Cormorant Garamond',Georgia,serif;color:var(--bronze);font-weight:600;line-height:1.1;margin:0}h1{font-size:clamp(32px,5vw,52px)}h2{font-size:30px}
.crumb{font-size:13px;color:var(--muted);margin:22px 0 10px}.crumb a{text-decoration:none}
.lead{color:var(--muted);max-width:60em}.price{font-family:'Cormorant Garamond',Georgia,serif;font-size:38px;font-weight:600;color:var(--sage)}
.old{text-decoration:line-through;color:var(--muted);font-size:15px;margin-right:8px}
.gal{display:grid;grid-template-columns:2fr 1fr;gap:10px;margin:18px 0}.gal img{width:100%;height:100%;object-fit:cover;border-radius:14px;aspect-ratio:4/3}
.gal .more{display:grid;gap:10px}.gal .more img{aspect-ratio:auto;height:calc((100% - 10px)/2)}
.thumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:12px 0}.thumbs img{aspect-ratio:4/3;object-fit:cover;border-radius:10px;width:100%}
.box{background:#fff;border:1px solid var(--line);border-radius:18px;padding:20px;margin:16px 0}
.chips{display:flex;flex-wrap:wrap;gap:6px}.chips span{background:var(--sand);border-radius:99px;padding:6px 12px;font-size:13px;font-weight:600}
.cta{display:flex;gap:10px;flex-wrap:wrap;margin:16px 0}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:18px;margin:20px 0}
.card{background:#fff;border:1px solid var(--line);border-radius:16px;overflow:hidden;text-decoration:none;display:flex;flex-direction:column}
.card img{aspect-ratio:4/3;object-fit:cover;width:100%}.card div{padding:14px 16px;display:grid;gap:4px}
.card small{color:var(--sage);font-weight:800;letter-spacing:.1em;text-transform:uppercase;font-size:11px}.card b{font-family:'Cormorant Garamond',Georgia,serif;font-size:22px;color:var(--bronze);line-height:1.15}
.card span{color:var(--muted);font-size:13.5px}.card strong{font-family:'Cormorant Garamond',Georgia,serif;font-size:24px;color:var(--ink)}
.regs{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 0}.regs a{border:1px solid var(--line);border-radius:99px;padding:8px 14px;text-decoration:none;font-weight:600;font-size:14px;background:#fff}
footer{margin-top:40px;background:var(--ink);color:rgba(251,248,243,.8);padding:30px 0;font-size:14px}footer a{color:#EBD3A4}
@media(max-width:700px){.gal{grid-template-columns:1fr}.gal .more{display:none}}
</style>
${(jsonld || []).map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body>
<header class="t"><div class="w"><a href="/" aria-label="Camila Severiano Imóveis — início"><img src="/assets/img/logo.svg" alt="Camila Severiano · Corretora de Imóveis" width="230" height="60"></a>
<a class="btn wa" href="${esc(waLink(settings, 'Olá, Camila! Vim pelo seu site.'))}" target="_blank" rel="noopener">WhatsApp</a></div></header>
<main class="w">${body}</main>
<footer><div class="w">
<p><b>Camila Severiano · Corretora de Imóveis</b>${settings.creci ? ' · ' + esc(settings.creci) : ''}<br>Imóveis em Aquiraz Riviera, Eusébio, Aquiraz, Porto das Dunas, Caponga, Taíba e Fortaleza.</p>
<p>${Object.entries(REGIONS).map(([s, r]) => `<a href="/imoveis-em/${s}">Imóveis em ${esc(r.name)}</a>`).join(' · ')}</p>
<p><a href="/">Voltar ao site</a></p></div></footer>
</body></html>`;
}

function card(base, p) {
  const img = p.photos && p.photos[0] ? abs(base, p.photos[0]) : base + '/assets/icons/icon-512.png';
  return `<a class="card" href="/imovel/${encodeURIComponent(p.id)}"><img src="${esc(img)}" alt="${esc(p.title)}" loading="lazy">
<div><small>${esc(p.region)}${p.neighborhood ? ' · ' + esc(p.neighborhood) : ''}</small><b>${esc(p.title)}</b><span>${esc(specsLine(p))}</span><strong>${p.oldPrice > p.price ? `<span class="old">${brl(p.oldPrice)}</span>` : ''}${brl(p.price)}</strong></div></a>`;
}

function send(res, status, html, type = 'text/html; charset=utf-8') {
  res.statusCode = status;
  res.setHeader('Content-Type', type);
  res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=86400');
  res.end(html);
}

module.exports = { REGIONS, esc, slug, brl, abs, baseUrl, loadProps, loadSettings, waLink, specsLine, agentLd, layout, card, send };
