import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { EMOTION_OPTIONS } from '../domain/validation';
import type { Strategy, Tag } from '../types/journal';

interface TradeFormReviewSectionProps {
  open: boolean;
  onToggleOpen: () => void;
  strategies: Strategy[];
  tags: Tag[];
  strategyId: string;
  onStrategyChange: (v: string) => void;
  sessionLabel: string;
  onSessionChange: (v: string) => void;
  preEmotion: string;
  onPreEmotionChange: (v: string) => void;
  postEmotion: string;
  onPostEmotionChange: (v: string) => void;
  discipline: string;
  onDisciplineChange: (v: string) => void;
  selectedTags: string[];
  onToggleTag: (id: string) => void;
  notes: string;
  onNotesChange: (v: string) => void;
}

export function TradeFormReviewSection({
  open,
  onToggleOpen,
  strategies,
  tags,
  strategyId,
  onStrategyChange,
  sessionLabel,
  onSessionChange,
  preEmotion,
  onPreEmotionChange,
  postEmotion,
  onPostEmotionChange,
  discipline,
  onDisciplineChange,
  selectedTags,
  onToggleTag,
  notes,
  onNotesChange,
}: TradeFormReviewSectionProps) {
  const inputStyle = {
    backgroundColor: 'var(--bg-input)',
    borderColor: 'var(--border)',
    color: 'var(--text-primary)',
  };

  return (
    <section
      className="rounded-xl border p-5"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
    >
      <button
        type="button"
        onClick={onToggleOpen}
        className="flex w-full items-center justify-between text-left text-base font-semibold"
      >
        <span>Review, Strategy, Tags & Psychology</span>
        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
      </button>

      {open && (
        <div className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="t-strategy" className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Strategy
                </label>
                {strategies.length === 0 && (
                  <Link to="/app/strategies" className="text-[11px] hover:underline" style={{ color: 'var(--accent)' }}>
                    + Create strategy
                  </Link>
                )}
              </div>
              <select
                id="t-strategy"
                value={strategyId}
                onChange={(e) => onStrategyChange(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={inputStyle}
              >
                <option value="">No strategy</option>
                {strategies.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="t-session" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Session Label
              </label>
              <input
                id="t-session"
                type="text"
                placeholder="London, New York, Asian"
                value={sessionLabel}
                onChange={(e) => onSessionChange(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={inputStyle}
              />
            </div>
            <div>
              <label htmlFor="t-pre-emo" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Pre-trade Emotion
              </label>
              <select
                id="t-pre-emo"
                value={preEmotion}
                onChange={(e) => onPreEmotionChange(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={inputStyle}
              >
                <option value="">Not recorded</option>
                {EMOTION_OPTIONS.map((em) => (
                  <option key={em} value={em}>{em}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="t-post-emo" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Post-trade Emotion
              </label>
              <select
                id="t-post-emo"
                value={postEmotion}
                onChange={(e) => onPostEmotionChange(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={inputStyle}
              >
                <option value="">Not recorded</option>
                {EMOTION_OPTIONS.map((em) => (
                  <option key={em} value={em}>{em}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="t-disc" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Discipline Score (1-5)
              </label>
              <select
                id="t-disc"
                value={discipline}
                onChange={(e) => onDisciplineChange(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={inputStyle}
              >
                <option value="">Not scored</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>{n} / 5</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Tags
              </span>
              {tags.length === 0 && (
                <Link to="/app/strategies" className="text-[11px] hover:underline" style={{ color: 'var(--accent)' }}>
                  + Create tags
                </Link>
              )}
            </div>
            {tags.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => {
                  const active = selectedTags.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => onToggleTag(tag.id)}
                      className="rounded-lg border px-2.5 py-1 text-xs font-medium"
                      style={{
                        borderColor: active ? 'var(--accent)' : 'var(--border)',
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-input)',
                        color: active ? 'var(--accent)' : 'var(--text-secondary)',
                      }}
                    >
                      {tag.name}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                No tags created yet. Add setup, mistake, or emotion tags in Strategies.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="t-notes" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Trade Notes
            </label>
            <textarea
              id="t-notes"
              rows={3}
              value={notes}
              onChange={(e) => onNotesChange(e.target.value)}
              placeholder="Setup rationale, execution notes, what to repeat or avoid..."
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={inputStyle}
            />
          </div>
        </div>
      )}
    </section>
  );
}
