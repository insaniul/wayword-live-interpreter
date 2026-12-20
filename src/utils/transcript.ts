import type {
  Direction,
  DraftCaption,
  LanguageOption,
  PhraseCategory,
  PhraseItem,
  SavedSession,
  Utterance,
} from '../types/interpreter';

/**
 * Merges an incoming streaming transcript chunk into an existing caption line.
 * Handles both incremental delta chunks and occasional overlapping cumulative chunks.
 */
export function mergeTranscriptChunk(existing: string, incoming: string): string {
  const next = incoming;
  if (!next) return existing;
  if (!existing) return next.trimStart();

  // If the server sends a cumulative string that already starts with the current text
  if (next.length >= existing.length && next.startsWith(existing)) {
    return next;
  }

  // Avoid adding double spaces or spaces before punctuation
  const trimmedNext = next.trimStart();
  if (!trimmedNext) return existing;

  const needsSpace =
    !/\s$/.test(existing) &&
    !/^[.,!?;:)\]]/.test(trimmedNext) &&
    !/[\u3040-\u30ff\u4e00-\u9faf\u3000-\u303f]$/.test(existing) &&
    !/^[\u3040-\u30ff\u4e00-\u9faf\u3000-\u303f]/.test(trimmedNext) &&
    !/^\s/.test(next);

  return needsSpace ? `${existing} ${trimmedNext}` : `${existing}${next}`;
}

export function finalizeDraftUtterance(
  draft: DraftCaption,
  langACode: string,
  langBCode: string,
  id: string
): Utterance | null {
  const input = draft.inputText.trim();
  const output = draft.outputText.trim();
  if (!input && !output) return null;

  const isAToB = draft.direction === 'a-to-b';
  return {
    id,
    direction: draft.direction,
    textA: isAToB ? input : output,
    textB: isAToB ? output : input,
    sourceCode: isAToB ? langACode : langBCode,
    targetCode: isAToB ? langBCode : langACode,
    timestamp: draft.startedAt,
  };
}

export function formatTimeShort(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatTranscriptExport(
  utterances: Utterance[],
  langAName: string,
  langBName: string
): string {
  if (utterances.length === 0) return '';
  const header = `Wayword Live Conversation (${langAName} / ${langBName})`;
  const lines = utterances.map((u) => {
    const time = formatTimeShort(u.timestamp);
    const speaker = u.direction === 'a-to-b' ? langAName : langBName;
    return [
      `[${time}] ${speaker}`,
      `  ${langAName}: ${u.textA || '—'}`,
      `  ${langBName}: ${u.textB || '—'}`,
    ].join('\n');
  });
  return [header, '', ...lines].join('\n');
}

export function filterLanguages(languages: LanguageOption[], query: string): LanguageOption[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return languages;
  return languages.filter(
    (lang) =>
      lang.name.toLowerCase().includes(normalized) ||
      lang.nativeName.toLowerCase().includes(normalized) ||
      lang.code.toLowerCase().includes(normalized) ||
      (lang.region ? lang.region.toLowerCase().includes(normalized) : false)
  );
}

export function filterPhrases(
  phrases: PhraseItem[],
  category: 'All' | PhraseCategory,
  query: string,
  targetCode: string
): PhraseItem[] {
  const normalized = query.trim().toLowerCase();
  return phrases.filter((item) => {
    const matchesCategory = category === 'All' || item.category === category;
    if (!matchesCategory) return false;
    if (!normalized) return true;
    const translated = item.translations[targetCode] ?? '';
    return (
      item.english.toLowerCase().includes(normalized) ||
      item.context.toLowerCase().includes(normalized) ||
      item.category.toLowerCase().includes(normalized) ||
      translated.toLowerCase().includes(normalized)
    );
  });
}

export function getDirectionLabel(
  direction: Direction,
  langAName: string,
  langBName: string
): string {
  return direction === 'a-to-b' ? `${langAName} to ${langBName}` : `${langBName} to ${langAName}`;
}

export function createSavedSession(
  utterances: Utterance[],
  langACode: string,
  langBCode: string,
  startedAt: number,
  endedAt: number,
  id: string
): SavedSession | null {
  if (utterances.length === 0) return null;
  return {
    id,
    langACode,
    langBCode,
    startedAt,
    endedAt: Math.max(startedAt, endedAt),
    utterances: [...utterances],
  };
}
