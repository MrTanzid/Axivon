import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, 'src', 'seo', 'routes.json');
const PUBLIC_SITEMAP_PATH = path.join(ROOT, 'public', 'sitemap.xml');
const DIST_DIR = path.join(ROOT, 'dist');
const DIST_INDEX_PATH = path.join(DIST_DIR, 'index.html');
const DIST_SITEMAP_PATH = path.join(DIST_DIR, 'sitemap.xml');

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildPlanOffers(siteUrl) {
  return [
    {
      '@type': 'Offer',
      name: 'AXIVON Free',
      price: '0',
      priceCurrency: 'USD',
      url: `${siteUrl}/pricing`,
      availability: 'https://schema.org/InStock',
      description:
        'Free forever: Chart x Pravex market charts, 1 active account profile, MT5 HTML/XML/CSV imports, duplicate trade protection, manual logging, and daily journal.',
    },
    {
      '@type': 'Offer',
      name: 'AXIVON Pro (Monthly)',
      price: '6.65',
      priceCurrency: 'USD',
      url: `${siteUrl}/pricing`,
      availability: 'https://schema.org/InStock',
      description:
        'Unlimited accounts, prop-firm targets, MT5 mobile screenshot AI import, AI market bias analysis, 8D analytics, strategies, custom tags, attachments, and unlimited exports.',
      priceSpecification: {
        '@type': 'UnitPriceSpecification',
        price: '6.65',
        priceCurrency: 'USD',
        billingDuration: 1,
        unitCode: 'MON',
      },
    },
    {
      '@type': 'Offer',
      name: 'AXIVON Pro (Yearly)',
      price: '66.50',
      priceCurrency: 'USD',
      url: `${siteUrl}/pricing`,
      availability: 'https://schema.org/InStock',
      description:
        'Annual billing for AXIVON Pro ($5.54/month equivalent) with unlimited accounts, AI screenshot OCR, AI market bias, prop targets, and unlimited exports.',
      priceSpecification: {
        '@type': 'UnitPriceSpecification',
        price: '66.50',
        priceCurrency: 'USD',
        billingDuration: 1,
        unitCode: 'ANN',
      },
    },
  ];
}

