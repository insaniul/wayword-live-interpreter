import { useEffect } from 'react';
import { Check, X } from 'lucide-react';
import type { CaptionSize } from '../types/interpreter';
import { VOICE_OPTIONS } from '../data/languages';

interface PreferencesPopoverProps {
  open: boolean;
  voiceName: string;
  captionSize: CaptionSize;
  faceToFaceFlip: boolean;
  isLive: boolean;
  onChangeVoice: (voiceName: string) => void;
  onChangeCaptionSize: (size: CaptionSize) => void;
  onToggleFaceToFace: () => void;
  onClose: () => void;
}

export function PreferencesPopover({
  open,
  voiceName,
  captionSize,
  faceToFaceFlip,
  isLive,
  onChangeVoice,
  onChangeCaptionSize,
  onToggleFaceToFace,
  onClose,
}: PreferencesPopoverProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/35 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Interpreter settings"
        className="w-full max-w-md rounded-t-2xl border border-line bg-surface shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="font-display text-base font-semibold text-ink">Interpreter settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lane-a"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[75vh] overflow-y-auto px-5 pb-6 pt-4 space-y-6">
          <section>
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink">Caption size</h3>
              <span className="text-xs text-ink-muted">Outdoor legibility</span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-1 rounded-lg bg-surface-muted p-1">
              <button
                type="button"
                onClick={() => onChangeCaptionSize('normal')}
                className={`min-h-[40px] rounded-md px-3 text-sm font-medium transition-colors cursor-pointer ${
                  captionSize === 'normal'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Normal
              </button>
              <button
                type="button"
                onClick={() => onChangeCaptionSize('large')}
                className={`min-h-[40px] rounded-md px-3 text-sm font-medium transition-colors cursor-pointer ${
                  captionSize === 'large'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Large
              </button>
            </div>
          </section>

          <section className="flex items-center justify-between gap-4 border-t border-line pt-5">
            <div>
              <h3 className="text-sm font-semibold text-ink">Face-to-face flip</h3>
              <p className="mt-0.5 text-xs text-ink-muted">
                Rotate the partner caption lane 180° for across-the-table reading.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={faceToFaceFlip}
              aria-label="Toggle face-to-face flip"
              onClick={onToggleFaceToFace}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lane-a ${
                faceToFaceFlip ? 'bg-ink' : 'bg-line-strong'
              }`}
            >
              <span
                className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow-xs transition-transform duration-150 ${
                  faceToFaceFlip ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </section>

          <section className="border-t border-line pt-5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink">Translated voice</h3>
              {isLive && (
                <span className="text-xs text-ink-muted">Applies on next session</span>
              )}
            </div>
            <ul className="mt-2.5 overflow-hidden divide-y divide-line/60 rounded-xl border border-line bg-canvas/40">
              {VOICE_OPTIONS.map((voice) => {
                const selected = voice.id === voiceName;
                return (
                  <li key={voice.id}>
                    <button
                      type="button"
                      onClick={() => onChangeVoice(voice.id)}
                      className={`flex min-h-[48px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                        selected ? 'bg-surface' : 'hover:bg-surface/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink">{voice.label}</p>
                        <p className="text-xs text-ink-muted">{voice.detail}</p>
                      </div>
                      {selected && <Check className="h-4 w-4 shrink-0 text-ink" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
