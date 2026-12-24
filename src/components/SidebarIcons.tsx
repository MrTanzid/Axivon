import type { SVGProps } from 'react';

export type SidebarIconProps = SVGProps<SVGSVGElement> & {
  active?: boolean;
};

function iconBaseProps(props: SidebarIconProps): SVGProps<SVGSVGElement> {
  const { active: _active, className = '', ...rest } = props;
  return {
    width: 20,
    height: 20,
    viewBox: '0 0 20 20',
    fill: 'none',
    xmlns: 'http://www.w3.org/2000/svg',
    'aria-hidden': true,
    className: `sb-icon shrink-0 ${className}`.trim(),
    ...rest,
  };
}

/** Command bento grid with accentuated primary analytics tile */
export function DashboardIcon(props: SidebarIconProps) {
  return (
    <svg {...iconBaseProps(props)}>
      <rect
        x="2.5"
        y="2.5"
        width="6.5"
        height="8.5"
        rx="2"
        className="sb-icon-fill"
        fill="currentColor"
      />
      <rect
        x="2.5"
        y="2.5"
        width="6.5"
        height="8.5"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.45"
      />
      <rect
        x="11"
        y="2.5"
        width="6.5"
        height="4.5"
        rx="1.75"
        stroke="currentColor"
        strokeWidth="1.45"
      />
      <rect
        x="11"
        y="9"
        width="6.5"
        height="8.5"
        rx="2"
        className="sb-icon-fill"
        fill="currentColor"
      />
      <rect
        x="11"
        y="9"
        width="6.5"
        height="8.5"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.45"
      />
      <rect
        x="2.5"
        y="13"
        width="6.5"
        height="4.5"
        rx="1.75"
        stroke="currentColor"
        strokeWidth="1.45"
      />
    </svg>
  );
}

