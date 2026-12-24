import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import { BLOG_POSTS, getBlogPostBySlug } from '../data/blogPosts';
import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';
import { SharePageButtons } from '../components/SharePageButtons';
import { InteractiveTable, InteractiveTableColumn } from '../components/InteractiveTable';
import {
  BlogArticleCard,
  formatBlogDate,
  sortBlogPostsLatestFirst,
} from '../components/BlogArticleCard';
import { NotFoundPage } from './NotFoundPage';

const LINK_PATTERN = /\[([^\]]+)\]\(([^)]+)\)/g;

function renderRichText(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  LINK_PATTERN.lastIndex = 0;

  while ((match = LINK_PATTERN.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const label = match[1];
    const href = match[2];
    const linkClass = 'underline underline-offset-4 transition-colors hover:text-[var(--accent)]';
    if (href.startsWith('/')) {
      parts.push(
        <Link
          key={`${href}-${match.index}`}
          to={href}
          className={linkClass}
          style={{ color: 'var(--text-primary)' }}
        >
          {label}
        </Link>
      );
    } else {
      parts.push(
        <a
          key={`${href}-${match.index}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={linkClass}
          style={{ color: 'var(--text-primary)' }}
        >
          {label}
        </a>
      );
    }
    lastIndex = LINK_PATTERN.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}

export function BlogPostPage() {
  const { slug } = useParams();
  const post = getBlogPostBySlug(slug);

  const relatedPosts = useMemo(() => {
    if (!post) return [];
    return sortBlogPostsLatestFirst(BLOG_POSTS.filter((item) => item.slug !== post.slug)).slice(0, 3);
  }, [post]);

  if (!post) return <NotFoundPage />;

  const tableColumns: InteractiveTableColumn<Record<string, unknown>>[] = post.tableColumns.map((col) => ({
    key: col.key,
    label: col.label,
    tone: col.tone,
  }));

  const articlePath = `/blog/${post.slug}`;
  const outlineItems = [
    ...post.sections.map((s) => ({ id: s.id, label: s.heading })),
    { id: 'comparison-table', label: post.tableTitle },
    ...(post.faqs && post.faqs.length > 0 ? [{ id: 'faq', label: 'FAQ' }] : []),
  ];

  return (
    <PublicLayout showReadingProgress>
      <SeoHead
        title={`${post.shortTitle} | AXIVON Blog`}
        description={post.description}
        path={articlePath}
        pageType="BlogPosting"
        publishedAt={post.publishedAt}
        modifiedAt={post.publishedAt}
        authorName="AXIVON Editorial"
        articleSection={post.category}
        keywords={post.tags}
        faqs={post.faqs}
        imageUrl={post.coverImage}
      />

      <main className="pb-20 sm:pb-28">
        <div className="mx-auto w-full max-w-[1140px] px-5 sm:px-8">
          {/* Top back link + clean editorial masthead */}
          <header
            className="border-b pt-20 pb-8 sm:pt-24 sm:pb-10"
            style={{ borderColor: 'var(--border)' }}
          >
            <Link
              to="/blog"
              className="inline-flex min-h-[36px] items-center gap-1.5 text-sm no-underline transition-colors hover:text-[var(--text-primary)]"
              style={{ color: 'var(--text-muted)' }}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>All guides</span>
            </Link>

            <div className="mt-6 max-w-[780px]">
              <div
                className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                  {post.category}
                </span>
                <span aria-hidden="true">/</span>
                <time dateTime={post.publishedAt} className="tabular-nums">
                  {formatBlogDate(post.publishedAt)}
                </time>
                <span aria-hidden="true">/</span>
                <span className="tabular-nums">{post.readTime}</span>
                <span aria-hidden="true">/</span>
                <Link
                  to="/about"
                  className="no-underline transition-colors hover:text-[var(--text-primary)]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  AXIVON Editorial
                </Link>
              </div>

              <h1
                className="mt-4 text-3xl font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[2.75rem]"
                style={{ color: 'var(--text-primary)', textWrap: 'balance' }}
              >
                {post.title}
              </h1>

              <p
                className="mt-4 max-w-[62ch] text-base leading-[1.68] sm:text-lg"
                style={{ color: 'var(--text-secondary)', textWrap: 'pretty' }}
              >
                {post.description}
              </p>

              <div className="mt-6">
                <SharePageButtons
                  title={post.title}
                  path={articlePath}
                  summary={post.description}
                  compact
                />
              </div>
            </div>
          </header>

          {/* Cover image — full-column, borderless editorial frame */}
          {post.coverImage && (
            <figure className="mt-8 sm:mt-10">
              <img
                src={post.coverImage}
                alt={post.coverAlt}
                width={1200}
                height={675}
                decoding="async"
                className="aspect-[16/9] w-full rounded-lg object-cover"
              />
            </figure>
          )}

          {/* Two-column editorial reading layout on desktop */}
          <div className="mt-10 grid grid-cols-1 gap-10 sm:mt-12 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-14">
            {/* Desktop sticky outline rail */}
            <aside className="hidden lg:block">
              <nav aria-label="Article sections" className="sticky top-24">
                <p className="mb-3 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  In this guide
                </p>
                <ol
                  className="space-y-1 border-l pl-4"
                  style={{ borderColor: 'var(--border)' }}
                >
                  {outlineItems.map((item) => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        className="block py-1.5 text-[13px] leading-snug no-underline transition-colors hover:text-[var(--text-primary)]"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {item.label}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            </aside>

            {/* Continuous editorial article flow */}
            <div className="min-w-0">
              <article className="max-w-[68ch] space-y-10">
                {post.tldr && (
                  <p
                    className="border-l-2 py-0.5 pl-4 text-[16px] leading-[1.7] sm:text-[17px]"
                    style={{ borderColor: 'var(--text-primary)', color: 'var(--text-primary)' }}
                  >
                    {post.tldr}
                  </p>
                )}

                <div className="space-y-5">
                  {post.intro.map((paragraph) => (
                    <p
                      key={paragraph}
                      className="text-[16px] leading-[1.8] sm:text-[17px]"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {renderRichText(paragraph)}
                    </p>
                  ))}
                </div>

                <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                  {post.sections.map((section, idx) => (
                    <section
                      key={section.id}
                      id={section.id}
                      className={`scroll-mt-24 space-y-4 ${idx === 0 ? 'pb-10' : 'py-10'}`}
                    >
                      <h2
                        className="text-xl font-semibold leading-snug tracking-[-0.02em] sm:text-2xl"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {section.heading}
                      </h2>

                      <div className="space-y-4">
                        {section.paragraphs.map((paragraph) => (
                          <p
                            key={paragraph}
                            className="text-[16px] leading-[1.8] sm:text-[17px]"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {renderRichText(paragraph)}
                          </p>
                        ))}
                      </div>

                      {section.checklist && section.checklist.length > 0 && (
                        <ul className="space-y-3 pt-2">
                          {section.checklist.map((item) => (
                            <li
                              key={item}
                              className="flex items-start gap-3 text-[15px] leading-[1.68] sm:text-base"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              <Check
                                className="mt-1 h-4 w-4 shrink-0"
                                strokeWidth={2}
                                style={{ color: 'var(--accent)' }}
                                aria-hidden="true"
                              />
                              <span>{renderRichText(item)}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {section.callout && (
                        <div
                          className="mt-2 border-l-2 py-0.5 pl-4 text-[15px] leading-[1.7] sm:text-base"
                          style={{ borderColor: 'var(--border)' }}
                        >
                          <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                            {section.callout.label}:{' '}
                          </span>
                          <span style={{ color: 'var(--text-secondary)' }}>
                            {renderRichText(section.callout.text)}
                          </span>
                        </div>
                      )}
                    </section>
                  ))}
                </div>
              </article>

              {/* Open hairline breakout table — zero box wrapper */}
              <div
                id="comparison-table"
                className="mt-10 scroll-mt-24 border-t pt-10"
                style={{ borderColor: 'var(--border)' }}
              >
                <InteractiveTable
                  title={post.tableTitle}
                  description={post.tableDescription}
                  columns={tableColumns}
                  rows={post.tableRows}
                  rowKey={(row) => String(row.item)}
                  filterKey="category"
                  searchPlaceholder="Search entries..."
                />
              </div>

              {/* Conclusion & FAQs */}
              <div className="mt-12 max-w-[68ch] space-y-12">
                <section className="space-y-3">
                  <h2
                    className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Final thoughts
                  </h2>
                  <p
                    className="text-[16px] leading-[1.8] sm:text-[17px]"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {renderRichText(post.closingNote)}
                  </p>
                </section>

                {post.faqs && post.faqs.length > 0 && (
                  <section
                    id="faq"
                    className="scroll-mt-24 border-t pt-10"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <h2
                      className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      Frequently asked questions
                    </h2>
                    <dl className="mt-6 divide-y" style={{ borderColor: 'var(--border)' }}>
                      {post.faqs.map((faq, idx) => (
                        <div key={faq.q} className={`space-y-2 ${idx === 0 ? 'pb-6' : 'py-6'}`}>
                          <dt className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                            {faq.q}
                          </dt>
                          <dd
                            className="text-[15px] leading-[1.75]"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {faq.a}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                )}

                <div className="border-t pt-8" style={{ borderColor: 'var(--border)' }}>
                  <SharePageButtons
                    title={post.title}
                    path={articlePath}
                    summary={post.description}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Related guides — open editorial row */}
          {relatedPosts.length > 0 && (
            <section
              aria-label="More articles"
              className="mt-20 border-t pt-12 sm:mt-24 sm:pt-14"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="flex items-baseline justify-between gap-4">
                <h2
                  className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl"
                  style={{ color: 'var(--text-primary)' }}
                >
                  More guides
                </h2>
                <Link
                  to="/blog"
                  className="text-sm no-underline transition-colors hover:text-[var(--text-primary)]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  View all
                </Link>
              </div>
              <div className="mt-8 grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
                {relatedPosts.map((rel) => (
                  <BlogArticleCard key={rel.slug} post={rel} />
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    </PublicLayout>
  );
}
