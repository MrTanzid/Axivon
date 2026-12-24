import React from 'react';

interface MotionIconSwapProps {
  active: boolean;
  defaultIcon: React.ReactNode;
  activeIcon: React.ReactNode;
  className?: string;
}

export function MotionIconSwap({
  active,
  defaultIcon,
  activeIcon,
  className = 'h-4 w-4',
}: MotionIconSwapProps) {
  return (
    <span className={`fade-group relative inline-flex items-center justify-center ${className}`} aria-hidden="true">
      <span
        className="motion-icon-layer absolute inset-0 inline-flex items-center justify-center"
        style={{
          opacity: active ? 0 : 1,
          transform: active ? 'scale(0.5)' : 'scale(1)',
        }}
      >
        {defaultIcon}
      </span>
      <span
        className={`motion-icon-layer absolute inset-0 inline-flex items-center justify-center ${active ? 'motion-success-pulse' : ''}`}
        style={{
          opacity: active ? 1 : 0,
          transform: active ? 'scale(1)' : 'scale(0.5)',
        }}
      >
        {activeIcon}
      </span>
    </span>
  );
}
