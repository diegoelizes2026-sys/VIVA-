/* /imoveis-em/<regiao> — página da região: "imóveis à venda em Aquiraz", "casas no Eusébio" etc. */
const S = require('./_seo');

module.exports = async (req, res) => {
  const base = S.baseUrl(req);
  const sl = String((req.query && req.query.slug) || '').toLowerCase();
  let props = [], settings = {};
  try { [props, settings] = await Promise.all([S.loadProps(), S.loadSettings()]); }
  catch (e) { return S.send(res, 503, '<p>Site temporariamente indisponível. <a href="/">Voltar</a></p>'); }

  const reg = S.REGIONS[sl] || (() => { const p = props.find((x) => S.slug(x.region) === sl); return p ? { name: p.region, city: p.region, intro: '' } : null; })();
  if (!reg) return S.send(res, 404, S.layout({ base, path: '/imoveis-em/' + sl, settings, title: 'Região não encontrada · Camila Severiano Imóveis', description: 'Veja as regiões atendidas.', body: '<h1>Região não encontrada</h1><p><a href="/">Voltar ao site</a></p>' }));

  const list = props.filter((p) => S.slug(p.region) === sl);
  const types = [...new Set(list.map((p) => p.type))];
  const minP = list.length ? Math.min(...list.map((p) => +p.price || Infinity)) : 0;
  const title = `Imóveis à venda em ${reg.name} - CE${list.length ? ` · ${list.length} opç${list.length === 1 ? 'ão' : 'ões'}` : ''} | Camila Severiano`;
  const description = `${list.length ? `${list.length} imóve${list.length === 1 ? 'l' : 'is'} à venda em ${reg.name}` : `Imóveis em ${reg.name}`}${reg.city !== reg.name ? ', ' + reg.city : ''} - CE: ${types.length ? types.join(', ').toLowerCase() : 'casas, lotes e casas de praia'}${minP && isFinite(minP) ? ` a partir de ${S.brl(minP)}` : ''}. Atendimento personalizado com a corretora Camila Severiano.`;

  const itemList = { '@context': 'https://schema.org', '@type': 'ItemList', name: `Imóveis à venda em ${reg.name}`,
    itemListElement: list.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${base}/imovel/${encodeURIComponent(p.id)}`, name: p.title })) };

  const body = `
<p class="crumb"><a href="/">Início</a> › Imóveis em ${S.esc(reg.name)}</p>
<h1>Imóveis à venda em ${S.esc(reg.name)}</h1>
<p class="lead">${S.esc(reg.intro)}</p>
${list.length ? `<div class="grid">${list.map((p) => S.card(base, p)).join('')}</div>`
    : `<div class="box"><h2>Novas oportunidades em ${S.esc(reg.name)} chegam toda semana</h2><p>Muitas chegam à Camila antes de serem anunciadas. Diga o que você procura e receba as opções primeiro.</p></div>`}
<div class="cta"><a class="btn wa" href="${S.esc(S.waLink(settings, `Olá, Camila! Procuro um imóvel em ${reg.name}. Pode me ajudar?`))}" target="_blank" rel="noopener">Procuro imóvel em ${S.esc(reg.name)}</a><a class="btn gh" href="/#imoveis">Ver todos os imóveis</a></div>
<h2>Outras regiões</h2>
<div class="regs">${Object.entries(S.REGIONS).filter(([s]) => s !== sl).map(([s, r]) => `<a href="/imoveis-em/${s}">Imóveis em ${S.esc(r.name)}</a>`).join('')}</div>`;

  S.send(res, 200, S.layout({ base, path: '/imoveis-em/' + sl, title, description, image: list[0] && list[0].photos && list[0].photos[0] ? S.abs(base, list[0].photos[0]) : base + '/assets/img/camila-retrato.jpg', jsonld: [itemList, S.agentLd(base, settings)], body, settings }));
};