export function buildSitemapXml(manifest) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset',
    '  xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '  xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"',
    '>',
  ];

  for (const route of manifest.routes) {
    const loc = `${manifest.siteUrl}${route.path === '/' ? '/' : route.path}`;
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(loc)}</loc>`);
    if (route.lastmod) lines.push(`    <lastmod>${escapeXml(route.lastmod)}</lastmod>`);
    if (route.changefreq) lines.push(`    <changefreq>${escapeXml(route.changefreq)}</changefreq>`);
    if (route.priority) lines.push(`    <priority>${escapeXml(route.priority)}</priority>`);

    if (Array.isArray(route.images)) {
      for (const img of route.images) {
        lines.push('    <image:image>');
        lines.push(`      <image:loc>${escapeXml(img.loc)}</image:loc>`);
        if (img.title) lines.push(`      <image:title>${escapeXml(img.title)}</image:title>`);
        if (img.caption) lines.push(`      <image:caption>${escapeXml(img.caption)}</image:caption>`);
        lines.push('    </image:image>');
      }
    }
    lines.push('  </url>');
  }

  lines.push('</urlset>', '');
  return lines.join('\n');
}

function buildRouteJsonLd(manifest, route) {
  const siteUrl = manifest.siteUrl;
  const canonicalUrl = `${siteUrl}${route.path === '/' ? '/' : route.path}`;
  const isBlogPost = route.pageType === 'BlogPosting';

  const breadcrumbItems = [
    { '@type': 'ListItem', position: 1, name: 'Home', item: `${siteUrl}/` },
  ];
  if (isBlogPost) {
    breadcrumbItems.push(
      { '@type': 'ListItem', position: 2, name: 'Blog', item: `${siteUrl}/blog` },
      {
        '@type': 'ListItem',
        position: 3,
        name: route.title.split('|')[0]?.trim() || route.title,
        item: canonicalUrl,
      }
    );
  } else {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 2,
      name: route.title.split('|')[0]?.trim() || route.title,
      item: canonicalUrl,
    });
  }

  const graph = [
    {
      '@type': 'Organization',
      '@id': `${siteUrl}/#organization`,
      name: manifest.siteName,
      alternateName: ['Axivon', 'AXIVON Trade Journal', 'AXIVON Trading Journal', 'AXIVON MT5 Journal'],
      url: `${siteUrl}/`,
      email: manifest.supportEmail,
      description:
        'Multi-account trade journal and MetaTrader 5 statement analyzer built for forex, gold (XAUUSD), indices, crypto, and prop firm traders.',
      logo: { '@type': 'ImageObject', url: `${siteUrl}/favicon.svg` },
      contactPoint: {
        '@type': 'ContactPoint',
        email: manifest.supportEmail,
        contactType: 'customer support',
        availableLanguage: ['English'],
      },
    },
    {
      '@type': 'WebSite',
      '@id': `${siteUrl}/#website`,
      name: manifest.siteName,
      alternateName: ['Axivon', 'AXIVON Trade Journal'],
      url: `${siteUrl}/`,
      description:
        'Free multi-account trade journal, MetaTrader 5 analytics platform, and built-in Chart x Pravex market charts.',
      inLanguage: 'en',
      publisher: { '@id': `${siteUrl}/#organization` },
    },
    {
      '@type': route.pageType || 'WebPage',
      '@id': `${canonicalUrl}#webpage`,
      name: route.title,
      description: route.description,
      url: canonicalUrl,
      inLanguage: 'en',
      isPartOf: { '@id': `${siteUrl}/#website` },
      ...(isBlogPost
        ? {
            headline: route.title,
            mainEntityOfPage: { '@id': `${canonicalUrl}#webpage` },
            image: manifest.ogImage,
            author: {
              '@type': 'Organization',
              '@id': `${siteUrl}/#organization`,
              name: 'AXIVON Editorial',
            },
            publisher: { '@id': `${siteUrl}/#organization` },
            ...(route.publishedAt ? { datePublished: route.publishedAt } : {}),
            ...(route.lastmod || route.publishedAt
              ? { dateModified: route.lastmod || route.publishedAt }
              : {}),
            ...(route.articleSection ? { articleSection: route.articleSection } : {}),
            ...(Array.isArray(route.keywords) && route.keywords.length > 0
              ? { keywords: route.keywords.join(', ') }
              : {}),
          }
        : {}),
    },
    {
      '@type': 'BreadcrumbList',
      '@id': `${canonicalUrl}#breadcrumb`,
      itemListElement: breadcrumbItems,
    },
  ];

  if (isBlogPost && Array.isArray(route.faqs) && route.faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${canonicalUrl}#faq`,
      mainEntity: route.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.a,
        },
      })),
    });
  }

  if (route.path === '/pricing') {
    graph.push({
      '@type': 'OfferCatalog',
      '@id': `${canonicalUrl}#plans`,
      name: 'AXIVON Trade Journal Plans',
      itemListElement: buildPlanOffers(siteUrl),
    });
  }

  if (route.path === '/about') {
    graph.push({
      '@type': 'DefinedTermSet',
      '@id': `${canonicalUrl}#methodology`,
      name: 'AXIVON Trading Journal Accounting Rules',
      hasDefinedTerm: [
        {
          '@type': 'DefinedTerm',
          name: 'Net P&L',
          description: 'Gross Profit + Signed Commission + Signed Swap + Signed Fees',
        },
        {
          '@type': 'DefinedTerm',
          name: 'Partial Exits',
          description: 'Grouped by MT5 Position ID with weighted average entry and exit prices',
        },
        {
          '@type': 'DefinedTerm',
          name: 'Duplicate Protection',
          description: 'Matches external deal IDs, trade fingerprints, and screenshot close-time signatures per account',
        },
        {
          '@type': 'DefinedTerm',
          name: 'Realized Drawdown',
          description: 'Peak-to-trough decline along the closed realized balance curve in the account timezone',
        },
      ],
    });
  }

  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
}

