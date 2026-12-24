import { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Coins,
  Layers,
  ShieldCheck,
  Upload,
} from 'lucide-react';

interface PipelineLayer {
  id: string;
  label: string;
  role: string;
  icon: typeof Layers;
  isBrandPlate?: boolean;
}

const LAYERS: PipelineLayer[] = [
  { id: 'profiles', label: 'Profiles', role: 'Isolated Ledgers', icon: Layers },
  { id: 'import', label: 'axivon', role: 'Verified Data', icon: Upload, isBrandPlate: true },
  { id: 'dedupe', label: 'Guard', role: 'Duplicate Check', icon: ShieldCheck },
  { id: 'currency', label: 'Currency', role: 'Strict Grouping', icon: Coins },
  { id: 'analytics', label: 'Analytics', role: 'Edge Metrics', icon: BarChart3 },
  { id: 'journal', label: 'Journal', role: 'Session Review', icon: BookOpen },
];

function BrandLogoMark({
  active,
  sizeClass = 'h-4 w-4',
}: {
  active: boolean;
  sizeClass?: string;
}) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={`shrink-0 ${sizeClass}`}>
      <path
        d="M15.4 29C7.9 28.7 2 22.5 2 15C2 7.27 8.27 1 16 1C23.5 1 29.7 6.9 30 14.4H22.2C21.9 11.2 19.2 8.8 16 8.8C12.58 8.8 9.8 11.58 9.8 15C9.8 18.2 12.2 20.9 15.4 21.2V29Z"
        fill="#ffffff"
        fillOpacity={active ? 1 : 0.65}
      />
      <rect
        x="17.6"
        y="16.6"
        width="12.4"
        height="12.4"
        fill={active ? '#10b981' : '#ffffff'}
        fillOpacity={active ? 1 : 0.55}
      />
    </svg>
  );
}

function BrandPlateGlyph({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="h-[58%] w-[58%] transition-opacity duration-300"
      style={{ opacity: active ? 1 : 0.2 }}
    >
      <path
        d="M15.4 29C7.9 28.7 2 22.5 2 15C2 7.27 8.27 1 16 1C23.5 1 29.7 6.9 30 14.4H22.2C21.9 11.2 19.2 8.8 16 8.8C12.58 8.8 9.8 11.58 9.8 15C9.8 18.2 12.2 20.9 15.4 21.2V29Z"
        fill={active ? '#07090b' : '#ffffff'}
      />
      <rect
        x="17.6"
        y="16.6"
        width="12.4"
        height="12.4"
        fill={active ? '#059669' : '#d4d4d8'}
      />
    </svg>
  );
}

