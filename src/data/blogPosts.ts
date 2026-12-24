export interface BlogSection {
  id: string;
  heading: string;
  paragraphs: string[];
  checklist?: string[];
  callout?: {
    label: string;
    text: string;
    tone: 'accent' | 'signal' | 'highlight';
  };
}

export interface BlogFaq {
  q: string;
  a: string;
}

export interface BlogTableRow extends Record<string, unknown> {
  item: string;
  category: string;
  impact: string;
  check: string;
  defaultBehavior: string;
}

export interface BlogPost {
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  tldr?: string;
  coverImage?: string;
  coverAlt?: string;
  category: 'Listicle' | 'MT5 Imports' | 'Accounting';
  publishedAt: string;
  readTime: string;
  featured?: boolean;
  tags: string[];
  intro: string[];
  sections: BlogSection[];
  tableTitle: string;
  tableDescription: string;
  tableColumns: Array<{
    key: keyof BlogTableRow & string;
    label: string;
    tone?: 'default' | 'accent' | 'signal' | 'highlight';
  }>;
  tableRows: BlogTableRow[];
  faqs: BlogFaq[];
  closingNote: string;
}

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: 'best-free-trade-journal-2027',
    title: 'Best Free Trade Journal 2027: What Actually Works Without a Paywall',
    shortTitle: 'Best Free Trade Journal 2027',
    description:
      'An honest comparison of the best free trade journal tools in 2027. Real trade limits, MT5 imports, fee math, prop-account separation, and what each free plan leaves out.',
    tldr: 'If you trade MT5 forex, gold, or prop challenges, AXIVON is the most practical free trade journal in 2027 because it parses HTML/XML/CSV statements without broker passwords and keeps accounts separate by currency. For heavy US stock execution volume, TradesViz still leads with 3,000 free executions a month. For pure manual logging with zero setup, Stonk Journal or a clean spreadsheet gets the job done.',
    category: 'Listicle',
    publishedAt: '2026-12-22',
    readTime: '8 min read',
    featured: true,
    tags: ['Best Free Trade Journal 2027', 'MT5', 'Prop Firms', 'Trading Journal'],
    intro: [
      'Most "best free trade journal 2027" lists are just affiliate roundups pushing $49/month trials with a free badge slapped on top. You sign up, upload one week of trades, and hit a lock screen asking for a card.',
      'This guide skips the filler. Every tool below has a real free tier that keeps working past day seven, along with the exact catch that comes with it.',
      'If you only care about one rule: pick a journal that matches how your broker exports data. A great stock journal is useless if you have to hand-type MT5 gold trades every night.',
    ],
    sections: [
      {
        id: 'what-to-check-before-importing',
        heading: 'Four Things That Actually Matter in a Free Trade Journal',
        paragraphs: [
          'Ignore AI coaching promises and fancy heatmaps until the basic math is right. A free journal only helps if you can trust its numbers at the end of the month.',
          'First, check commission and swap handling. Gross P&L makes a scalping week look green when fees actually dragged you flat or negative. Net P&L needs signed commission, swap, and fee columns included.',
          'Second, check how partial closes work. On MT5, closing half a position at TP1 and the rest at TP2 writes two deal rows under one Position ID. Bad importers double-count the trade and inflate your win rate.',
          'Third, check multi-account separation. Mixing a $100K funded challenge with a $1,000 personal account turns your drawdown chart into noise. Even worse, adding EUR and USD balances together without conversion is plain wrong.',
          'Fourth, check the credential policy. You should not have to hand over a live broker password or install a sketchy bridge just to read your own closed history.',
        ],
        checklist: [
          'Net P&L includes signed commission, swap, and fees.',
          'Partial exits group into a single position instead of doubling trade counts.',
          'Personal, challenge, and funded accounts stay in separate ledgers.',
          'Currency totals never mix USD, EUR, and GBP into one fake sum.',
        ],
      },
      {
        id: 'top-free-trade-journals-2027',
        heading: 'The Best Free Trade Journal Options in 2027',
        paragraphs: [
          'AXIVON (best for MT5, FX, gold, and prop accounts): [AXIVON](/) stays focused on one workflow: multi-account MetaTrader 5 journaling. It parses HTML, Open XML, and CSV statements in a staged preview, catches duplicate deals on overlapping uploads, and separates personal, challenge, and funded profiles strictly by currency. No broker logins or investor passwords required. The trade-off: direct US stock/options API sync is not the focus, and AI market bias analysis plus screenshot OCR live on Pro.',
          'TradesViz (best for high-volume US stock traders): [TradesViz](https://www.tradesviz.com/) still gives away the biggest free automated quota for equities, with up to 3,000 executions a month on one stock account. You get solid calendar views and dozens of charts. The trade-off: forex, futures, options, and multi-account dashboards are paid, and the UI feels crowded at first.',
          'Stonk Journal (best for simple manual logging): [Stonk Journal](https://stonkjournal.com/) keeps manual trade entry unlimited and free across stocks, options, futures, and FX. Setup tags and daily notes are clean and fast. The trade-off: no native MT5 statement importer, so high-frequency traders will burn out typing rows.',
          'Myfxbook (best for public MT4/MT5 verification): [Myfxbook](https://www.myfxbook.com/) has been free and ad-supported for years. It builds verified public links and clean equity curves. The trade-off: you have to share an investor password or run an EA, and there is barely any space for real trade review or setup notes.',
          'FX Blue (best for raw MT4/MT5 stats): [FX Blue](https://www.fxblue.com/) is genuinely free with deep mechanical metrics like hold time, MAE/MFE, and a trade simulator. The trade-off: the interface looks like 2012 and it is built for stats, not daily journaling.',
          'Google Sheets (best if you want total control): A spreadsheet costs nothing and never locks your data behind a pricing change. It works well for swing traders taking 3 to 5 trades a week. It breaks down once you start scaling partial exits, tracking multiple prop accounts, or importing 200+ rows a month.',
        ],
        callout: {
          label: 'Straight talk',
          text: 'The best free trade journal in 2027 is the one you will actually open on Friday night. Consistency beats a 100-feature dashboard you stop updating after two weeks.',
          tone: 'highlight',
        },
      },
      {
        id: 'weekly-review-routine',
        heading: 'A 15-Minute Weekly Review That Pays Off',
        paragraphs: [
          'Do not overcomplicate your journal. Once a week after Friday close, import your statement, check for duplicates, and answer three questions:',
          'Which setup made money after commissions and swaps? Which session or pair caused the biggest avoidable loss? Did you follow your daily loss limit on red days?',
          'Write two sentences per answer and close the tab. You do not need a novel. You need a clean feedback loop you can repeat for fifty weeks straight. See our [methodology page](/about) if you want the exact Net P&L and realized drawdown formulas we use.',
        ],
      },
    ],
    tableTitle: 'Best Free Trade Journal 2027: Side-by-Side',
    tableDescription:
      'What each free plan actually gives you, how trades get imported, and the main limitation to know upfront.',
    tableColumns: [
      { key: 'item', label: 'Journal' },
      { key: 'category', label: 'Best For' },
      { key: 'impact', label: 'Free Limit', tone: 'accent' },
      { key: 'check', label: 'Import Method' },
      { key: 'defaultBehavior', label: 'Main Catch', tone: 'highlight' },
    ],
    tableRows: [
      {
        item: 'AXIVON',
        category: 'MT5 / FX / Prop Firms',
        impact: 'Free tier (isolated accounts)',
        check: 'HTML, XML, CSV, Manual',
        defaultBehavior: 'Built for MT5; AI tools require Pro',
      },
      {
        item: 'TradesViz',
        category: 'US Stock Traders',
        impact: '3,000 executions/mo (1 acct)',
        check: 'Broker sync, CSV, Manual',
        defaultBehavior: 'Stocks only on free; busy UI',
      },
      {
        item: 'Stonk Journal',
        category: 'Manual Logging',
        impact: 'Unlimited manual trades',
        check: 'Manual entry',
        defaultBehavior: 'No MT5 statement parser',
      },
      {
        item: 'Myfxbook',
        category: 'Public MT4/MT5 Links',
        impact: 'Free (ad-supported)',
        check: 'Investor password or EA',
        defaultBehavior: 'Weak notes; needs login or EA',
      },
      {
        item: 'FX Blue',
        category: 'Raw MT4/MT5 Metrics',
        impact: '100% free',
        check: 'EA / Statement sync',
        defaultBehavior: 'Dated UI; light journaling',
      },
      {
        item: 'Google Sheets',
        category: 'Low-Volume DIY',
        impact: '100% free',
        check: 'Manual / CSV paste',
        defaultBehavior: 'Fragile with partial closes',
      },
    ],
    faqs: [
      {
        q: 'What is the best free trade journal in 2027 for MT5?',
        a: 'AXIVON is the strongest free option for MetaTrader 5 traders who want clean account isolation, duplicate protection on overlapping uploads, and signed fee math without giving up broker passwords.',
      },
      {
        q: 'Are there free trade journals with no trade limit?',
        a: 'Yes. Manual-first tools like Stonk Journal and spreadsheets have no practical trade cap. On the automated side, AXIVON handles MT5 statement imports cleanly on its free workflow, while TradesViz caps free US stock imports at 3,000 executions per month.',
      },
      {
        q: 'Should I use a spreadsheet or a dedicated trade journal?',
        a: 'If you take fewer than 5 simple trades a week on one account, a spreadsheet works fine. Once you manage multiple prop accounts, scale out of positions, or trade in more than one currency, a dedicated importer saves hours and stops math errors.',
      },
      {
        q: 'Is sharing my MT5 investor password with a journal safe?',
        a: 'It gives a third-party server read access to your account history and open trades, and some prop firms flag it. Exporting HTML, XML, or CSV statements avoids sharing credentials completely.',
      },
    ],
    closingNote:
      'Skip the 7-day trial loop. Set up a free multi-account journal on [AXIVON](/sign-up) with read-only MT5 imports, or [browse our other guides](/blog) for statement checklists and accounting breakdowns.',
  },
  {
    slug: 'best-free-trading-journal-apps-for-day-traders-in-2026',
    title: 'Best Free Trading Journal Apps for Day Traders in 2026',
    shortTitle: 'Best Free Trading Journal Apps for Day Traders in 2026',
    description:
      'Compare the best free trading journal apps for day traders in 2026. Check real monthly limits, MT5 imports, prop isolation, and zero-password options.',
    tldr: 'The best free trading journal app depends on your broker and volume. For MetaTrader 5 and prop-firm day traders, AXIVON is the top free pick because it isolates accounts by currency and parses MT5 statements or screenshots without broker passwords. Stock day traders with heavy CSV volume can use TradesViz (3,000 free executions monthly), while manual loggers can start with Stonk Journal or ChartRecap.',
    category: 'Listicle',
    publishedAt: '2026-12-14',
    readTime: '11 min read',
    featured: true,
    tags: ['Day Trading', 'Free Trading Journal', 'MT5', 'Prop Firms', '2026'],
    intro: [
      'Search for the best free trading journal apps for day traders in 2026 and you will hit a common trap. Many "free" apps are seven-day trials that lock basic exports behind a $49 monthly paywall.',
      'If you day trade every morning, a 20-trade monthly cap runs out by Wednesday. Worse, mixing a prop challenge with a personal account in one ledger hides your real drawdown and skews every stat.',
      'We reviewed the free tiers of major trading journals to see what actually works without a credit card. We checked three things: how fast you can import trades, whether partial closes and fees stay accurate, and whether multiple accounts stay separate.',
      'Below, you will find the hard numbers behind why day traders fail without a review system, followed by an honest look at the top free apps and [all trading journal guides](/blog) on our site.',
    ],
    sections: [
      {
        id: 'why-day-traders-fail-without-a-journal',
        heading: 'Why Do Day Traders Fail Without a Trading Journal?',
        paragraphs: [
          'Most day traders fail because unmeasured fees, overtrading, and emotional exits quietly eat their edge. Without a trading journal, you cannot see which setups pay and which habits drain your balance.',
          'The numbers across global markets are blunt. Mandatory disclosures from the [European Securities and Markets Authority](https://www.esma.europa.eu/) show that 74% to 89% of retail CFD accounts lose money. Academic data tells the same story.',
          'In a landmark study from [UC Berkeley finance research](https://faculty.haas.berkeley.edu/odean/), professors Brad Barber and Terrance Odean studied over 66,000 household brokerage accounts. The most active traders earned 11.4% a year while the overall market returned 17.9%, largely due to overconfidence and transaction costs.',
          'A newer study on Brazilian futures traders, [Day Trading for a Living](https://bibliotecadigital.fgv.br/), tracked nearly 20,000 day traders. About 97% of traders who kept going past 300 days lost money.',
          'A journal does not magically fix a bad strategy. What it does is expose three leaks you miss in real time: fee drag from commissions and swaps, cutting winning trades too early, and taking revenge trades after a red morning. Understanding our [realized drawdown methodology](/disclaimer) helps you measure these leaks on closed trades instead of guessing.',
        ],
        callout: {
          label: 'Key takeaway',
          text: 'You cannot fix overtrading or commission drag from memory. Reviewing closed trades each week turns vague feelings into hard numbers.',
          tone: 'accent',
        },
      },
      {
        id: 'what-makes-a-free-journal-usable',
        heading: 'What Makes a Free Trading Journal Actually Usable for Day Traders?',
        paragraphs: [
          'A usable free trading journal needs four things: a generous or unlimited trade cap, accurate partial-exit grouping, signed fee math, and strict account isolation. If an app fails any of these, your stats will lie to you.',
          'First, watch out for hidden monthly limits. Day traders often fire off 5 to 20 executions a day when scaling in and out. A free plan capped at 30 trades a month breaks in three days.',
          'Second, check how the tool handles partial closes. In [MetaTrader 5 documentation](https://www.metatrader5.com/), one trade can create multiple deal rows under a single Position ID when you scale out. If a journal counts every deal row as a separate trade, your win rate looks higher than it really is.',
          'Third, Net P&L must include signed commissions, overnight swaps, and broker fees. Gross profit alone makes high-frequency scalping look profitable when fees actually put you in the red. You can read our [transparent accounting rules](/about) to see how exact Net P&L reconciliation works.',
          'Fourth, keep your accounts and currencies separate. Never let a journal add USD, EUR, and GBP balances together without conversion, and never blend a $100K prop challenge with a $2,000 personal account.',
        ],
        checklist: [
          'Monthly limit fits your real execution count (look for 1,000+ or unlimited).',
          'Partial exits roll into one parent trade using Position ID or order grouping.',
          'Commissions, swaps, and fees stay signed inside Net P&L.',
          'Personal, challenge, and funded profiles stay isolated by currency and timezone.',
        ],
      },
      {
        id: 'best-free-trading-journal-apps-2026',
        heading: 'Best Free Trading Journal Apps for Day Traders in 2026',
        paragraphs: [
          'Each free trading journal below fits a different market and workflow. Instead of crowning one universal winner, match the app to your broker, asset class, and daily trade count.',
          '1. AXIVON (Best for MetaTrader 5 and Prop Firm Isolation): If you trade forex, gold (XAUUSD), or indices on MT5, [AXIVON](/) is built for your exact workflow. It keeps personal, challenge, and funded accounts in separate ledgers with strict per-currency grouping (so USD and EUR never mix). You can import MT5 HTML, Open XML, or custom CSV statements, log trades manually, or scan up to 5 MT5 Mobile screenshots with AI duplicate checks. Best of all, it never asks for your broker login.',
          '2. TradesViz (Best for US Stock Day Traders): [TradesViz](https://www.tradesviz.com/) offers the largest free automated quota in the industry: up to 3,000 executions per month on 1 account for US stocks. You get over 80 charts, a daily P&L calendar, and tag filters. The catch is that futures, options, forex, and multi-account views require a paid plan, and the dense dashboard takes time to learn.',
          '3. Stonk Journal (Best for Unlimited Manual Logging): [Stonk Journal](https://stonkjournal.com/) is 100% free with unlimited manual trades and accounts across stocks, options, futures, and forex. Its calendar and setup tags are clean and fast. However, it leans heavily on manual entry and lacks native MT5 statement parsing.',
          '4. ChartRecap (Best Balanced Free Single-Account Journal): [ChartRecap](https://chartrecap.app/) provides unlimited single-account logging with zero credit card prompts. You get R-multiple tracking, chart captures, and plan-versus-execution notes. Like Stonk Journal, scaling across multiple prop accounts is harder inside a single-profile setup.',
          '5. Myfxbook (Best for Public MT4/MT5 Track Records): [Myfxbook](https://www.myfxbook.com/) has tracked MT4 and MT5 accounts for free for over a decade, supported by on-site ads. It builds automated equity curves and verified share links, but it requires an EA bridge or investor password and offers very little room for psychology notes or setup playbooks.',
          '6. FX Blue (Best for Raw MT4/MT5 Statistics): [FX Blue](https://www.fxblue.com/) is completely free with no subscription paywalls. It calculates deep raw metrics like MAE/MFE, hold times, and even offers a free market simulator. Its interface looks dated and does not support rich qualitative journaling.',
          '7. Kinfo (Best Mobile-First Broker Sync): [Kinfo](https://kinfo.com/) gives you free direct broker sync for supported US stock, futures, and crypto brokers in a clean mobile app. Advanced exports and detailed reports sit behind its paid Pro tiers, and it does not parse MT5 statements.',
          '8. Google Sheets and Notion (Best Free DIY Templates): Both tools cost nothing and let you design custom psychology checklists or formulas. The downside hits around trade 50: manual typing causes copy-paste errors, and spreadsheets break fast when you try to merge partial closes or track multi-currency drawdowns.',
        ],
        callout: {
          label: 'Honest check',
          text: 'Before committing to any free app, export one week of your own broker history and test how long it takes to import, tag, and verify Net P&L.',
          tone: 'signal',
        },
      },
      {
        id: 'comparison-table-free-limits',
        heading: 'Side-by-Side Comparison: Free Trading Journal Limits in 2026',
        paragraphs: [
          'Free plans often hide their real limits in the fine print. Use the comparison table below to check monthly execution caps, supported markets, and whether an app asks for your broker password.',
        ],
      },
      {
        id: 'journal-mt5-without-passwords',
        heading: 'How Do You Journal MT5 and Prop Firm Trades Without Sharing Broker Passwords?',
        paragraphs: [
          'You can journal MetaTrader 5 and prop firm trades safely by exporting read-only HTML, Open XML, or CSV statements from your terminal, or by scanning mobile history screenshots. These methods keep your investor and master passwords completely private.',
          'Many traders hesitate to hand over broker credentials to third-party web servers, especially on funded prop accounts with strict IP and security rules. A read-only statement workflow solves that risk cleanly.',
          'On MT5 Desktop, open your Toolbox, click History, right-click, and save a Report as HTML or Open XML. Drop that file into a staged import preview. The parser groups partial exits by Position ID, skips unfilled pending orders, and checks deal IDs plus trade fingerprints so overlapping weekly uploads never double-count trades.',
          'If you trade on MT5 Mobile where no HTML export button exists, you can upload closed-history screenshots instead. Look for [ephemeral AI screenshot privacy](/privacy-policy) so your images are parsed for trade fields and deleted right away without being saved to cloud storage.',
        ],
        checklist: [
          'Never share a master password with any external journal or portfolio site.',
          'Use a staging preview to inspect flagged duplicates before committing new trades.',
          'Set each account profile to its real IANA timezone so late New York closes land on the right calendar day.',
        ],
      },
      {
        id: 'which-free-journal-should-you-pick',
        heading: 'Which Free Trading Journal Should You Pick in 2026?',
        paragraphs: [
          'Pick AXIVON if you trade MetaTrader 5 or manage separate prop and personal accounts. Pick TradesViz if you trade US stocks via broker CSVs. Pick Stonk Journal or ChartRecap if you prefer simple manual logging across a few weekly trades.',
          'The best software is the one you will actually open after a losing session. If importing takes 20 minutes of spreadsheet cleanup, you will skip it on red days, which are the exact days you need to review most.',
          'Keep your workflow simple: isolate each account, verify Net P&L after fees, tag your setup and emotional state, and run a 15-minute review every Sunday before the market opens.',
        ],
        callout: {
          label: 'Decision rule',
          text: 'Match the tool to your broker first: MT5 and prop traders need Position ID grouping and currency isolation; US stock scalpers need high execution caps.',
          tone: 'highlight',
        },
      },
    ],
    tableTitle: '2026 Free Trading Journal Limits & Features',
    tableDescription:
      'Compare monthly limits, supported markets, import workflows, and password requirements across the top free trading journals.',
    tableColumns: [
      { key: 'item', label: 'Journal App', tone: 'default' },
      { key: 'category', label: 'Best For', tone: 'signal' },
      { key: 'impact', label: 'Free Limit', tone: 'accent' },
      { key: 'check', label: 'Import Method', tone: 'highlight' },
      { key: 'defaultBehavior', label: 'Passwords & Isolation' },
    ],
    tableRows: [
      {
        item: 'AXIVON',
        category: 'MT5 & Prop Firms',
        impact: 'Free local journal',
        check: 'MT5 HTML/XML/CSV, AI Screenshot, Manual',
        defaultBehavior: 'Zero passwords; strict currency isolation',
      },
      {
        item: 'TradesViz',
        category: 'US Stocks',
        impact: '3,000 executions/mo (1 acct)',
        check: 'Broker sync, CSV, Manual',
        defaultBehavior: 'Stocks only on free tier',
      },
      {
        item: 'Stonk Journal',
        category: 'Manual Logging',
        impact: 'Unlimited manual trades',
        check: 'Manual entry',
        defaultBehavior: 'No MT5 parser; manual accounts',
      },
      {
        item: 'ChartRecap',
        category: 'Single Account',
        impact: 'Unlimited trades (1 acct)',
        check: 'Manual & CSV',
        defaultBehavior: 'Single account profile on free',
      },
      {
        item: 'Myfxbook',
        category: 'MT4/MT5 Tracking',
        impact: 'Free (ad-supported)',
        check: 'Investor password or EA',
        defaultBehavior: 'Requires broker login or EA',
      },
      {
        item: 'FX Blue',
        category: 'Raw MT4/MT5 Stats',
        impact: '100% free',
        check: 'EA / Statement sync',
        defaultBehavior: 'Statistical focus; dated UI',
      },
      {
        item: 'Kinfo',
        category: 'Mobile Synced',
        impact: 'Free basic sync',
        check: 'Direct broker API sync',
        defaultBehavior: 'Supported US/crypto brokers only',
      },
      {
        item: 'Google Sheets / Notion',
        category: 'Custom DIY',
        impact: '100% free',
        check: 'Manual / CSV paste',
        defaultBehavior: 'Breaks on partial closes & scale',
      },
    ],
    faqs: [
      {
        q: 'Are free trading journal apps actually free, or do they expire after a trial?',
        a: 'Several apps offer permanent free tiers rather than timed trials. AXIVON, Stonk Journal, ChartRecap, FX Blue, Myfxbook, and Google Sheets are free to use without a seven-day cutoff, while TradesViz offers a permanent free plan capped at 3,000 US stock executions per month.',
      },
      {
        q: 'Which free trading journal is best for MetaTrader 5 (MT5) day traders?',
        a: 'AXIVON is built specifically for MT5 day traders. It groups partial closes by MT5 Position ID, keeps signed commissions and swaps inside Net P&L, catches duplicate deals on overlapping uploads, and supports MT5 Mobile screenshots without asking for broker passwords.',
      },
      {
        q: 'How many trades per month do free trading journals allow?',
        a: 'Limits vary widely by platform. Many paid tools cap free accounts at 20 to 30 trades per month, whereas TradesViz allows 3,000 stock executions monthly, and manual-first tools like Stonk Journal, ChartRecap, and AXIVON allow unlimited logging.',
      },
      {
        q: 'Is it safe to give a trading journal my MT5 investor password?',
        a: 'Sharing an investor password gives an external server read access to your live account history and open positions, which some prop firms discourage. Using read-only MT5 HTML, Open XML, or CSV exports (or ephemeral mobile screenshots) keeps all broker credentials off third-party servers.',
      },
      {
        q: 'Can I track prop firm challenges and personal accounts in the same free journal?',
        a: 'Yes, if the journal supports isolated account profiles. AXIVON separates personal, prop challenge, funded, and demo accounts into independent ledgers and groups multi-currency totals strictly by USD, EUR, or GBP so balances never mix.',
      },
    ],
    closingNote:
      'Consistent day traders treat trade review like pre-market prep: short, honest, and backed by exact numbers. Start your free multi-account journal on AXIVON today, or [ask our support team](/contact) if you need help mapping a custom broker CSV or MT5 statement.',
  },
  {
    slug: '10-best-free-trading-journal-software-in-2026',
    title: '10 Best Free Trading Journal Software in 2026 (Tested for Real Workflows)',
    shortTitle: '10 Best Free Trading Journal Software in 2026',
    description:
      'An honest, side-by-side breakdown of the 10 best free trading journal software options in 2026, covering MT5 imports, prop account isolation, free-tier limits, and manual vs automated trade-offs.',
    category: 'Listicle',
    publishedAt: '2026-12-13',
    readTime: '9 min read',
    featured: false,
    tags: ['Trading Journal', '2026 Guide', 'Free Tools', 'MT5', 'Prop Firms'],
    intro: [
      'Most "best free trading journal" roundups list tools that lock basic exports behind a $49/month paywall after seven days. If you are trading a personal account, grinding through a prop firm evaluation, or running both side by side, you need to know what is actually usable for free and where the catch is.',
      'We evaluated ten trading journals you can genuinely use without a credit card in 2026, looking at three practical questions: how trades get imported, whether multiple accounts and currencies stay separate, and how much friction you hit after 100+ trades.',
    ],
    sections: [
      {
        id: 'axivon-multi-account-mt5',
        heading: 'AXIVON: Best Free Journal for MT5 & Prop Account Isolation',
        paragraphs: [
          'AXIVON is built around a problem most journals ignore: traders rarely run just one account. If you mix a $100K USD prop challenge, a EUR funded account, and a small personal ledger into one dashboard, your drawdown and win rate stop meaning anything.',
          'You can log trades manually, drop in MetaTrader 5 HTML, Open XML, or CSV statements, or upload MT5 mobile history screenshots for AI extraction into a staged preview with duplicate detection and zero broker passwords required.',
        ],
        checklist: [
          'Isolated profiles per account with strict per-currency P&L grouping (never adds USD + EUR).',
          'Groups MT5 partial exits by Position ID and keeps commissions and swaps signed.',
          'Trade-off: Focused on post-trade journaling and MT5 workflows rather than automated live broker API sync.',
        ],
        callout: {
          label: 'Best for',
          text: 'Forex, gold, and index traders running personal, challenge, and funded accounts who want clean MT5 imports without handing over broker logins.',
          tone: 'accent',
        },
      },
      {
        id: 'stonk-journal',
        heading: 'Stonk Journal: Best 100% Free Web Journal for Manual Stock & Options Logging',
        paragraphs: [
          'Stonk Journal is one of the few completely free, ad-free web journals that has stayed free without crippling core features. Its calendar view, simple setup tagging, and daily notes make it easy to build a journaling habit.',
          'The catch is that it is primarily manual-first and geared toward US equities and options. If you scale out of MT5 positions three times a session or need multi-currency prop ledgers, you will end up doing extra spreadsheet math before typing numbers in.',
        ],
        checklist: [
          'Zero cost and clean calendar-driven review flow.',
          'Trade-off: Limited native support for MetaTrader 5 HTML/XML statements and multi-currency isolation.',
        ],
      },
      {
        id: 'tradesviz-free-tier',
        heading: 'TradesViz: Most Generous Free Execution Quota for Equities & Futures',
        paragraphs: [
          'TradesViz offers a genuine free tier that supports up to 3,000 executions per month, far more than most freemium competitors. Its strength is analytical depth across stocks, options, futures, and crypto.',
          'Because it packs dozens of charts and widgets onto every screen, new users often spend more time configuring dashboards than reviewing trades. Still, if you trade US futures or equities and want free CSV/broker imports, it is hard to beat on raw quota.',
        ],
        checklist: [
          'Up to 3,000 free executions per month with broad broker CSV support.',
          'Trade-off: Dense interface and advanced multi-account/AI features sit on paid tiers.',
        ],
      },
      {
        id: 'myfxbook',
        heading: 'Myfxbook: Classic Free Forex & MT5 Portfolio Tracker',
        paragraphs: [
          'Myfxbook has been the default free forex tracker for over a decade. Connecting an MT4 or MT5 account gives you automated equity curves, drawdown stats, and public track-record links.',
          'However, it feels more like a social portfolio site than a focused trading journal. It relies on investor passwords or an EA bridge, displays heavy banner ads on free accounts, and offers minimal playbook or psychology review tools.',
        ],
        checklist: [
          'Automated MT4/MT5 tracking and verified track-record links.',
          'Trade-off: Requires sharing investor credentials or running an EA, plus ad-heavy UI.',
        ],
      },
      {
        id: 'fx-blue',
        heading: 'FX Blue: Best No-Frills Free MT4/MT5 Raw Metrics',
        paragraphs: [
          'If you do not care about modern UI and just want raw, accurate MT4/MT5 numbers (MAE/MFE, risk-reward distribution, and session breakdowns), FX Blue is completely free and thorough.',
          'The interface looks like 2010 web software and does not give you rich daily journal reflections, screenshot galleries, or modern dark-mode ergonomics. Many traders use it as a secondary verification tool rather than their daily workspace.',
        ],
        checklist: [
          'Strong raw statistical breakdowns (MAE/MFE, hold times, symbol splits) at zero cost.',
          'Trade-off: Dated interface and weak qualitative journaling workflow.',
        ],
      },
      {
        id: 'kinfo',
        heading: 'Kinfo: Best Free Mobile-First Synced Journal',
        paragraphs: [
          'Kinfo takes a mobile-first, social-accountability approach to journaling. You can link supported equity, futures, or crypto brokers for free and see clean win rate, profit factor, and daily P&L cards on your phone.',
          'Like most free broker-synced apps, customization is light. If your edge depends on detailed setup playbooks, custom tags, or MT5 prop-challenge isolation, you will quickly outgrow it.',
        ],
        checklist: [
          'Fast mobile app with free broker connections for supported US/crypto brokers.',
          'Trade-off: No MT5 statement parser and limited custom playbook analytics.',
        ],
      },
      {
        id: 'tradingview-notes',
        heading: 'TradingView (Chart Notes & Paper Log): Best for Visual Chart Context',
        paragraphs: [
          'Most traders already live inside TradingView all day. Using its text notes, idea snapshots, and Paper Trading account history gives you a free, zero-friction way to capture chart context right at execution.',
          'Where it falls short is accounting. TradingView does not aggregate your external MT5 or prop-firm statements into a unified, currency-safe performance ledger with expectancy and drawdown metrics.',
        ],
        checklist: [
          'Zero extra tools needed if you already chart on TradingView.',
          'Trade-off: Chart annotations only, not a real multi-account P&L ledger.',
        ],
      },
      {
        id: 'notion-templates',
        heading: 'Notion: Best Free Workspace for Qualitative Playbooks & Mindset',
        paragraphs: [
          'Notion free personal plans let you build custom databases with chart screenshots, pre-market checklists, and end-of-week reviews. If your biggest leak is emotional overtrading rather than math, Notion flexibility is hard to beat.',
          'The downside shows up around trade 50: typing every entry, exit, commission, and swap by hand gets exhausting, and Notion formulas struggle with partial exits and realized drawdown curves.',
        ],
        checklist: [
          'Unlimited custom properties, embedded screenshots, and clean weekly review templates.',
          'Trade-off: 100% manual data entry with no MT5 import or duplicate protection.',
        ],
      },
      {
        id: 'google-sheets',
        heading: 'Google Sheets: Best Free Spreadsheet for Custom Math',
        paragraphs: [
          'A well-built Google Sheet costs nothing, works on any device, and lets you write exact formulas for commissions, R-multiples, and prop-firm daily loss limits.',
          'Every experienced trader eventually hits the spreadsheet wall: one broken copy-paste corrupts a column, partial closes require messy helper rows, and maintaining separate tabs for USD and EUR accounts becomes a chore.',
        ],
        checklist: [
          'Total formula control and instant CSV compatibility.',
          'Trade-off: Fragile at scale, time-consuming to maintain, and prone to duplicate paste errors.',
        ],
      },
      {
        id: 'obsidian-vault',
        heading: 'Obsidian: Best Free Offline-First Markdown Trading Vault',
        paragraphs: [
          'Obsidian stores plain Markdown files locally on your machine for free. Pairing daily trading notes with linked setup pages creates a searchable knowledge base of how your setups behave over months.',
          'Like Notion, it has no native broker statement parser or equity-curve engine, so it works best alongside a dedicated ledger tool rather than as your sole source of P&L truth.',
        ],
        checklist: [
          'Private, local-first Markdown files with fast backlinking between setups and daily notes.',
          'Trade-off: Requires manual logging or custom scripts for trade metrics.',
        ],
      },
    ],
    tableTitle: '2026 Free Trading Journal Comparison',
    tableDescription:
      'Quick side-by-side check of free-tier limits, MT5 support, and account isolation across all ten tools.',
    tableColumns: [
      { key: 'item', label: 'Software', tone: 'default' },
      { key: 'category', label: 'Best For', tone: 'signal' },
      { key: 'impact', label: 'Import Method', tone: 'accent' },
      { key: 'check', label: 'Free Tier Catch', tone: 'highlight' },
      { key: 'defaultBehavior', label: 'MT5 & Multi-Currency' },
    ],
    tableRows: [
      {
        item: 'AXIVON',
        category: 'MT5 & Prop Accounts',
        impact: 'MT5 HTML/XML/CSV, AI Screenshot, Manual',
        check: 'Post-trade only (no live broker API)',
        defaultBehavior: 'Native MT5 + strict currency isolation',
      },
      {
        item: 'Stonk Journal',
        category: 'Manual Equities',
        impact: 'Manual entry',
        check: 'No native MT5 parser',
        defaultBehavior: 'Single-currency manual',
      },
      {
        item: 'TradesViz',
        category: 'US Stocks & Futures',
        impact: 'Broker sync, CSV, Manual',
        check: '3,000 executions/mo cap on free',
        defaultBehavior: 'Partial (paid for full multi-account)',
      },
      {
        item: 'Myfxbook',
        category: 'MT4/MT5 Tracking',
        impact: 'Investor password / EA',
        check: 'Ads + requires broker credentials',
        defaultBehavior: 'MT4/MT5 per linked profile',
      },
      {
        item: 'FX Blue',
        category: 'Raw MT4/MT5 Stats',
        impact: 'Broker sync / statement',
        check: 'Dated UI, minimal notes',
        defaultBehavior: 'MT4/MT5 raw metrics',
      },
      {
        item: 'Kinfo',
        category: 'Mobile Synced',
        impact: 'Broker API sync',
        check: 'Limited custom tags, no MT5',
        defaultBehavior: 'Supported brokers only',
      },
      {
        item: 'TradingView',
        category: 'Chart Context',
        impact: 'Chart notes & paper log',
        check: 'Not a full P&L ledger',
        defaultBehavior: 'No external statement import',
      },
      {
        item: 'Notion',
        category: 'Playbooks & Mindset',
        impact: 'Manual entry',
        check: 'No automated P&L or equity curve',
        defaultBehavior: 'Manual properties only',
      },
      {
        item: 'Google Sheets',
        category: 'Custom Formulas',
        impact: 'Manual / CSV paste',
        check: 'Breaks on partial exits & scale',
        defaultBehavior: 'Manual tabs per currency',
      },
      {
        item: 'Obsidian',
        category: 'Offline Notes',
        impact: 'Manual Markdown',
        check: 'No built-in trade analytics',
        defaultBehavior: 'Manual notes only',
      },
    ],
    faqs: [],
    closingNote:
      'The best free trading journal is the one you will actually open after a red day. If you trade MetaTrader 5 or juggle prop evaluations alongside personal capital, start with a tool that isolates currencies and catches duplicate imports automatically so your review time goes into execution, not data cleanup.',
  },
];

export function getBlogPostBySlug(slug: string | undefined): BlogPost | undefined {
  if (!slug) return undefined;
  return BLOG_POSTS.find((post) => post.slug === slug);
}
