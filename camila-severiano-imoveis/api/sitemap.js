/* /sitemap.xml — lista todas as páginas para o Google; imóveis novos entram sozinhos */
const S = require('./_seo');

module.exports = async (req, res) => {
  const base = S.baseUrl(req);
  let props = [];
  try { props = await S.loadProps(); } catch (e) { /* sem banco: publica só as páginas fixas */ }
  const day = (d) => (d ? String(d).slice(0, 10) : new Date().toISOString().slice(0, 10));
  const urls = [
    { loc: base + '/', pri: '1.0', mod: day() },
    ...Object.keys(S.REGIONS).map((s) => ({ loc: `${base}/imoveis-em/${s}`, pri: '0.9', mod: day() })),
    ...props.map((p) => ({ loc: `${base}/imovel/${encodeURIComponent(p.id)}`, pri: '0.8', mod: day(p.updatedAt || p.createdAt),
      imgs: (p.photos || []).slice(0, 5).map((x) => S.abs(base, x)) }))
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map((u) => `<url><loc>${S.esc(u.loc)}</loc><lastmod>${u.mod}</lastmod><priority>${u.pri}</priority>${(u.imgs || []).map((i) => `<image:image><image:loc>${S.esc(i)}</image:loc></image:image>`).join('')}</url>`).join('\n')}
</urlset>`;
  S.send(res, 200, xml, 'application/xml; charset=utf-8');
};