function IsometricPlate({
  layer,
  index,
  activeIndex,
  onSelect,
  plateSizeClass,
}: {
  layer: PipelineLayer;
  index: number;
  activeIndex: number;
  onSelect: (index: number) => void;
  plateSizeClass: string;
}) {
  const isActive = index === activeIndex;
  const isDirectlyAbove = index === activeIndex - 1;
  const distance = Math.abs(index - activeIndex);
  const Icon = layer.icon;

  const plateBg = isActive
    ? 'linear-gradient(135deg, #f4f7f6 0%, #dcebe5 48%, #a9c7bc 100%)'
    : distance === 1
      ? 'linear-gradient(135deg, rgba(64, 72, 82, 0.72) 0%, rgba(30, 34, 41, 0.86) 55%, rgba(16, 18, 22, 0.94) 100%)'
      : 'linear-gradient(135deg, rgba(42, 47, 56, 0.56) 0%, rgba(19, 22, 27, 0.8) 60%, rgba(10, 12, 15, 0.92) 100%)';

  const plateBorder = isActive
    ? 'rgba(240, 252, 247, 0.95)'
    : isDirectlyAbove
      ? 'rgba(214, 240, 230, 0.30)'
      : 'rgba(255, 255, 255, 0.11)';

  // True vertical slab thickness (after rotateZ(-45deg), -X/+Y projects straight down on screen)
  const plateThickness = isActive
    ? 'inset 0 1px 0 rgba(255,255,255,0.9), -1px 1px 0 #95b5a8, -2px 2px 0 #6f8f82, -3px 3px 0 #4d665c, -4px 4px 0 #2d3e37'
    : 'inset 0 1px 0 rgba(255,255,255,0.12), -1px 1px 0 rgba(36, 41, 49, 0.95), -2px 2px 0 rgba(18, 21, 26, 0.95), -3px 3px 0 rgba(9, 11, 14, 0.95)';

  const liftPx = isActive ? -6 : index < activeIndex ? -4 : index > activeIndex ? 4 : 0;

  return (
    <button
      type="button"
      onClick={() => onSelect(index)}
      onMouseEnter={() => onSelect(index)}
      onFocus={() => onSelect(index)}
      aria-label={`${layer.label}: ${layer.role}`}
      aria-pressed={isActive}
      className="pointer-events-auto relative block cursor-pointer appearance-none border-0 bg-transparent p-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--highlight)] focus-visible:ring-offset-4 focus-visible:ring-offset-[#060608]"
      style={{
        transform: `translate3d(0, ${liftPx}px, 0)`,
        transition: 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <span
        className={`relative flex items-center justify-center rounded-[10px] border transition-[background,border-color,opacity,box-shadow] duration-300 ${plateSizeClass}`}
        style={{
          transform: 'perspective(1100px) rotateX(60deg) rotateZ(-45deg)',
          transformStyle: 'preserve-3d',
          background: plateBg,
          borderColor: plateBorder,
          opacity: isActive ? 1 : Math.max(0.64, 0.94 - distance * 0.08),
          boxShadow: plateThickness,
        }}
      >
        {isDirectlyAbove && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[9px]"
            style={{
              background:
                'radial-gradient(ellipse 68% 62% at 24% 78%, rgba(235, 250, 243, 0.50) 0%, rgba(16, 185, 129, 0.14) 46%, transparent 74%)',
            }}
          />
        )}

        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-[6%] left-0 w-[1.5px] rounded-full"
          style={{
            background: isActive
              ? 'linear-gradient(180deg, transparent, rgba(255, 255, 255, 0.9), transparent)'
              : 'linear-gradient(180deg, transparent, rgba(255, 255, 255, 0.18), transparent)',
          }}
        />

        <span className="relative z-[1] flex h-full w-full items-center justify-center">
          {layer.isBrandPlate ? (
            <BrandPlateGlyph active={isActive} />
          ) : (
            <Icon
              className="h-[34%] w-[34%] transition-colors duration-300"
              strokeWidth={isActive ? 2.1 : 1.5}
              style={{
                color: isActive ? '#07090b' : 'rgba(255, 255, 255, 0.24)',
              }}
              aria-hidden="true"
            />
          )}
        </span>
      </span>
    </button>
  );
}

export function LandingBentoAndSteps() {
  const [activeIndex, setActiveIndex] = useState<number>(1);

  return (
    <section
      id="how-it-works"
      className="landing-screen landing-section relative overflow-hidden"
      style={{ backgroundColor: 'var(--bg-app)' }}
    >
      {/* Subtle architectural core glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 52% 48% at 50% 60%, rgba(16, 185, 129, 0.08) 0%, transparent 72%)',
        }}
      />

      <div className="landing-container relative z-10">
        {/* Matched heading & concise straight-to-the-point subtitle */}
        <div className="mx-auto max-w-4xl text-center">
          <h2
            className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-6xl"
            style={{ color: 'var(--text-primary)', textWrap: 'balance' }}
          >
            Built as a Verified Stack
          </h2>
          <p
            className="mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed sm:mt-5 sm:text-lg"
            style={{ color: 'var(--text-secondary)' }}
          >
            Six layers from MT5 import to daily review, isolated and currency-safe.
          </p>
        </div>

        {/* Mobile & Desktop: Unified 3-column symmetric glass-wafer stack */}
        <div className="mt-6 sm:mt-8 lg:mt-10">
          <div className="relative mx-auto max-w-[960px] pt-7 pb-6 sm:pt-8 sm:pb-7 md:pt-9 md:pb-8 lg:pt-11 lg:pb-10">
            {LAYERS.map((layer, index) => {
              const isActive = index === activeIndex;
              const distance = Math.abs(index - activeIndex);
              const Icon = layer.icon;
              const textOpacity = isActive ? 1 : Math.max(0.32, 0.72 - distance * 0.14);
              const lineOpacity = isActive ? 0.52 : Math.max(0.14, 0.34 - distance * 0.06);

              return (
                <div
                  key={layer.id}
                  className="relative grid h-[44px] grid-cols-[1fr_114px_1fr] items-center min-[390px]:h-[48px] min-[390px]:grid-cols-[1fr_126px_1fr] min-[430px]:grid-cols-[1fr_140px_1fr] sm:h-[56px] sm:grid-cols-[1fr_186px_1fr] md:h-[62px] md:grid-cols-[1fr_224px_1fr] lg:h-[70px] lg:grid-cols-[1fr_276px_1fr]"
                  style={{ zIndex: LAYERS.length - index }}
                >
                  <button
                    type="button"
                    onClick={() => setActiveIndex(index)}
                    onMouseEnter={() => setActiveIndex(index)}
                    onFocus={() => setActiveIndex(index)}
                    className="group flex min-h-[44px] min-w-0 cursor-pointer items-center justify-end gap-1.5 border-0 bg-transparent p-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--highlight)] focus-visible:ring-offset-4 focus-visible:ring-offset-[#060608] sm:gap-2.5 md:gap-3"
                  >
                    <span
                      className="flex shrink-0 items-center gap-1.5 transition-opacity duration-300 sm:gap-2 md:gap-2.5"
                      style={{ opacity: textOpacity }}
                    >
                      {layer.isBrandPlate ? (
                        <BrandLogoMark
                          active={isActive}
                          sizeClass="h-[13px] w-[13px] min-[390px]:h-[14px] min-[390px]:w-[14px] sm:h-[16px] sm:w-[16px] md:h-[18px] md:w-[18px]"
                        />
                      ) : (
                        <Icon
                          className="h-[13px] w-[13px] shrink-0 text-white min-[390px]:h-[14px] min-[390px]:w-[14px] sm:h-[16px] sm:w-[16px] md:h-[18px] md:w-[18px]"
                          strokeWidth={isActive ? 2 : 1.6}
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={`tracking-tight text-white ${
                          layer.isBrandPlate
                            ? 'text-[12px] font-bold lowercase min-[390px]:text-[13px] sm:text-[16px] md:text-[18px] lg:text-[21px]'
                            : 'text-[11px] font-medium min-[390px]:text-[12px] sm:text-[14px] md:text-[16px] lg:text-[18px]'
                        }`}
                      >
                        {layer.label}
                      </span>
                    </span>

                    <span
                      aria-hidden="true"
                      className="h-px min-w-[6px] max-w-[36px] flex-1 transition-opacity duration-300 min-[390px]:max-w-[42px] min-[430px]:max-w-[54px] sm:max-w-[92px] md:max-w-[116px] lg:max-w-[144px]"
                      style={{
                        opacity: lineOpacity,
                        backgroundImage:
                          'radial-gradient(circle, rgba(255, 255, 255, 0.9) 0.75px, transparent 0.75px)',
                        backgroundSize: '5px 1px',
                        backgroundRepeat: 'repeat-x',
                        backgroundPosition: 'center',
                      }}
                    />
                  </button>

                  <div className="pointer-events-none flex items-center justify-center">
                    <IsometricPlate
                      layer={layer}
                      index={index}
                      activeIndex={activeIndex}
                      onSelect={setActiveIndex}
                      plateSizeClass="h-[78px] w-[78px] min-[390px]:h-[86px] min-[390px]:w-[86px] min-[430px]:h-[96px] min-[430px]:w-[96px] sm:h-[126px] sm:w-[126px] md:h-[150px] md:w-[150px] lg:h-[184px] lg:w-[184px]"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveIndex(index)}
                    onMouseEnter={() => setActiveIndex(index)}
                    onFocus={() => setActiveIndex(index)}
                    className="flex min-h-[44px] min-w-0 cursor-pointer items-center justify-start gap-1.5 border-0 bg-transparent p-0 text-right focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--highlight)] focus-visible:ring-offset-4 focus-visible:ring-offset-[#060608] sm:gap-2.5 md:gap-3"
                  >
                    <span
                      aria-hidden="true"
                      className="h-px min-w-[6px] max-w-[36px] flex-1 transition-opacity duration-300 min-[390px]:max-w-[42px] min-[430px]:max-w-[54px] sm:max-w-[92px] md:max-w-[116px] lg:max-w-[144px]"
                      style={{
                        opacity: lineOpacity,
                        backgroundImage:
                          'radial-gradient(circle, rgba(255, 255, 255, 0.9) 0.75px, transparent 0.75px)',
                        backgroundSize: '5px 1px',
                        backgroundRepeat: 'repeat-x',
                        backgroundPosition: 'center',
                      }}
                    />

                    <span
                      className="shrink-0 whitespace-nowrap text-[9.5px] font-normal tracking-tight text-white transition-opacity duration-300 min-[390px]:text-[10.5px] sm:text-[12px] md:text-[13px] lg:text-[14px]"
                      style={{ opacity: textOpacity }}
                    >
                      {layer.role}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
