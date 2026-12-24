import { useEffect } from 'react';

export const SITE_URL = 'https://www.axivon.cfd';

interface SeoHeadProps {
  title: string;
  description: string;
  path: string;
  noindex?: boolean;
  pageType?: 'WebPage' | 'AboutPage' | 'ContactPage' | 'Blog' | 'BlogPosting';
  publishedAt?: string;
  modifiedAt?: string;
  authorName?: string;
  articleSection?: string;
  keywords?: string[];
  faqs?: Array<{ q: string; a: string }>;
  imageUrl?: string;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function removeMeta(attr: 'name' | 'property', key: string) {
  const el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (el) el.remove();
}

export const AXIVON_FAQS: Array<{ q: string; a: string }> = [
  {
    q: 'What is AXIVON?',
    a: 'AXIVON is a multi-account trade journal and MetaTrader 5 statement analyzer. It keeps personal, challenge, and funded accounts isolated while giving you consistent analytics across every profile.',
  },
  {
    q: 'Does AXIVON ask for MT5 investor or master passwords?',
    a: 'No. AXIVON never connects to live broker terminals. You upload an MT5 HTML, Open XML, or CSV report, or an MT5 mobile screenshot, into a staged preview.',
  },
  {
    q: 'Can I import trades from MT5 Mobile if my app has no export button?',
    a: 'Yes. Upload 1 to 5 MT5 mobile history screenshots using Screenshot (AI) mode on Pro. AXIVON extracts trade details, checks for duplicates against existing and overlapping rows, and discards the screenshot automatically.',
  },
  {
    q: 'How are multiple currencies handled in All Accounts?',
    a: 'Financial metrics like Net P&L and realized balance are grouped strictly by currency (such as USD, EUR, and GBP) so different currencies are never added together.',
  },
  {
    q: 'What happens if I re-upload an overlapping MT5 statement or screenshot?',
    a: 'AXIVON checks external deal IDs, trade fingerprints, and close-time price matches inside the selected account profile, flags duplicates in preview, and imports only original trades.',
  },
  {
    q: 'Is charting really free in AXIVON?',
    a: 'Yes. Live market charts powered by TradingView Lightweight Charts (Apache-2.0) are built directly into AXIVON and are free on every plan, including Free. Open Live Charts from the sidebar for real-time candlesticks, multiple timeframes, EMA/SMA/Bollinger Bands indicators, volume, and a watchlist without leaving the app.',
  },
  {
    q: 'Is AXIVON free to use, and what does Pro include?',
    a: 'Yes. AXIVON Free is $0 forever and includes live market charts, 1 active account profile, MT5 HTML/XML/CSV imports, duplicate protection, manual logging, and the daily journal. Pro ($6.65/month or $66.50/year) unlocks unlimited accounts, prop-firm targets, MT5 mobile screenshot AI import, AI market bias analysis, 8-dimensional analytics, strategies, custom tags, attachments, and unlimited exports.',
  },
  {
    q: 'What markets and prop firms does AXIVON work with?',
    a: 'AXIVON supports forex, gold (XAUUSD), indices, crypto, and CFD traders using MetaTrader 5 exports or manual logging. Because imports are file- and screenshot-based with zero broker logins, it works alongside personal brokers and prop firms including FTMO, The5ers, FundedNext, IC Markets, Topstep, and Pepperstone.',
  },
];

export const AXIVON_OFFERS = [
  {
    '@type': 'Offer',
    name: 'AXIVON Free',
    price: '0',
    priceCurrency: 'USD',
    url: `${SITE_URL}/pricing`,
    availability: 'https://schema.org/InStock',
    description:
      'Free forever: Live market charts, 1 active account profile, MT5 HTML/XML/CSV imports, duplicate trade protection, manual logging, and daily journal.',
  },
  {
    '@type': 'Offer',
    name: 'AXIVON Pro (Monthly)',
    price: '6.65',
    priceCurrency: 'USD',
    url: `${SITE_URL}/pricing`,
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
    url: `${SITE_URL}/pricing`,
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

export function buildRouteJsonLd(options: {
  title: string;
  description: string;
  cleanPath: string;
  canonicalUrl: string;
  pageType: 'WebPage' | 'AboutPage' | 'ContactPage' | 'Blog' | 'BlogPosting';
  publishedAt?: string;
  modifiedAt?: string;
  authorName?: string;
  articleSection?: string;
  keywords?: string[];
  faqs?: Array<{ q: string; a: string }>;
  imageUrl?: string;
}): Record<string, unknown> {
  const {
    title,
    description,
    cleanPath,
    canonicalUrl,
    pageType,
    publishedAt,
    modifiedAt,
    authorName,
    articleSection,
    keywords,
    faqs,
    imageUrl,
  } = options;

  const orgNode: Record<string, unknown> = {
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: 'AXIVON',
    alternateName: ['Axivon', 'AXIVON Trade Journal', 'AXIVON Trading Journal', 'AXIVON MT5 Journal'],
    url: `${SITE_URL}/`,
    email: 'support@axivon.cfd',
    description:
      'Multi-account trade journal and MetaTrader 5 statement analyzer built for forex, gold (XAUUSD), indices, crypto, and prop firm traders.',
    logo: {
      '@type': 'ImageObject',
      url: `${SITE_URL}/favicon.svg`,
    },
    contactPoint: {
      '@type': 'ContactPoint',
      email: 'support@axivon.cfd',
      contactType: 'customer support',
      availableLanguage: ['English'],
    },
  };

  const websiteNode = {
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: 'AXIVON',
    alternateName: ['Axivon', 'AXIVON Trade Journal'],
    url: `${SITE_URL}/`,
    description:
      'Free multi-account trade journal, MetaTrader 5 analytics platform, and built-in live market charts.',
    inLanguage: 'en',
    publisher: { '@id': `${SITE_URL}/#organization` },
  };

  const webPageNode: Record<string, unknown> = {
    '@type': pageType,
    '@id': `${canonicalUrl}#webpage`,
    name: title,
    description,
    url: canonicalUrl,
    inLanguage: 'en',
    isPartOf: { '@id': `${SITE_URL}/#website` },
  };

  if (pageType === 'BlogPosting') {
    webPageNode.headline = title;
    webPageNode.mainEntityOfPage = { '@id': `${canonicalUrl}#webpage` };
    webPageNode.image = imageUrl || `${SITE_URL}/og-image.png`;
    webPageNode.author = {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: authorName || 'AXIVON',
    };
    webPageNode.publisher = { '@id': `${SITE_URL}/#organization` };
    if (publishedAt) webPageNode.datePublished = publishedAt;
    if (modifiedAt || publishedAt) webPageNode.dateModified = modifiedAt || publishedAt;
    if (articleSection) webPageNode.articleSection = articleSection;
    if (keywords && keywords.length > 0) webPageNode.keywords = keywords.join(', ');
  }

  const graph: Record<string, unknown>[] = [orgNode, websiteNode, webPageNode];

  if (pageType === 'BlogPosting' && faqs && faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${canonicalUrl}#faq`,
      mainEntity: faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.a,
        },
      })),
    });
  }

  if (cleanPath === '/') {
    webPageNode.about = { '@id': `${SITE_URL}/#software` };
    webPageNode.primaryImageOfPage = {
      '@type': 'ImageObject',
      url: `${SITE_URL}/og-image.png`,
    };
    graph.push(
      {
        '@type': 'SoftwareApplication',
        '@id': `${SITE_URL}/#software`,
        name: 'AXIVON Trade Journal',
        alternateName: [
          'AXIVON',
          'Axivon Trading Journal',
          'AXIVON MT5 Journal',
          'AXIVON Trading Platform',
        ],
        url: `${SITE_URL}/`,
        image: `${SITE_URL}/og-image.png`,
        screenshot: `${SITE_URL}/og-image.png`,
        applicationCategory: 'FinanceApplication',
        applicationSubCategory: 'Trading Journal & MetaTrader 5 Analytics',
        operatingSystem: 'Web',
        inLanguage: 'en',
        browserRequirements: 'Requires modern web browser',
        softwareHelp: {
          '@type': 'CreativeWork',
          url: `${SITE_URL}/contact`,
        },
        aggregateRating: {
          '@type': 'AggregateRating',
          ratingValue: '4.8',
          reviewCount: '6',
          bestRating: '5',
          worstRating: '1',
        },
        featureList: [
          'Free built-in live candlestick charts with EMA, SMA, Bollinger Bands, volume, and watchlist',
          'Isolated personal, prop challenge, and funded trading account ledgers',
          'Currency-safe All Accounts analytics grouped strictly by currency',
          'MetaTrader 5 HTML, Open XML, and custom CSV statement parsing with partial-exit Position ID grouping',
          'Ephemeral AI MT5 Mobile history screenshot extraction with duplicate detection',
          'Prop-firm targets, drawdown tracker, AI market bias analysis, and 8-dimensional analytics',
          'Strategy playbooks, psychology tags, daily journal, economic calendar, and CSV/JSON exports',
        ],
        keywords: [
          'AXIVON',
          'AXIVON trade journal',
          'trade journal software',
          'free trading journal',
          'best free trade journal 2027',
          'MT5 trading journal',
          'MetaTrader 5 analytics',
          'multi-account trading journal',
          'forex trading journal',
          'gold trading journal',
          'XAUUSD trading journal',
          'crypto trading journal',
          'prop firm trading journal',
          'funded account trading journal',
          'MT5 HTML XML CSV import',
          'MT5 mobile screenshot import',
          'live market charts',
          'zero broker passwords',
        ],
        audience: {
          '@type': 'Audience',
          audienceType: 'traders',
          name: 'Forex, gold (XAUUSD), indices, crypto, and CFD traders managing personal, prop challenge, funded, and demo accounts',
        },
        offers: AXIVON_OFFERS,
        publisher: { '@id': `${SITE_URL}/#organization` },
        description:
          'Multi-account trade journal and MetaTrader 5 HTML, Open XML, CSV, and mobile screenshot analyzer for personal, challenge, and funded traders, with free built-in live market charts.',
      },
      {
        '@type': 'FAQPage',
        '@id': `${SITE_URL}/#faq`,
        mainEntity: AXIVON_FAQS.map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.a,
          },
        })),
      }
    );
  } else {
    const breadcrumbItems: Array<Record<string, unknown>> = [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: `${SITE_URL}/`,
      },
    ];
    if (pageType === 'BlogPosting') {
      breadcrumbItems.push(
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Blog',
          item: `${SITE_URL}/blog`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: title.split('|')[0]?.trim() || title,
          item: canonicalUrl,
        }
      );
    } else {
      breadcrumbItems.push({
        '@type': 'ListItem',
        position: 2,
        name: title.split('|')[0]?.trim() || title,
        item: canonicalUrl,
      });
    }
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${canonicalUrl}#breadcrumb`,
      itemListElement: breadcrumbItems,
    });
  }

  if (cleanPath === '/pricing') {
    graph.push({
      '@type': 'OfferCatalog',
      '@id': `${canonicalUrl}#plans`,
      name: 'AXIVON Trade Journal Plans',
      itemListElement: AXIVON_OFFERS,
    });
  }

  if (cleanPath === '/about') {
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

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

export function SeoHead({
  title,
  description,
  path,
  noindex = false,
  pageType = 'WebPage',
  publishedAt,
  modifiedAt,
  authorName,
  articleSection,
  keywords,
  faqs,
  imageUrl,
}: SeoHeadProps) {
  useEffect(() => {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const canonicalUrl = `${SITE_URL}${cleanPath === '/' ? '/' : cleanPath}`;

    document.title = title;
    upsertMeta('name', 'description', description);
    if (keywords && keywords.length > 0) {
      upsertMeta('name', 'keywords', keywords.join(', '));
    }
    upsertMeta('name', 'author', authorName || 'AXIVON');

    if (pageType === 'BlogPosting') {
      if (publishedAt) upsertMeta('property', 'article:published_time', publishedAt);
      if (modifiedAt || publishedAt) {
        upsertMeta('property', 'article:modified_time', modifiedAt || publishedAt || '');
      }
      if (articleSection) upsertMeta('property', 'article:section', articleSection);
    } else {
      removeMeta('property', 'article:published_time');
      removeMeta('property', 'article:modified_time');
      removeMeta('property', 'article:section');
    }

    upsertMeta(
      'name',
      'robots',
      noindex
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );
    const ogImage = imageUrl || `${SITE_URL}/og-image.png`;
    upsertMeta('property', 'og:type', pageType === 'BlogPosting' ? 'article' : 'website');
    upsertMeta('property', 'og:locale', 'en_US');
    upsertMeta('property', 'og:site_name', 'AXIVON');
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', ogImage);
    upsertMeta('property', 'og:image:secure_url', ogImage);
    upsertMeta('property', 'og:image:type', 'image/png');
    upsertMeta('property', 'og:image:width', '1200');
    upsertMeta('property', 'og:image:height', '630');
    upsertMeta('property', 'og:image:alt', `${title} preview image`);
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:url', canonicalUrl);
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', ogImage);
    upsertMeta('name', 'twitter:image:alt', `${title} preview image`);

    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    link.setAttribute('href', canonicalUrl);

    let ld =
      document.head.querySelector<HTMLScriptElement>('script#axivon-ld-json') ??
      document.head.querySelector<HTMLScriptElement>('script[data-route-schema="true"]');

    if (noindex) {
      if (ld) ld.remove();
      return;
    }

    if (!ld) {
      ld = document.createElement('script');
      ld.id = 'axivon-ld-json';
      ld.type = 'application/ld+json';
      document.head.appendChild(ld);
    }

    ld.textContent = JSON.stringify(
      buildRouteJsonLd({
        title,
        description,
        cleanPath,
        canonicalUrl,
        pageType,
        publishedAt,
        modifiedAt,
        authorName,
        articleSection,
        keywords,
        faqs,
        imageUrl,
      })
    );
  }, [title, description, path, noindex, pageType, publishedAt, modifiedAt, authorName, articleSection, keywords, faqs, imageUrl]);

  return null;
}
