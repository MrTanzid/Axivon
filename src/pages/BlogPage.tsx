import { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { BLOG_POSTS, BlogPost } from '../data/blogPosts';
import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';
import {
  BlogArticleCard,
  BlogFeaturedStory,
  sortBlogPostsLatestFirst,
} from '../components/BlogArticleCard';

type FilterCategory = 'All' | BlogPost['category'];
const CATEGORIES: FilterCategory[] = ['All', 'Listicle', 'MT5 Imports', 'Accounting'];
const POSTS_PER_PAGE = 9;

export function BlogPage() {
  const [category, setCategory] = useState<FilterCategory>('All');
  const [page, setPage] = useState(1);
  const gridTopRef = useRef<HTMLDivElement>(null);

  const sortedPosts = useMemo(() => sortBlogPostsLatestFirst(BLOG_POSTS), []);

  const filteredPosts = useMemo(() => {
    if (category === 'All') return sortedPosts;
    return sortedPosts.filter((p) => p.category === category);
  }, [category, sortedPosts]);

  const totalPages = Math.max(1, Math.ceil(filteredPosts.length / POSTS_PER_PAGE));
  const safePage = Math.min(page, totalPages);

  const paginatedPosts = useMemo(() => {
    const start = (safePage - 1) * POSTS_PER_PAGE;
    return filteredPosts.slice(start, start + POSTS_PER_PAGE);
  }, [filteredPosts, safePage]);

  const showFeatured = category === 'All' && safePage === 1 && paginatedPosts.length > 0;
  const featuredPost = showFeatured ? paginatedPosts[0] : null;
  const gridPosts = showFeatured ? paginatedPosts.slice(1) : paginatedPosts;

  function handleSelectCategory(next: FilterCategory) {
    setCategory(next);
    setPage(1);
  }

  function handlePageChange(nextPage: number) {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setPage(clamped);
    gridTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const startIndex = filteredPosts.length === 0 ? 0 : (safePage - 1) * POSTS_PER_PAGE + 1;
  const endIndex = Math.min(safePage * POSTS_PER_PAGE, filteredPosts.length);

  return (
    <PublicLayout showReadingProgress>
      <SeoHead
        title="AXIVON Blog | MT5 Statement Guides & Journaling Checklists"
        description="Practical MetaTrader 5 statement checklists, multi-currency accounting rules, and trade journal guides for personal, challenge, and funded traders."
        path="/blog"
        pageType="Blog"
      />

      <main className="pb-20 sm:pb-28">
        <div className="mx-auto w-full max-w-[1200px] px-5 sm:px-8">
          {/* Editorial masthead — left-aligned, sentence case, zero gimmicks */}
          <header className="pt-20 pb-0 sm:pt-24">
            <h1
              className="max-w-[18ch] text-3xl font-semibold leading-[1.08] tracking-[-0.03em] sm:text-5xl"
              style={{ color: 'var(--text-primary)', textWrap: 'balance' }}
            >
              Guides &amp; notes
            </h1>

            <p
              className="mt-4 max-w-[58ch] text-base leading-[1.65] sm:text-[17px]"
              style={{ color: 'var(--text-secondary)', textWrap: 'pretty' }}
            >
              MetaTrader 5 import workflows, multi-currency accounting notes, and trade review checklists for personal, challenge, and funded accounts.
            </p>

            {/* Underline category tabs on a single hairline rule */}
            <div
              className="no-scrollbar mt-10 flex items-center gap-6 overflow-x-auto border-b sm:gap-7"
              role="group"
              aria-label="Filter articles by category"
              style={{ borderColor: 'var(--border)' }}
            >
              {CATEGORIES.map((item) => {
                const active = category === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handleSelectCategory(item)}
                    aria-pressed={active}
                    className="relative shrink-0 pb-3.5 text-sm font-medium transition-colors"
                    style={{
                      color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                    }}
                  >
                    <span>{item}</span>
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 -bottom-px h-[2px]"
                        style={{ backgroundColor: 'var(--text-primary)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </header>

          <section aria-label="Blog articles" ref={gridTopRef} className="scroll-mt-24 pt-10 sm:pt-12">
            {featuredPost && (
              <div
                className="border-b pb-12 sm:pb-14"
                style={{ borderColor: 'var(--border)' }}
              >
                <BlogFeaturedStory post={featuredPost} />
              </div>
            )}

            {gridPosts.length > 0 && (
              <div
                className={`grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3 ${
                  featuredPost ? 'pt-12 sm:pt-14' : ''
                }`}
              >
                {gridPosts.map((post) => (
                  <BlogArticleCard key={post.slug} post={post} />
                ))}
              </div>
            )}

            {/* Minimal hairline pagination */}
            {filteredPosts.length > 0 && (
              <div
                className="mt-14 flex flex-col items-start justify-between gap-4 border-t pt-6 sm:mt-16 sm:flex-row sm:items-center"
                style={{ borderColor: 'var(--border)' }}
              >
                <p className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  Showing {startIndex}&ndash;{endIndex} of {filteredPosts.length} {filteredPosts.length === 1 ? 'guide' : 'guides'}
                </p>

                {totalPages > 1 && (
                  <nav aria-label="Blog pagination" className="flex items-center gap-4 text-sm">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => handlePageChange(safePage - 1)}
                      aria-label="Previous page"
                      className="inline-flex min-h-[36px] items-center gap-1 font-medium transition-opacity hover:opacity-75 disabled:cursor-not-allowed disabled:opacity-35"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      <span>Previous</span>
                    </button>

                    <div className="flex items-center gap-2">
                      {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => {
                        const active = pageNum === safePage;
                        return (
                          <button
                            key={pageNum}
                            type="button"
                            onClick={() => handlePageChange(pageNum)}
                            aria-current={active ? 'page' : undefined}
                            aria-label={`Page ${pageNum}`}
                            className={`inline-flex h-8 min-w-[28px] items-center justify-center px-1 tabular-nums transition-colors ${
                              active ? 'border-b-2 font-semibold' : 'font-normal hover:text-[var(--text-primary)]'
                            }`}
                            style={{
                              borderColor: active ? 'var(--text-primary)' : 'transparent',
                              color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                            }}
                          >
                            {pageNum}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => handlePageChange(safePage + 1)}
                      aria-label="Next page"
                      className="inline-flex min-h-[36px] items-center gap-1 font-medium transition-opacity hover:opacity-75 disabled:cursor-not-allowed disabled:opacity-35"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <span>Next</span>
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </nav>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    </PublicLayout>
  );
}
