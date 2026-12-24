import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { BlogPost } from '../data/blogPosts';

export function formatBlogDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function sortBlogPostsLatestFirst(posts: BlogPost[]): BlogPost[] {
  return [...posts].sort((a, b) => {
    return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
  });
}

export function BlogCoverVisual({
  post,
  aspectClass = 'aspect-[16/10]',
  titleClass = 'text-base sm:text-lg',
}: {
  post: BlogPost;
  aspectClass?: string;
  titleClass?: string;
}) {
  if (post.coverImage) {
    return (
      <div
        className={`relative w-full overflow-hidden rounded-lg ${aspectClass}`}
        style={{ backgroundColor: 'var(--bg-surface)' }}
      >
        <img
          src={post.coverImage}
          alt={post.coverAlt || post.title}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.025]"
        />
      </div>
    );
  }

  // Calm typographic editorial plate when no photograph is attached — zero fake grid/glow effects
  return (
    <div
      className={`relative flex w-full flex-col justify-between overflow-hidden rounded-lg border p-6 sm:p-7 ${aspectClass}`}
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
        <span>{post.category}</span>
        <span className="tabular-nums">{post.readTime}</span>
      </div>

      <div
        className={`max-w-[22ch] font-semibold leading-[1.22] tracking-[-0.02em] ${titleClass}`}
        style={{ color: 'var(--text-primary)', textWrap: 'balance' }}
      >
        {post.shortTitle}
      </div>

      <div
        className="h-px w-10 transition-[width] duration-300 group-hover:w-16"
        style={{ backgroundColor: 'var(--accent)' }}
        aria-hidden="true"
      />
    </div>
  );
}

/** Lead featured article row (unboxed asymmetric horizontal split) */
export function BlogFeaturedStory({ post }: { post: BlogPost }) {
  return (
    <article className="group grid grid-cols-1 items-center gap-7 lg:grid-cols-[1.2fr_1fr] lg:gap-12">
      <Link to={`/blog/${post.slug}`} aria-label={post.title} className="block no-underline">
        <BlogCoverVisual post={post} aspectClass="aspect-[16/10]" titleClass="text-2xl sm:text-3xl" />
      </Link>

      <div className="flex flex-col">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" style={{ color: 'var(--text-muted)' }}>
          <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
            {post.category}
          </span>
          <span aria-hidden="true">/</span>
          <time dateTime={post.publishedAt} className="tabular-nums">
            {formatBlogDate(post.publishedAt)}
          </time>
          <span aria-hidden="true">/</span>
          <span className="tabular-nums">{post.readTime}</span>
        </div>

        <h2 className="mt-4 text-2xl font-semibold leading-[1.18] tracking-[-0.025em] sm:text-3xl">
          <Link
            to={`/blog/${post.slug}`}
            className="no-underline transition-colors hover:text-[var(--accent)]"
            style={{ color: 'var(--text-primary)', textWrap: 'balance' }}
          >
            {post.title}
          </Link>
        </h2>

        <p
          className="mt-3.5 max-w-[54ch] text-[15px] leading-[1.68] sm:text-base"
          style={{ color: 'var(--text-secondary)', textWrap: 'pretty' }}
        >
          {post.description}
        </p>

        <div className="mt-6">
          <Link
            to={`/blog/${post.slug}`}
            className="inline-flex min-h-[36px] items-center gap-1.5 text-sm font-medium no-underline transition-colors hover:text-[var(--accent)]"
            style={{ color: 'var(--text-primary)' }}
          >
            <span className="border-b border-current pb-0.5">Read guide</span>
            <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

/** Standard unboxed editorial article entry */
export function BlogArticleCard({ post }: { post: BlogPost }) {
  return (
    <article className="group flex flex-col">
      <Link to={`/blog/${post.slug}`} aria-label={post.title} className="block no-underline">
        <BlogCoverVisual post={post} />
      </Link>

      <div className="mt-4 flex flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs" style={{ color: 'var(--text-muted)' }}>
          <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>
            {post.category}
          </span>
          <span aria-hidden="true">/</span>
          <time dateTime={post.publishedAt} className="tabular-nums">
            {formatBlogDate(post.publishedAt)}
          </time>
          <span aria-hidden="true">/</span>
          <span className="tabular-nums">{post.readTime}</span>
        </div>

        <h2 className="mt-2.5 text-lg font-semibold leading-[1.3] tracking-[-0.015em] sm:text-[19px]">
          <Link
            to={`/blog/${post.slug}`}
            className="line-clamp-2 no-underline transition-colors hover:text-[var(--accent)]"
            style={{ color: 'var(--text-primary)' }}
          >
            {post.title}
          </Link>
        </h2>

        <p
          className="mt-2 line-clamp-2 text-sm leading-[1.65]"
          style={{ color: 'var(--text-secondary)' }}
        >
          {post.description}
        </p>

        <div className="mt-auto pt-4">
          <Link
            to={`/blog/${post.slug}`}
            className="inline-flex min-h-[32px] items-center gap-1 text-xs font-medium no-underline transition-colors hover:text-[var(--accent)]"
            style={{ color: 'var(--text-primary)' }}
          >
            <span>Read guide</span>
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
