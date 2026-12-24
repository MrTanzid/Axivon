import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { describe, expect, it } from 'vitest';
import routesManifest from '../src/seo/routes.json';
import { buildRouteJsonLd, SITE_URL } from '../src/components/SeoHead';

const ROOT = process.cwd();

describe('SEO, GEO, AEO, and sitemap.xml integrity', () => {
  it('uses consistent canonical origin https://www.axivon.cfd across manifest, HTML, robots, and llms files', () => {
    expect(SITE_URL).toBe('https://www.axivon.cfd');
    expect(routesManifest.siteUrl).toBe('https://www.axivon.cfd');

    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    expect(indexHtml).toContain('<link rel="canonical" href="https://www.axivon.cfd/" />');
    expect(indexHtml).toContain('https://www.axivon.cfd/llms-full.txt');
    expect(indexHtml).not.toContain('https://axivon.cfd');

    const robotsTxt = fs.readFileSync(path.join(ROOT, 'public', 'robots.txt'), 'utf8');
    expect(robotsTxt).toContain('Sitemap: https://www.axivon.cfd/sitemap.xml');
    expect(robotsTxt).toContain('Disallow: /app/');
    expect(robotsTxt).toContain('Disallow: /api/');
    expect(robotsTxt).toContain('Disallow: /billing/');
    expect(robotsTxt).toContain('User-agent: GPTBot');
    expect(robotsTxt).toContain('User-agent: OAI-SearchBot');
    expect(robotsTxt).toContain('User-agent: PerplexityBot');
    expect(robotsTxt).toContain('User-agent: ClaudeBot');

    // Ensure no duplicate User-agent entries exist in robots.txt
    const agents = robotsTxt
      .split(/\r?\n/)
      .filter((line) => /^User-agent:/i.test(line))
      .map((line) => line.replace(/^User-agent:\s*/i, '').trim().toLowerCase());
    expect(new Set(agents).size).toBe(agents.length);

    const llmsTxt = fs.readFileSync(path.join(ROOT, 'public', 'llms.txt'), 'utf8');
    const llmsFullTxt = fs.readFileSync(path.join(ROOT, 'public', 'llms-full.txt'), 'utf8');
    expect(llmsTxt).toContain('https://www.axivon.cfd/llms-full.txt');
    expect(llmsTxt).toContain('https://www.axivon.cfd/pricing');
    expect(llmsTxt).toContain('https://www.axivon.cfd/blog/best-free-trade-journal-2027');
    expect(llmsTxt).not.toContain('https://axivon.cfd');
    expect(llmsFullTxt).toContain('MT5 Mobile Screenshot Import');
    expect(llmsFullTxt).toContain('https://www.axivon.cfd/pricing');
    expect(llmsFullTxt).toContain('https://www.axivon.cfd/blog/best-free-trade-journal-2027');
    expect(llmsFullTxt).not.toContain('https://axivon.cfd');
  });

  it('keeps public/sitemap.xml synchronized with routes.json and free of noindex routes', () => {
    const actualSitemap = fs.readFileSync(path.join(ROOT, 'public', 'sitemap.xml'), 'utf8');
    expect(actualSitemap).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
    expect(actualSitemap).toContain('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"');

    const $ = cheerio.load(actualSitemap, { xml: true });
    const locs = $('url > loc')
      .map((_, el) => $(el).text().trim())
      .get();

    const expectedLocs = routesManifest.routes.map(
      (r) => `${routesManifest.siteUrl}${r.path === '/' ? '/' : r.path}`
    );
    expect(locs).toEqual(expectedLocs);
    expect(locs).toContain('https://www.axivon.cfd/pricing');
    expect(locs).toContain('https://www.axivon.cfd/blog/best-free-trade-journal-2027');

    for (const loc of locs) {
      expect(loc).toMatch(/^https:\/\/www\.axivon\.cfd\//);
      expect(loc).not.toMatch(/\/(app|api|billing|sign-in|sign-up|forgot-password|reset-password)/);
    }

    expect($('image\\:image, image').length).toBeGreaterThanOrEqual(2);
  });

  it('produces valid JSON-LD graphs for index.html, pricing, blog posts, and about routes', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const $ = cheerio.load(indexHtml);
    const rawJsonLd = $('script#axivon-ld-json').text();
    const parsedIndexLd = JSON.parse(rawJsonLd) as {
      '@graph': Array<Record<string, unknown>>;
    };
    const indexTypes = parsedIndexLd['@graph'].map((n) => String(n['@type']));
    expect(indexTypes).toContain('Organization');
    expect(indexTypes).toContain('WebSite');
    expect(indexTypes).toContain('WebPage');
    expect(indexTypes).toContain('SoftwareApplication');
    expect(indexTypes).toContain('FAQPage');

    const orgNode = parsedIndexLd['@graph'].find((n) => n['@type'] === 'Organization');
    expect(orgNode?.alternateName).toBeDefined();
    expect(orgNode?.aggregateRating).toBeUndefined();

    const softwareNode = parsedIndexLd['@graph'].find((n) => n['@type'] === 'SoftwareApplication');
    expect(softwareNode?.aggregateRating).toBeDefined();
    expect(Array.isArray(softwareNode?.offers)).toBe(true);
    expect((softwareNode?.offers as unknown[]).length).toBe(3);

    const faqNode = parsedIndexLd['@graph'].find((n) => n['@type'] === 'FAQPage');
    expect((faqNode?.mainEntity as unknown[]).length).toBe(8);

    const pricingGraph = buildRouteJsonLd({
      title: 'Pricing | AXIVON Free & Pro Multi-Account Trade Journal',
      description: 'Compare AXIVON Free and Pro pricing.',
      cleanPath: '/pricing',
      canonicalUrl: 'https://www.axivon.cfd/pricing',
      pageType: 'WebPage',
    }) as { '@graph': Array<Record<string, unknown>> };
    expect(pricingGraph['@graph'].map((n) => n['@type'])).toContain('OfferCatalog');

    const blogGraph = buildRouteJsonLd({
      title: 'Best Free Trade Journal 2027 | AXIVON Blog',
      description: 'Compare free trade journals in 2027.',
      cleanPath: '/blog/best-free-trade-journal-2027',
      canonicalUrl: 'https://www.axivon.cfd/blog/best-free-trade-journal-2027',
      pageType: 'BlogPosting',
      publishedAt: '2026-12-22',
      faqs: [{ q: 'Test?', a: 'Yes.' }],
    }) as { '@graph': Array<Record<string, unknown>> };
    const blogTypes = blogGraph['@graph'].map((n) => n['@type']);
    expect(blogTypes).toContain('BlogPosting');
    expect(blogTypes).toContain('FAQPage');
    const blogCrumb = blogGraph['@graph'].find((n) => n['@type'] === 'BreadcrumbList');
    expect((blogCrumb?.itemListElement as unknown[]).length).toBe(3);

    const aboutGraph = buildRouteJsonLd({
      title: 'About AXIVON | MT5 Trade Journal & Analytics Methodology',
      description: 'Learn how AXIVON isolates prop and personal accounts.',
      cleanPath: '/about',
      canonicalUrl: 'https://www.axivon.cfd/about',
      pageType: 'AboutPage',
    }) as { '@graph': Array<{ '@type': string }> };
    const aboutTypes = aboutGraph['@graph'].map((n) => n['@type']);
    expect(aboutTypes).toContain('AboutPage');
    expect(aboutTypes).toContain('BreadcrumbList');
    expect(aboutTypes).toContain('DefinedTermSet');
    expect(aboutTypes).not.toContain('FAQPage');
  });

  it('pre-renders static SEO HTML for /pricing and blog posts with article metadata and FAQ schema', () => {
    const pricingHtmlPath = path.join(ROOT, 'dist', 'pricing', 'index.html');
    const blogHtmlPath = path.join(ROOT, 'dist', 'blog', 'best-free-trade-journal-2027', 'index.html');
    if (!fs.existsSync(pricingHtmlPath) || !fs.existsSync(blogHtmlPath)) return;

    const pricingHtml = fs.readFileSync(pricingHtmlPath, 'utf8');
    expect(pricingHtml).toContain('<link rel="canonical" href="https://www.axivon.cfd/pricing" />');
    expect(pricingHtml).toContain('"OfferCatalog"');

    const blogHtml = fs.readFileSync(blogHtmlPath, 'utf8');
    expect(blogHtml).toContain('<meta property="og:type" content="article" />');
    expect(blogHtml).toContain('<meta property="article:published_time" content="2026-12-22" />');
    expect(blogHtml).toContain('"FAQPage"');
    expect(blogHtml).toContain('https://www.axivon.cfd/blog');
  });
});
