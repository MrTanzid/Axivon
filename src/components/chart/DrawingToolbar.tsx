import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Magnet,
  Minus,
  MousePointer2,
  Palette,
  Pencil,
  Ratio,
  Redo2,
  Ruler,
  SeparatorVertical,
  Square,
  Target,
  Trash2,
  TrendingUp,
  Type,
  Undo2,
} from 'lucide-react';
import { DRAWING_COLORS } from '../../chart/drawings';
import type { ChartPalette } from '../../chart/palette';
import type { DrawingTool } from '../../chart/types';

interface DrawingToolbarProps {
  activeTool: DrawingTool;
  onToolChange: (tool: DrawingTool) => void;
  color: string;
  onColorChange: (color: string) => void;
  magnet: boolean;
  onMagnetToggle: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  hasSelection: boolean;
  onDeleteSelected: () => void;
  onClearAll: () => void;
  palette: ChartPalette;
}

const TOOLS: ReadonlyArray<{
  id: DrawingTool;
  label: string;
  shortcut?: string;
  Icon: typeof MousePointer2;
}> = [
  { id: 'cursor', label: 'Cursor / select (Esc)', shortcut: 'Esc', Icon: MousePointer2 },
  { id: 'trendline', label: 'Trend line', Icon: TrendingUp },
  { id: 'ray', label: 'Ray', Icon: ArrowUpRight },
  { id: 'hline', label: 'Horizontal line', Icon: Minus },
  { id: 'vline', label: 'Vertical line', Icon: SeparatorVertical },
  { id: 'fib', label: 'Fibonacci retracement', Icon: Ratio },
  { id: 'rect', label: 'Rectangle', Icon: Square },
  { id: 'text', label: 'Text label', Icon: Type },
  { id: 'brush', label: 'Brush', Icon: Pencil },
  { id: 'measure', label: 'Measure distance', Icon: Ruler },
  { id: 'position', label: 'Long / short position', Icon: Target },
];

export function DrawingToolbar({
  activeTool,
  onToolChange,
  color,
  onColorChange,
  magnet,
  onMagnetToggle,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  hasSelection,
  onDeleteSelected,
  onClearAll,
  palette,
}: DrawingToolbarProps) {
  const [colorOpen, setColorOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!colorOpen) return;
    const onDown = (event: PointerEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setColorOpen(false);
      }
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [colorOpen]);

  const buttonClass =
    'btn-press relative flex h-8 w-8 items-center justify-center rounded-lg transition-colors';

  return (
    <div
      ref={popoverRef}
      className="absolute top-1/2 left-2 z-30 flex -translate-y-1/2 flex-col gap-0.5 rounded-xl border p-1"
      style={{
        backgroundColor: palette.drawingLabelBg,
        borderColor: palette.border,
        color: palette.text,
        backdropFilter: 'blur(6px)',
      }}
      role="toolbar"
      aria-label="Drawing tools"
    >
      {TOOLS.map(({ id, label, shortcut, Icon }) => {
        const active = activeTool === id;
        return (
          <button
            key={id}
            type="button"
            className={buttonClass}
            aria-label={label}
            aria-pressed={active}
            title={shortcut ? `${label} · ${shortcut}` : label}
            onClick={() => onToolChange(id)}
            style={{
              backgroundColor: active
                ? id === 'cursor'
                  ? 'rgba(56, 189, 248, 0.16)'
                  : 'rgba(16, 185, 129, 0.16)'
                : 'transparent',
              color: active ? (id === 'cursor' ? palette.line : palette.up) : palette.text,
              boxShadow: active ? `inset 0 0 0 1px ${id === 'cursor' ? palette.line : palette.up}55` : 'none',
            }}
          >
            <Icon className="h-4 w-4" />
          </button>
        );
      })}

      <div className="mx-auto my-0.5 h-px w-5" style={{ backgroundColor: palette.border }} />

      <button
        type="button"
        className={buttonClass}
        aria-label="Drawing color"
        title="Drawing color"
        onClick={() => setColorOpen((open) => !open)}
        style={{ color }}
      >
        <span
          className="absolute bottom-1 h-1.5 w-4 rounded-full"
          style={{ backgroundColor: color }}
          aria-hidden="true"
        />
        <Palette className="h-4 w-4" />
      </button>

      {colorOpen && (
        <div
          className="absolute top-0 left-10 z-40 w-32 rounded-xl border p-2 shadow-xl"
          style={{
            backgroundColor: palette.background,
            borderColor: palette.border,
          }}
        >
          <div className="mb-1.5 text-[10px] font-semibold tracking-wide uppercase" style={{ color: palette.textMuted }}>
            Color
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {DRAWING_COLORS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                title={item.label}
                onClick={() => {
                  onColorChange(item.value);
                  setColorOpen(false);
                }}
                className="btn-press h-6 w-full rounded-md"
                style={{
                  backgroundColor: item.value,
                  boxShadow:
                    color.toLowerCase() === item.value.toLowerCase()
                      ? `0 0 0 2px ${palette.background}, 0 0 0 3.5px ${item.value}`
                      : 'none',
                }}
              />
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        className={buttonClass}
        aria-label="Magnet mode"
        aria-pressed={magnet}
        title={`Magnet (snap to OHLC) ${magnet ? 'on' : 'off'}`}
        onClick={onMagnetToggle}
        style={{
          backgroundColor: magnet ? 'rgba(16, 185, 129, 0.16)' : 'transparent',
          color: magnet ? palette.up : palette.text,
        }}
      >
        <Magnet className="h-4 w-4" />
      </button>

      <div className="mx-auto my-0.5 h-px w-5" style={{ backgroundColor: palette.border }} />

      <button
        type="button"
        className={buttonClass}
        aria-label="Undo drawing change"
        title="Undo drawing change"
        disabled={!canUndo}
        onClick={onUndo}
        style={{ color: palette.text, opacity: canUndo ? 1 : 0.35 }}
      >
        <Undo2 className="h-4 w-4" />
      </button>
      <button
        type="button"
        className={buttonClass}
        aria-label="Redo drawing change"
        title="Redo drawing change"
        disabled={!canRedo}
        onClick={onRedo}
        style={{ color: palette.text, opacity: canRedo ? 1 : 0.35 }}
      >
        <Redo2 className="h-4 w-4" />
      </button>
      <button
        type="button"
        className={buttonClass}
        aria-label="Delete selected drawing"
        title="Delete selected drawing (Del)"
        disabled={!hasSelection}
        onClick={onDeleteSelected}
        style={{ color: hasSelection ? palette.down : palette.textMuted, opacity: hasSelection ? 1 : 0.35 }}
      >
        <Trash2 className="h-4 w-4" />
      </button>
      <button
        type="button"
        className={buttonClass}
        aria-label="Clear all drawings on this chart"
        title="Clear all drawings on this chart"
        onClick={() => {
          if (window.confirm('Remove every drawing from this symbol and timeframe?')) onClearAll();
        }}
        style={{ color: palette.textMuted }}
      >
        <span className="text-[9px] leading-none font-bold">ALL</span>
      </button>
    </div>
  );
}
