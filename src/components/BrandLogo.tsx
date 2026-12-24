export function BrandLogo({
  showWordmark = true,
  size = 28,
  wordmarkClassName,
}: {
  showWordmark?: boolean;
  size?: number;
  wordmarkClassName?: string;
}) {
  const gap = Math.max(6, Math.round(size * 0.22));

  return (
    <span className="inline-flex items-center select-none" style={{ gap }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* 270-degree geometric arc (top-right counter-clockwise to bottom-center) */}
        <path
          d="M15.4 29C7.9 28.7 2 22.5 2 15C2 7.27 8.27 1 16 1C23.5 1 29.7 6.9 30 14.4H22.2C21.9 11.2 19.2 8.8 16 8.8C12.58 8.8 9.8 11.58 9.8 15C9.8 18.2 12.2 20.9 15.4 21.2V29Z"
          fill="var(--text-primary)"
        />
        {/* Bottom-right precision emerald block */}
        <rect x="17.6" y="16.6" width="12.4" height="12.4" fill="var(--accent)" />
      </svg>
      {showWordmark && (
        <span
          className={`font-semibold tracking-tight ${wordmarkClassName ?? ''}`}
          style={{
            color: 'var(--text-primary)',
            fontSize: size * 0.68,
            lineHeight: 1,
          }}
        >
          Axivon
        </span>
      )}
    </span>
  );
}