function buildNoscriptContent(route) {
  const safeTitle = escapeHtml(route.title);
  const safeDesc = escapeHtml(route.description);
  const parts = [
    `<h1>${safeTitle}</h1>`,
    `<p>${safeDesc}</p>`,
  ];

  if (route.tldr) {
    parts.push(`<p><strong>Summary:</strong> ${escapeHtml(route.tldr)}</p>`);
  }

  if (route.path === '/pricing') {
    parts.push(
      '<h2>Free ($0 forever)</h2>',
      '<p>Free Chart x Pravex market charts, 1 active account profile, MT5 HTML/XML/CSV imports, duplicate trade protection, manual logging, core equity curve, symbol and direction breakdowns, daily journal, and economic calendar.</p>',
      '<h2>Pro ($6.65/month or $66.50/year — 65% off $19/$190)</h2>',
      '<p>Everything in Free plus unlimited personal, prop challenge, and funded accounts, prop-firm targets and drawdown tracker, MT5 mobile screenshot AI import, AI market bias analysis, 8-dimensional analytics and heatmap, strategies, playbooks, custom tags, chart attachments, and unlimited exports.</p>'
    );
  }

  if (Array.isArray(route.faqs) && route.faqs.length > 0) {
    parts.push('<h2>Frequently Asked Questions</h2><dl>');
    for (const faq of route.faqs) {
      parts.push(`<dt><strong>${escapeHtml(faq.q)}</strong></dt><dd>${escapeHtml(faq.a)}</dd>`);
    }
    parts.push('</dl>');
  }

  parts.push(
    '<nav aria-label="Public directory"><a href="/">Home</a> · <a href="/pricing">Pricing</a> · <a href="/blog">Blog</a> · <a href="/about">About AXIVON</a> · <a href="/contact">Contact Support</a> · <a href="/privacy-policy">Privacy Policy</a> · <a href="/terms-of-service">Terms of Service</a> · <a href="/cookie-policy">Cookie Policy</a> · <a href="/disclaimer">Risk Disclaimer</a></nav>'
  );

  return `<noscript><main style="max-width:960px;margin:0 auto;padding:48px 24px;font-family:Inter,system-ui,sans-serif;color:#f5f5f5;background:#000;">${parts.join('')}</main></noscript>`;
}

function injectRouteMeta(baseHtml, manifest, route) {
  const canonicalUrl = `${manifest.siteUrl}${route.path === '/' ? '/' : route.path}`;
  const safeTitle = escapeHtml(route.title);
  const safeDesc = escapeHtml(route.description);
  const safeUrl = escapeHtml(canonicalUrl);
  const isBlogPost = route.pageType === 'BlogPosting';
  const jsonLd = buildRouteJsonLd(manifest, route);
  const ogType = isBlogPost ? 'article' : 'website';

  const articleTags = [];
  if (isBlogPost) {
    if (route.publishedAt) {
      articleTags.push(`<meta property="article:published_time" content="${escapeHtml(route.publishedAt)}" />`);
    }
    if (route.lastmod || route.publishedAt) {
      articleTags.push(`<meta property="article:modified_time" content="${escapeHtml(route.lastmod || route.publishedAt)}" />`);
    }
    if (route.articleSection) {
      articleTags.push(`<meta property="article:section" content="${escapeHtml(route.articleSection)}" />`);
    }
  }

  let html = baseHtml
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
      `<meta name="description" content="${safeDesc}" />`
    )
    .replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/,
      `<link rel="canonical" href="${safeUrl}" />`
    )
    .replace(
      /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:type" content="${ogType}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:url" content="${safeUrl}" />`
    )
    .replace(
      /<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/,
      `<meta name="twitter:url" content="${safeUrl}" />`
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/,
      `<meta name="twitter:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/,
      `<meta name="twitter:description" content="${safeDesc}" />`
    )
    .replace(
      /<script\s+id="axivon-ld-json"\s+type="application\/ld\+json">[\s\S]*?<\/script>/,
      `<script id="axivon-ld-json" type="application/ld+json">${jsonLd}</script>`
    )
    .replace(/<noscript>[\s\S]*?<\/noscript>/, buildNoscriptContent(route));

  if (Array.isArray(route.keywords) && route.keywords.length > 0) {
    html = html.replace(
      /<meta\s+name="keywords"\s+content="[^"]*"\s*\/?>/,
      `<meta name="keywords" content="${escapeHtml(route.keywords.join(', '))}" />`
    );
  }

  if (articleTags.length > 0) {
    html = html.replace('</head>', `    ${articleTags.join('\n    ')}\n  </head>`);
  }

  return html;
}

function main() {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const sitemapXml = buildSitemapXml(manifest);
  fs.writeFileSync(PUBLIC_SITEMAP_PATH, sitemapXml, 'utf8');

  if (fs.existsSync(DIST_INDEX_PATH)) {
    fs.writeFileSync(DIST_SITEMAP_PATH, sitemapXml, 'utf8');
    const baseHtml = fs.readFileSync(DIST_INDEX_PATH, 'utf8');

    for (const route of manifest.routes) {
      if (route.path === '/') continue;
      const slug = route.path.replace(/^\/+/, '');
      const outDir = path.join(DIST_DIR, slug);
      fs.mkdirSync(outDir, { recursive: true });
      const routeHtml = injectRouteMeta(baseHtml, manifest, route);
      fs.writeFileSync(path.join(outDir, 'index.html'), routeHtml, 'utf8');
    }
    console.log(`Generated sitemap.xml and ${manifest.routes.length - 1} static SEO route HTML files in dist/.`);
  }
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('seo-build.mjs')) {
  main();
}
