const express = require('express');
const { getDb } = require('../db');

const router = express.Router();

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

router.get(['/sitemap.xml', '/api/sitemap.xml'], async (req, res) => {
  const origin = process.env.SITE_ORIGIN || `https://${req.get('host') || 'www.mows.co.in'}`;
  const today = new Date().toISOString().slice(0, 10);

  const staticPaths = [
    { path: '/', priority: '1.0', changefreq: 'daily' },
    { path: '/shop', priority: '0.9', changefreq: 'daily' },
    { path: '/new-arrivals', priority: '0.9', changefreq: 'daily' },
    { path: '/best-sellers', priority: '0.8', changefreq: 'weekly' },
    { path: '/collections', priority: '0.9', changefreq: 'weekly' },
    { path: '/about', priority: '0.7', changefreq: 'monthly' },
    { path: '/quality', priority: '0.7', changefreq: 'monthly' },
    { path: '/size-guide', priority: '0.7', changefreq: 'monthly' },
    { path: '/contact', priority: '0.6', changefreq: 'monthly' },
    { path: '/policies/shipping', priority: '0.4', changefreq: 'monthly' },
    { path: '/policies/returns', priority: '0.4', changefreq: 'monthly' },
    { path: '/policies/privacy', priority: '0.4', changefreq: 'monthly' },
    { path: '/policies/terms', priority: '0.4', changefreq: 'monthly' },
    { path: '/policies/faqs', priority: '0.5', changefreq: 'monthly' },
  ];

  const dynamicPaths = [];
  try {
    const db = await getDb();
    const [collections, categories, products] = await Promise.all([
      db.collection('collections').find({ is_active: 1 }, { projection: { slug: 1 } }).toArray(),
      db.collection('categories').find({ is_active: 1 }, { projection: { name: 1, link_url: 1 } }).toArray(),
      db.collection('products').find({ status: 'active' }, { projection: { slug: 1 } }).toArray(),
    ]);

    for (const col of collections) {
      if (col.slug) dynamicPaths.push({ path: `/collections/${col.slug}`, priority: '0.8', changefreq: 'weekly' });
    }
    for (const cat of categories) {
      const link = cat.link_url || `/shop?category=${encodeURIComponent(cat.name || '')}`;
      if (link.startsWith('/')) dynamicPaths.push({ path: link, priority: '0.8', changefreq: 'weekly' });
    }
    for (const prod of products) {
      if (prod.slug) dynamicPaths.push({ path: `/product/${prod.slug}`, priority: '0.8', changefreq: 'weekly' });
    }
  } catch {
    // Serve static routes if database is temporarily unavailable
  }

  const seen = new Set();
  const urls = [...staticPaths, ...dynamicPaths].filter((entry) => {
    if (seen.has(entry.path)) return false;
    seen.add(entry.path);
    return true;
  });

  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls
      .map(
        (u) =>
          `  <url>\n` +
          `    <loc>${escapeXml(`${origin}${u.path}`)}</loc>\n` +
          `    <lastmod>${today}</lastmod>\n` +
          `    <changefreq>${u.changefreq}</changefreq>\n` +
          `    <priority>${u.priority}</priority>\n` +
          `  </url>`
      )
      .join('\n') +
    `\n</urlset>`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.status(200).send(xml);
});

module.exports = router;