/** Layered institutional wallet / funded account vault */
export function AccountsIcon(props: SidebarIconProps) {
  return (
    <svg {...iconBaseProps(props)}>
      <path
        d="M3 7.25C3 5.87 4.12 4.75 5.5 4.75H14.5C15.88 4.75 17 5.87 17 7.25V14.25C17 15.63 15.88 16.75 14.5 16.75H5.5C4.12 16.75 3 15.63 3 14.25V7.25Z"
        className="sb-icon-fill"
        fill="currentColor"
      />
      <path
        d="M4.5 4.75V4.25C4.5 3.42 5.17 2.75 6 2.75H13.5C14.33 2.75 15 3.42 15 4.25V4.75"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
      <rect
        x="2.75"
        y="5"
        width="14.5"
        height="11.5"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="1.45"
      />
      <rect
        x="11.5"
        y="9.75"
        width="5.75"
        height="3.25"
        rx="1.25"
        fill="var(--bg-sidebar)"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <circle cx="13.45" cy="11.38" r="0.65" fill="currentColor" />
      <path d="M5.75 8.5H9.25" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** Precision execution ledger / trade history rows with candle motif */
export function TradesIcon(props: SidebarIconProps) {
  return (
    <svg {...iconBaseProps(props)}>
      <rect
        x="2.5"
        y="3"
        width="15"
        height="14"
        rx="2.5"
        className="sb-icon-fill"
        fill="currentColor"
      />
      <rect
        x="2.5"
        y="3"
        width="15"
        height="14"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="1.45"
      />
      <path d="M2.5 7.25H17.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M6.5 10.5H10.5" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
      <path d="M6.5 13.75H12.5" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
      <circle cx="14.2" cy="10.5" r="1.15" fill="currentColor" />
    </svg>
  );
}

/** MT5 terminal upload portal with upward kinetic vector */
export function ImportIcon(props: SidebarIconProps) {
  return (
    <svg {...iconBaseProps(props)}>
      <rect
        x="3"
        y="12.25"
        width="14"
        height="4.75"
        rx="1.75"
        className="sb-icon-fill"
        fill="currentColor"
      />
      <path
        d="M3 13V14.75C3 16 4 17 5.25 17H14.75C16 17 17 16 17 14.75V13"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <g className="sb-icon-arrow">
        <path
          d="M10 12.25V3.75"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M6.5 7L10 3.5L13.5 7"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

/** Precision crosshair / playbook strategy target */
export function StrategiesIcon(props: SidebarIconProps) {
  return (
    <svg {...iconBaseProps(props)}>
      <circle
        cx="10"
        cy="10"
        r="7"
        className="sb-icon-fill"
        fill="currentColor"
      />
      <circle cx="10" cy="10" r="6.75" stroke="currentColor" strokeWidth="1.45" />
      <circle cx="10" cy="10" r="3.4" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="10" cy="10" r="1.15" fill="currentColor" />
      <path d="M10 2V4.2M10 15.8V18M2 10H4.2M15.8 10H18" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** Editorial open trading journal with ruled notes */
export function JournalIcon(props: SidebarIconProps) {
  return (
    <svg {...iconBaseProps(props)}>
      <path
        d="M3 5.25C3 4.28 3.78 3.5 4.75 3.5H7.6C8.92 3.5 10 4.58 10 5.9V16.25C10 15.28 9.22 14.5 8.25 14.5H4.75C3.78 14.5 3 13.72 3 12.75V5.25Z"
        className="sb-icon-fill"
        fill="currentColor"
      />
      <path
        d="M10 5.9C10 4.58 11.08 3.5 12.4 3.5H15.25C16.22 3.5 17 4.28 17 5.25V12.75C17 13.72 16.22 14.5 15.25 14.5H11.75C10.78 14.5 10 15.28 10 16.25"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinejoin="round"
      />
      <path
        d="M10 5.9C10 4.58 8.92 3.5 7.6 3.5H4.75C3.78 3.5 3 4.28 3 5.25V12.75C3 13.72 3.78 14.5 4.75 14.5H8.25C9.22 14.5 10 15.28 10 16.25V5.9Z"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinejoin="round"
      />
      <path d="M5.5 7.25H7.75M5.5 10H7.75" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
      <path d="M12.25 7.25H14.5M12.25 10H14.5" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
    </svg>
  );
}

/** Structured performance report with rising bar metrics */
export function ReportsIcon(props: SidebarIconProps) {
  return (
    <svg {...iconBaseProps(props)}>
      <path
        d="M4.25 4.25C4.25 3.15 5.15 2.25 6.25 2.25H11.25L15.75 6.75V15.75C15.75 16.85 14.85 17.75 13.75 17.75H6.25C5.15 17.75 4.25 16.85 4.25 15.75V4.25Z"
        className="sb-icon-fill"
        fill="currentColor"
      />
      <path
        d="M4.25 4.25C4.25 3.15 5.15 2.25 6.25 2.25H11.25L15.75 6.75V15.75C15.75 16.85 14.85 17.75 13.75 17.75H6.25C5.15 17.75 4.25 16.85 4.25 15.75V4.25Z"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinejoin="round"
      />
      <path d="M11 2.5V6.75H15.25" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M7.25 14.5V12.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M10 14.5V10.75" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M12.75 14.5V9.25" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/** Economic calendar with macro-event indicator dot */
export function CalendarIcon(props: SidebarIconProps) {
  return (
    <svg {...iconBaseProps(props)}>
      <path
        d="M2.75 7.5H17.25V14.75C17.25 16.13 16.13 17.25 14.75 17.25H5.25C3.87 17.25 2.75 16.13 2.75 14.75V7.5Z"
        className="sb-icon-fill"
        fill="currentColor"
      />
      <rect
        x="2.75"
        y="4.25"
        width="14.5"
        height="13"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="1.45"
      />
      <path d="M2.75 7.75H17.25" stroke="currentColor" strokeWidth="1.4" />
      <path d="M6.5 2.5V5.25M13.5 2.5V5.25" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
      <circle cx="7" cy="11.2" r="1" fill="currentColor" />
      <circle cx="10" cy="11.2" r="1" fill="currentColor" opacity="0.55" />
      <circle cx="13" cy="11.2" r="1" fill="currentColor" opacity="0.35" />
      <path d="M6.25 14.1H10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** Faceted admin security shield with verified core */
export function AdminIcon(props: SidebarIconProps) {
  return (
    <svg {...iconBaseProps(props)}>
      <path
        d="M10 2.25L16.25 4.75V9.6C16.25 13.45 13.65 16.55 10 17.75C6.35 16.55 3.75 13.45 3.75 9.6V4.75L10 2.25Z"
        className="sb-icon-fill"
        fill="currentColor"
      />
      <path
        d="M10 2.25L16.25 4.75V9.6C16.25 13.45 13.65 16.55 10 17.75C6.35 16.55 3.75 13.45 3.75 9.6V4.75L10 2.25Z"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinejoin="round"
      />
      <path
        d="M7.5 10.1L9.2 11.8L12.75 8.15"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Premium terminal charting frame with balanced candlesticks */
export function ChartsIcon(props: SidebarIconProps) {
  return (
    <svg {...iconBaseProps(props)}>
      <rect
        x="2.5"
        y="3"
        width="15"
        height="14"
        rx="2.5"
        className="sb-icon-fill"
        fill="currentColor"
      />
      <rect
        x="2.5"
        y="3"
        width="15"
        height="14"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="1.45"
      />
      {/* Left bullish candle */}
      <path d="M6.5 6.1V13.9" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
      <rect x="5.2" y="8.2" width="2.6" height="3.8" rx="0.7" fill="currentColor" />
      {/* Center candle (hollow for contrast) */}
      <path d="M10 5.6V7.5M10 12.1V14.4" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
      <rect
        x="8.7"
        y="7.5"
        width="2.6"
        height="4.6"
        rx="0.7"
        fill="var(--bg-sidebar)"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      {/* Right breakout candle */}
      <path d="M13.5 5.4V12.2" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
      <rect x="12.2" y="6.6" width="2.6" height="3.6" rx="0.7" fill="currentColor" />
    </svg>
  );
}

/** Precision collapse/expand rail icon */
export function SidebarRailIcon({
  collapsed,
  className = '',
}: {
  collapsed: boolean;
  className?: string;
}) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 18 18"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`.trim()}
    >
      <rect x="2.25" y="2.75" width="13.5" height="12.5" rx="2.75" stroke="currentColor" strokeWidth="1.4" />
      <path d="M6.75 2.75V15.25" stroke="currentColor" strokeWidth="1.4" />
      <path
        d={collapsed ? 'M10.25 6.75L12.5 9L10.25 11.25' : 'M12.25 6.75L10 9L12.25 11.25'}
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
