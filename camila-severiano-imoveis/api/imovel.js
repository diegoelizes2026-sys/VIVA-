/* /imovel/<id> — página do imóvel para o Google, WhatsApp e redes sociais */
const S = require('./_seo');

module.exports = async (req, res) => {
  const base = S.baseUrl(req);
  const id = String((req.query && req.query.id) || '').trim();
  let props = [], settings = {};
  try { [props, settings] = await Promise.all([S.loadProps(), S.loadSettings()]); }
  catch (e) { return S.send(res, 503, '<p>Site temporariamente indisponível. <a href="/">Voltar</a></p>'); }

  const p = props.find((x) => x.id === id);
  if (!p) {
    return S.send(res, 404, S.layout({ base, path: '/imovel/' + encodeURIComponent(id), settings,
      title: 'Imóvel não encontrado · Camila Severiano Imóveis', description: 'Este imóvel não está mais disponível. Veja outras opções.',
      body: `<p class="crumb"><a href="/">Início</a></p><h1>Este imóvel não está mais disponível</h1><p class="lead">Veja outras oportunidades selecionadas pela Camila.</p><div class="grid">${props.slice(0, 6).map((x) => S.card(base, x)).join('')}</div>` }));
  }

  const regSlug = S.slug(p.region);
  const city = (S.REGIONS[regSlug] && S.REGIONS[regSlug].city) || p.region;
  const photos = (p.photos || []).map((x) => S.abs(base, x));
  const specsRaw = S.specsLine(p);
  const specs = specsRaw ? specsRaw[0].toUpperCase() + specsRaw.slice(1) : '';
  const title = `${p.title} · ${S.brl(p.price)} | ${p.region} - CE`;
  const description = `${p.type} à venda em ${p.region}${p.neighborhood ? ' (' + p.neighborhood + ')' : ''}, ${city} - CE. ${specs}. ${S.brl(p.price)}. ${String(p.description || '').slice(0, 120)}`.slice(0, 300);
  const msg = `Olá, Camila! Vi no seu site o imóvel ${p.code} · ${p.title} (${S.brl(p.price)}) e tenho interesse.`;

  const ld = {
    '@context': 'https://schema.org', '@type': 'RealEstateListing',
    name: p.title, description: p.description, url: base + '/imovel/' + encodeURIComponent(p.id), image: photos,
    datePosted: p.createdAt, identifier: p.code,
    offers: { '@type': 'Offer', price: p.price, priceCurrency: 'BRL', availability: p.status === 'Vendido' ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock', seller: { '@type': 'RealEstateAgent', name: 'Camila Severiano Imóveis' } },
    about: {
      '@type': /Lote/.test(p.type) ? 'Landform' : 'SingleFamilyResidence', name: p.title,
      address: { '@type': 'PostalAddress', addressLocality: city, addressRegion: 'CE', addressCountry: 'BR', streetAddress: p.neighborhood || undefined },
      numberOfRooms: p.bedrooms || undefined,
      floorSize: p.area ? { '@type': 'QuantitativeValue', value: p.area, unitCode: 'MTK' } : undefined
    }
  };
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Início', item: base + '/' },
    { '@type': 'ListItem', position: 2, name: `Imóveis em ${p.region}`, item: `${base}/imoveis-em/${regSlug}` },
    { '@type': 'ListItem', position: 3, name: p.title } ] };

  const others = props.filter((x) => x.id !== p.id && x.region === p.region).slice(0, 3);
  const body = `
<p class="crumb"><a href="/">Início</a> › <a href="/imoveis-em/${regSlug}">Imóveis em ${S.esc(p.region)}</a> › ${S.esc(p.code || '')}</p>
<h1>${S.esc(p.title)}</h1>
<p class="lead">${S.esc(p.type)} à venda em ${S.esc(p.region)}${p.neighborhood ? ' · ' + S.esc(p.neighborhood) : ''} · ${S.esc(city)} - CE</p>
${photos.length ? `<div class="gal"><img src="${S.esc(photos[0])}" alt="${S.esc(p.title)}" fetchpriority="high">${photos.length > 2 ? `<div class="more"><img src="${S.esc(photos[1])}" alt="${S.esc(p.title)} — foto 2" loading="lazy"><img src="${S.esc(photos[2])}" alt="${S.esc(p.title)} — foto 3" loading="lazy"></div>` : ''}</div>` : ''}
<div class="box">
<div class="price">${p.oldPrice > p.price ? `<span class="old">${S.brl(p.oldPrice)}</span>` : ''}${S.brl(p.price)}</div>
<p>${S.esc(specs)}${p.code ? ' · Código ' + S.esc(p.code) : ''}</p>
<div class="cta"><a class="btn wa" href="${S.esc(S.waLink(settings, msg))}" target="_blank" rel="noopener">Tenho interesse: falar no WhatsApp</a><a class="btn gh" href="/?imovel=${encodeURIComponent(p.id)}">Ver fotos e vídeos no site</a></div>
</div>
<h2>Sobre o imóvel</h2>
<p>${S.esc(p.description || '')}</p>
${(p.features || []).length ? `<h2>Diferenciais</h2><div class="chips">${p.features.map((f) => `<span>${S.esc(f)}</span>`).join('')}</div>` : ''}
${photos.length > 3 ? `<h2 style="margin-top:22px">Mais fotos</h2><div class="thumbs">${photos.slice(3).map((src, i) => `<img src="${S.esc(src)}" alt="${S.esc(p.title)} — foto ${i + 4}" loading="lazy">`).join('')}</div>` : ''}
${others.length ? `<h2 style="margin-top:26px">Outros imóveis em ${S.esc(p.region)}</h2><div class="grid">${others.map((x) => S.card(base, x)).join('')}</div>` : ''}
<p><a href="/imoveis-em/${regSlug}">Ver todos os imóveis em ${S.esc(p.region)}</a></p>`;

  S.send(res, 200, S.layout({ base, path: '/imovel/' + encodeURIComponent(p.id), title, description, image: photos[0], jsonld: [ld, crumbs, S.agentLd(base, settings)], body, settings }));
};
