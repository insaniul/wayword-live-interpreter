import { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Download, Search, Trash2 } from 'lucide-react';
import type { SavedSession } from '../types/interpreter';
import { getLanguageByCode } from '../data/languages';
import { formatDuration, formatTimeShort, formatTranscriptExport } from '../utils/transcript';

interface HistoryViewProps {
  sessions: SavedSession[];
  onDeleteSession: (id: string) => void;
  onClearAll: () => void;
  onStartInterpreter: () => void;
}

export function HistoryView({
  sessions,
  onDeleteSession,
  onClearAll,
  onStartInterpreter,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(sessions[0]?.id ?? null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return sessions;
    return sessions.filter((s) => {
      const langA = getLanguageByCode(s.langACode);
      const langB = getLanguageByCode(s.langBCode);
      if (
        langA.name.toLowerCase().includes(normalized) ||
        langB.name.toLowerCase().includes(normalized)
      ) {
        return true;
      }
      return s.utterances.some(
        (u) =>
          u.textA.toLowerCase().includes(normalized) ||
          u.textB.toLowerCase().includes(normalized)
      );
    });
  }, [sessions, query]);

  const handleCopySession = async (session: SavedSession) => {
    const langA = getLanguageByCode(session.langACode).name;
    const langB = getLanguageByCode(session.langBCode).name;
    const text = formatTranscriptExport(session.utterances, langA, langB);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(session.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === session.id ? null : prev)), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadSession = (session: SavedSession) => {
    const langA = getLanguageByCode(session.langACode).name;
    const langB = getLanguageByCode(session.langBCode).name;
    const text = formatTranscriptExport(session.utterances, langA, langB);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `wayword-${session.langACode}-${session.langBCode}-${session.id.slice(-4)}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-20 pt-6 sm:px-6 sm:pb-10 sm:pt-8">
      <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            Conversation history
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Saved bilingual transcripts stored locally on this device.
          </p>
        </div>

        {sessions.length > 0 && (
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search history"
                aria-label="Search saved conversations"
                className="w-full rounded-xl border border-line bg-surface py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                if (confirmClearAll) {
                  onClearAll();
                  setConfirmClearAll(false);
                } else {
                  setConfirmClearAll(true);
                  window.setTimeout(() => setConfirmClearAll(false), 4000);
                }
              }}
              className={`min-h-[42px] rounded-xl border px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                confirmClearAll
                  ? 'border-live bg-live text-white'
                  : 'border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink'
              }`}
            >
              {confirmClearAll ? 'Confirm clear' : 'Clear all'}
            </button>
          </div>
        )}
      </div>

      {sessions.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-line bg-surface px-6 py-14 text-center">
          <h2 className="font-display text-lg font-semibold text-ink">
            No saved conversations yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">
            When you finish a live conversation or tap Save inside the interpreter, your
            side-by-side transcript will appear here.
          </p>
          <button
            type="button"
            onClick={onStartInterpreter}
            className="mt-5 min-h-[44px] rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#262B31] cursor-pointer"
          >
            Go to interpreter
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-line bg-surface px-6 py-12 text-center">
          <p className="text-sm font-semibold text-ink">No matching saved conversations</p>
          <p className="mt-1 text-sm text-ink-secondary">Try another language or keyword.</p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {filtered.map((session) => {
            const langA = getLanguageByCode(session.langACode);
            const langB = getLanguageByCode(session.langBCode);
            const expanded = expandedId === session.id;
            const dateLabel = new Date(session.startedAt).toLocaleDateString([], {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });
            const durationLabel = formatDuration(session.endedAt - session.startedAt);
            const preview = session.utterances[0];

            return (
              <article
                key={session.id}
                className="overflow-hidden rounded-2xl border border-line bg-surface"
              >
                <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : session.id)}
                    aria-expanded={expanded}
                    className="flex flex-1 items-start justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="font-display text-base font-semibold text-ink">
                          {langA.name} / {langB.name}
                        </span>
                        <span className="font-mono text-xs text-ink-muted tabular-nums">
                          {dateLabel} · {durationLabel} · {session.utterances.length}{' '}
                          {session.utterances.length === 1 ? 'turn' : 'turns'}
                        </span>
                      </div>
                      {preview && !expanded && (
                        <p className="mt-1 truncate text-sm text-ink-secondary">
                          {preview.textA || preview.textB}
                        </p>
                      )}
                    </div>
                    {expanded ? (
                      <ChevronUp className="mt-1 h-4 w-4 shrink-0 text-ink-muted" />
                    ) : (
                      <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-ink-muted" />
                    )}
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopySession(session)}
                      aria-label={`Copy ${langA.name} and ${langB.name} session`}
                      className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink cursor-pointer"
                    >
                      {copiedId === session.id ? (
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
                    <button
                      type="button"
                      onClick={() => handleDownloadSession(session)}
                      aria-label={`Download ${langA.name} and ${langB.name} session`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-secondary hover:bg-surface-muted hover:text-ink cursor-pointer"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSession(session.id)}
                      aria-label={`Delete ${langA.name} and ${langB.name} session from ${dateLabel}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-secondary hover:bg-live-soft hover:text-live cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="border-t border-line divide-y divide-line/80">
                    {session.utterances.map((u) => (
                      <div key={u.id} className="grid grid-cols-1 md:grid-cols-2">
                        <div className="px-5 py-3.5 md:border-r md:border-line">
                          <div className="flex items-center justify-between text-xs text-ink-muted">
                            <span className="font-medium text-lane-a">{langA.name}</span>
                            <span className="font-mono tabular-nums">
                              {formatTimeShort(u.timestamp)}
                            </span>
                          </div>
                          <p className="mt-1 text-sm leading-relaxed text-ink">{u.textA || '—'}</p>
                        </div>
                        <div className="border-t border-line/50 px-5 py-3.5 md:border-t-0">
                          <div className="flex items-center justify-between text-xs text-ink-muted">
                            <span className="font-medium text-lane-b">{langB.name}</span>
                            <span className="font-mono tabular-nums">
                              {formatTimeShort(u.timestamp)}
                            </span>
                          </div>
                          <p className="mt-1 text-sm leading-relaxed text-ink">{u.textB || '—'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
