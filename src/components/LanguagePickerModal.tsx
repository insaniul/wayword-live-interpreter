import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import type { LanguageOption } from '../types/interpreter';
import { SUPPORTED_LANGUAGES } from '../data/languages';
import { filterLanguages } from '../utils/transcript';

interface LanguagePickerModalProps {
  open: boolean;
  title: string;
  selectedCode: string;
  otherCode: string;
  accent: 'a' | 'b';
  onSelect: (code: string) => void;
  onClose: () => void;
}

export function LanguagePickerModal({
  open,
  title,
  selectedCode,
  otherCode,
  accent,
  onSelect,
  onClose,
}: LanguagePickerModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const filtered = useMemo<LanguageOption[]>(
    () => filterLanguages(SUPPORTED_LANGUAGES, query),
    [query]
  );

  if (!open) return null;

  const accentText = accent === 'a' ? 'text-lane-a' : 'text-lane-b';
  const accentSoft = accent === 'a' ? 'bg-lane-a-soft' : 'bg-lane-b-soft';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex max-h-[82vh] w-full max-w-lg flex-col rounded-t-2xl border border-line bg-surface shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="font-display text-base font-semibold text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close language picker"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lane-a"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-line px-5 py-3">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-ink-muted" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search language, native script, or code"
              aria-label="Search languages"
              className="w-full rounded-lg border border-line bg-canvas py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:bg-surface focus:outline-none"
            />
          </div>
          <p className="mt-2 text-xs text-ink-muted">
            {filtered.length} {filtered.length === 1 ? 'language' : 'languages'} available
          </p>
        </div>

        <div className="caption-scroll flex-1 overflow-y-auto px-2 py-2">
          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-ink">No matching language found</p>
              <p className="mt-1 text-xs text-ink-muted">Try searching by English name or ISO code.</p>
            </div>
          ) : (
            <ul className="divide-y divide-line/60">
              {filtered.map((lang) => {
                const isSelected = lang.code === selectedCode;
                const isOther = lang.code === otherCode;
                return (
                  <li key={lang.code}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(lang.code);
                        onClose();
                      }}
                      className={`flex min-h-[52px] w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-lane-a ${
                        isSelected ? accentSoft : 'hover:bg-canvas'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2">
                          <span className="text-sm font-semibold text-ink">{lang.name}</span>
                          <span className="text-sm text-ink-secondary">{lang.nativeName}</span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-muted">
                          <span className="font-mono uppercase">{lang.code}</span>
                          {lang.region && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{lang.region}</span>
                            </>
                          )}
                          {isOther && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>Selected on other lane (will swap)</span>
                            </>
                          )}
                        </div>
                      </div>
                      {isSelected && <Check className={`h-4 w-4 shrink-0 ${accentText}`} />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
