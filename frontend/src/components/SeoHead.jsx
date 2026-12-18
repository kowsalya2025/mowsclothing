import { useEffect } from 'react';

const SITE_ORIGIN = 'https://www.mows.co.in';

function upsertMeta(attr, key, content) {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href) {
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

/**
 * Dynamic per-route SEO manager (title, meta description, canonical, OpenGraph,
 * robots directives, and JSON-LD Schema for Google Rich Results).
 */
export default function SeoHead({
  title,
  description,
  canonicalPath = '/',
  image = '/assets/hero-mows-banner.jpg',
  type = 'website',
  noindex = false,
  schema = null,
}) {
  useEffect(() => {
    const cleanTitle = title
      ? `${title} | MOWS Kids Clothing`
      : 'MOWS Kids Clothing | Best Kids Clothes & Korean-Inspired Boys Fashion India';
    const cleanDesc =
      description ||
      'MOWS Kids Clothing offers the best kids clothes in India — Korean-inspired oversized T-shirts, cargo pants, hoodies & co-ord sets for boys aged 4–16.';
    const pathPart = canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`;
    const canonicalUrl = `${SITE_ORIGIN}${pathPart}`;
    const absImage = /^https?:\/\//i.test(image)
      ? image
      : `${SITE_ORIGIN}${image.startsWith('/') ? image : `/${image}`}`;

    document.title = cleanTitle;
    upsertCanonical(canonicalUrl);
    upsertMeta('name', 'description', cleanDesc);
    upsertMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large');

    upsertMeta('property', 'og:type', type);
    upsertMeta('property', 'og:title', cleanTitle);
    upsertMeta('property', 'og:description', cleanDesc);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', absImage);

    upsertMeta('name', 'twitter:title', cleanTitle);
    upsertMeta('name', 'twitter:description', cleanDesc);
    upsertMeta('name', 'twitter:image', absImage);

    const existingScript = document.head.querySelector('script[data-mows-seo-schema="1"]');
    if (schema) {
      const scriptEl = existingScript || document.createElement('script');
      scriptEl.setAttribute('type', 'application/ld+json');
      scriptEl.setAttribute('data-mows-seo-schema', '1');
      scriptEl.textContent = JSON.stringify(schema);
      if (!existingScript) document.head.appendChild(scriptEl);
    } else if (existingScript) {
      existingScript.remove();
    }
  }, [title, description, canonicalPath, image, type, noindex, schema]);

  return null;
}
