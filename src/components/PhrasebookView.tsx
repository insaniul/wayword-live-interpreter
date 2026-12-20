import { useMemo, useState } from 'react';
import { Check, Copy, Search, Volume2 } from 'lucide-react';
import type { LanguageOption, PhraseCategory } from '../types/interpreter';
import { PHRASE_CATEGORIES, TRAVEL_PHRASES } from '../data/languages';
import { filterPhrases } from '../utils/transcript';

interface PhrasebookViewProps {
  langA: LanguageOption;
  langB: LanguageOption;
  onOpenPickerB: () => void;
  onGoToInterpreter: () => void;
}

export function PhrasebookView({
  langA,
  langB,
  onOpenPickerB,
  onGoToInterpreter,
}: PhrasebookViewProps) {
  const [category, setCategory] = useState<'All' | PhraseCategory>('All');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // If partner language is English and user language isn't, pair against the user's language.
  const partnerIsEnglish = langB.code === 'en';
  const lookupLang = partnerIsEnglish && langA.code !== 'en' ? langA : langB;
  const phrases = useMemo(
    () => filterPhrases(TRAVEL_PHRASES, category, query, lookupLang.code),
    [category, query, lookupLang.code]
  );

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleSpeakPreview = (text: string, code: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = code;
    window.speechSynthesis.speak(utterance);
  };

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-20 pt-6 sm:px-6 sm:pb-10 sm:pt-8">
      <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            Travel phrasebook
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Quick offline-ready phrases paired with{' '}
            <button
              type="button"
              onClick={onOpenPickerB}
              className="font-semibold text-lane-b underline decoration-lane-b/40 underline-offset-2 hover:decoration-lane-b cursor-pointer"
            >
              {lookupLang.name}
            </button>
            .
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search phrases"
            aria-label="Search travel phrases"
            className="w-full rounded-xl border border-line bg-surface py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
          />
        </div>
      </div>

      {/* Category filter tabs */}
      <div
        role="tablist"
        aria-label="Phrase categories"
        className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-1"
      >
        {PHRASE_CATEGORIES.map((item) => {
          const active = category === item;
          return (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(item)}
              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-ink text-white'
                  : 'bg-surface border border-line text-ink-secondary hover:border-line-strong hover:text-ink'
              }`}
            >
              {item}
            </button>
          );
        })}
      </div>

      {phrases.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-line bg-surface px-6 py-12 text-center">
          <p className="text-sm font-semibold text-ink">No matching phrases</p>
          <p className="mt-1 text-sm text-ink-secondary">
            Try clearing your search or switching to live voice translation.
          </p>
          <button
            type="button"
            onClick={onGoToInterpreter}
            className="mt-4 min-h-[42px] rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-[#262B31] cursor-pointer"
          >
            Open interpreter
          </button>
        </div>
      ) : (
        <div className="mt-5 overflow-hidden rounded-2xl border border-line bg-surface divide-y divide-line">
          {phrases.map((phrase) => {
            const leftText = partnerIsEnglish && langA.code !== 'en'
              ? phrase.translations[langA.code]
              : phrase.english;
            const rightText = partnerIsEnglish
              ? phrase.english
              : phrase.translations[langB.code];
            const leftLabel = partnerIsEnglish && langA.code !== 'en' ? langA.name : 'English';
            const rightLabel = partnerIsEnglish ? 'English' : langB.name;
            const speakCode = partnerIsEnglish ? 'en' : langB.code;
            const copyKey = `${phrase.id}-${speakCode}`;
            return (
              <article
                key={phrase.id}
                className="grid grid-cols-1 gap-4 px-5 py-4 md:grid-cols-12 md:items-center"
              >
                <div className="md:col-span-5">
                  <p className="text-xs text-ink-muted">
                    {phrase.category} · {phrase.context} · {leftLabel}
                  </p>
                  <p className="mt-1 text-[15px] font-medium text-ink leading-snug">
                    {leftText || phrase.english}
                  </p>
                </div>

                <div className="md:col-span-5 md:border-l md:border-line md:pl-5">
                  {rightText ? (
                    <>
                      <p className="text-xs font-medium text-lane-b">{rightLabel}</p>
                      <p className="mt-1 text-base font-medium text-ink leading-snug">
                        {rightText}
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-ink-muted">
                      Live translation ready for {rightLabel} — tap Interpreter to speak this phrase.
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-1.5 md:col-span-2">
                  {rightText ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSpeakPreview(rightText, speakCode)}
                        aria-label={`Play ${rightLabel} pronunciation for ${phrase.english}`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-line text-ink-secondary hover:border-line-strong hover:text-ink cursor-pointer"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(rightText, copyKey)}
                        aria-label={`Copy ${rightLabel} phrase`}
                        className="flex h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-medium text-ink-secondary hover:border-line-strong hover:text-ink cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {copiedId === copyKey ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-lane-a" />
                            <span className="text-lane-a">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={onGoToInterpreter}
                      className="min-h-[38px] rounded-lg border border-line px-3 text-xs font-medium text-ink hover:border-line-strong cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Speak live
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
