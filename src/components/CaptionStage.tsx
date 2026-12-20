import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  BookmarkCheck,
  Check,
  ChevronDown,
  Copy,
  Download,
  FlipVertical2,
  Mic,
  MicOff,
  SlidersHorizontal,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  CaptionSize,
  ConnectionStatus,
  Direction,
  DraftCaption,
  InterpreterMode,
  LanguageOption,
  Utterance,
} from '../types/interpreter';
import { POPULAR_PAIR_PRESETS, getLanguageByCode } from '../data/languages';
import { formatDuration, formatTimeShort, formatTranscriptExport } from '../utils/transcript';
import { LiveWaveform } from './LiveWaveform';

interface CaptionStageProps {
  langA: LanguageOption;
  langB: LanguageOption;
  status: ConnectionStatus;
  errorMessage: string | null;
  mode: InterpreterMode;
  activeDirection: Direction;
  captionSize: CaptionSize;
  faceToFaceFlip: boolean;
  audioPlaybackEnabled: boolean;
  utterances: Utterance[];
  activeDrafts: Partial<Record<Direction, DraftCaption>>;
  micLevel: number;
  isSpeakingOutput: boolean;
  elapsedMs: number;
  onOpenPicker: (slot: 'a' | 'b') => void;
  onSwapLanguages: () => void;
  onApplyPreset: (aCode: string, bCode: string) => void;
  onToggleLive: () => void;
  onSelectManualDirection: (direction: Direction) => void;
  onSelectAutoMode: () => void;
  onToggleAudioPlayback: () => void;
  onToggleFaceToFace: () => void;
  onOpenSettings: () => void;
  onSaveSession: () => boolean;
  onClearTranscript: () => void;
  onClearError: () => void;
}

export function CaptionStage({
  langA,
  langB,
  status,
  errorMessage,
  mode,
  activeDirection,
  captionSize,
  faceToFaceFlip,
  audioPlaybackEnabled,
  utterances,
  activeDrafts,
  micLevel,
  isSpeakingOutput,
  elapsedMs,
  onOpenPicker,
  onSwapLanguages,
  onApplyPreset,
  onToggleLive,
  onSelectManualDirection,
  onSelectAutoMode,
  onToggleAudioPlayback,
  onToggleFaceToFace,
  onOpenSettings,
  onSaveSession,
  onClearTranscript,
  onClearError,
}: CaptionStageProps) {
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const isLive = status === 'live';
  const isConnecting = status === 'connecting';
  const draftAtoB = activeDrafts['a-to-b'];
  const draftBtoA = activeDrafts['b-to-a'];
  const hasDraft = Boolean(
    draftAtoB?.inputText || draftAtoB?.outputText || draftBtoA?.inputText || draftBtoA?.outputText
  );
  const hasContent = utterances.length > 0 || hasDraft;

  useEffect(() => {
    if (hasContent) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [utterances.length, draftAtoB?.inputText, draftAtoB?.outputText, draftBtoA?.inputText, draftBtoA?.outputText, hasContent]);

  useEffect(() => {
    if (!confirmClear) return;
    const timer = window.setTimeout(() => setConfirmClear(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmClear]);

  const handleCopyText = async (text: string, id: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const handleCopyAll = async () => {
    const formatted = formatTranscriptExport(utterances, langA.name, langB.name);
    if (!formatted) return;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadTranscript = () => {
    const formatted = formatTranscriptExport(utterances, langA.name, langB.name);
    if (!formatted) return;
    const blob = new Blob([formatted], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `wayword-${langA.code}-${langB.code}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleSaveClick = () => {
    if (onSaveSession()) {
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2000);
    }
  };

  const captionTextClass =
    captionSize === 'large'
      ? 'text-xl sm:text-2xl leading-snug'
      : 'text-base sm:text-[18px] leading-relaxed';

  const laneBActive = isLive && (mode === 'auto' || activeDirection === 'b-to-a');
  const laneAActive = isLive && (mode === 'auto' || activeDirection === 'a-to-b');

  const waveformTone: 'a' | 'b' | 'auto' =
    mode === 'auto' ? 'auto' : activeDirection === 'b-to-a' ? 'b' : 'a';

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pb-20 pt-4 sm:px-6 sm:pb-6 sm:pt-7">
      {/* Compact language corridor header */}
      <section
        aria-label="Conversation languages"
        className="mb-4 flex flex-col gap-3 sm:mb-5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex flex-1 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => onOpenPicker('a')}
            className={`flex min-h-[48px] flex-1 items-center justify-between gap-2 rounded-xl border bg-surface px-3.5 py-2.5 text-left transition-colors cursor-pointer sm:max-w-[260px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lane-a ${
              laneAActive ? 'border-lane-a bg-lane-a-soft/50' : 'border-line hover:border-line-strong'
            }`}
          >
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-lane-a">Your language</p>
              <p className="truncate font-display text-sm font-semibold text-ink sm:text-base">
                {langA.name}
              </p>
            </div>
            <ChevronDown className="h-4 w-4 shrink-0 text-ink-muted" />
          </button>

          <button
            type="button"
            onClick={onSwapLanguages}
            aria-label={`Swap ${langA.name} and ${langB.name}`}
            title="Swap languages"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-ink-secondary transition-colors hover:border-line-strong hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lane-a"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => onOpenPicker('b')}
            className={`flex min-h-[48px] flex-1 items-center justify-between gap-2 rounded-xl border bg-surface px-3.5 py-2.5 text-left transition-colors cursor-pointer sm:max-w-[260px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lane-b ${
              laneBActive ? 'border-lane-b bg-lane-b-soft/50' : 'border-line hover:border-line-strong'
            }`}
          >
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-lane-b">Partner language</p>
              <p className="truncate font-display text-sm font-semibold text-ink sm:text-base">
                {langB.name}
              </p>
            </div>
            <ChevronDown className="h-4 w-4 shrink-0 text-ink-muted" />
          </button>
        </div>

        {/* Quiet inline transcript utility row */}
        <div className="flex items-center justify-between gap-2 sm:justify-end">
          {isLive && (
            <span className="font-mono text-xs text-live tabular-nums whitespace-nowrap shrink-0">
              Live · {formatDuration(elapsedMs)}
            </span>
          )}
          <div className="flex items-center gap-1">
            {utterances.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleSaveClick}
                  aria-label="Save conversation to history"
                  title="Save to history"
                  className="flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink cursor-pointer whitespace-nowrap shrink-0"
                >
                  {savedNotice ? (
                    <>
                      <BookmarkCheck className="h-4 w-4 text-lane-a" />
                      <span className="hidden sm:inline text-lane-a">Saved</span>
                    </>
                  ) : (
                    <>
                      <BookmarkCheck className="h-4 w-4" />
                      <span className="hidden sm:inline">Save</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleCopyAll}
                  aria-label="Copy full bilingual transcript"
                  title="Copy transcript"
                  className="flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedAll ? (
                    <>
                      <Check className="h-4 w-4 text-lane-a" />
                      <span className="hidden sm:inline text-lane-a">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span className="hidden sm:inline">Copy</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTranscript}
                  aria-label="Download transcript as text file"
                  title="Download .txt"
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-ink-secondary hover:bg-surface-muted hover:text-ink cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (confirmClear) {
                      onClearTranscript();
                      setConfirmClear(false);
                    } else {
                      setConfirmClear(true);
                    }
                  }}
                  aria-label={confirmClear ? 'Confirm clear conversation' : 'Clear conversation'}
                  title={confirmClear ? 'Click again to clear' : 'Clear transcript'}
                  className={`flex h-10 items-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    confirmClear
                      ? 'bg-live-soft text-live'
                      : 'text-ink-secondary hover:bg-surface-muted hover:text-ink'
                  }`}
                >
                  <Trash2 className="h-4 w-4" />
                  {confirmClear && <span>Clear?</span>}
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Honest error alert when mic or live API fails */}
      {errorMessage && (
        <div
          role="alert"
          className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-live/25 bg-live-soft px-4 py-3 text-sm text-ink"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-live" />
            <p className="leading-snug">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={onClearError}
            aria-label="Dismiss error message"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-secondary hover:bg-white/70 hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Side-by-side live caption surface */}
      <section
        aria-label="Side-by-side live captions"
        data-testid="caption-stage"
        data-status={status}
        data-flipped={faceToFaceFlip ? 'true' : 'false'}
        className="flex min-h-[420px] flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-surface"
      >
        {/* Synchronized lane headers */}
        <div className="grid grid-cols-1 border-b border-line bg-canvas/55 md:grid-cols-2">
          <div className="flex items-baseline justify-between gap-2 px-5 py-3 md:border-r md:border-line">
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="font-display text-sm font-semibold text-lane-a truncate">
                {langA.name}
              </span>
              {langA.nativeName !== langA.name && (
                <span className="text-xs text-ink-muted truncate">{langA.nativeName}</span>
              )}
            </div>
            <span className="text-xs text-ink-muted whitespace-nowrap shrink-0">
              {laneAActive ? 'Listening' : 'Your lane'}
            </span>
          </div>

          <div
            className={`hidden items-baseline justify-between gap-2 px-5 py-3 md:flex ${
              faceToFaceFlip ? 'rotate-180' : ''
            }`}
          >
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="font-display text-sm font-semibold text-lane-b truncate">
                {langB.name}
              </span>
              {langB.nativeName !== langB.name && (
                <span className="text-xs text-ink-muted truncate">{langB.nativeName}</span>
              )}
            </div>
            <span className="text-xs text-ink-muted whitespace-nowrap shrink-0">
              {laneBActive ? 'Listening' : 'Partner lane'}
            </span>
          </div>
        </div>

        {/* Transcript stream OR calm empty state */}
        <div className="caption-scroll flex flex-1 flex-col overflow-y-auto">
          {!hasContent ? (
            <div className="flex flex-1 flex-col justify-between p-6 sm:p-8">
              <div className="grid flex-1 grid-cols-1 gap-8 md:grid-cols-2 md:gap-0">
                <div className="flex flex-col justify-center md:border-r md:border-line md:pr-8">
                  <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl text-balance">
                    Speak naturally across languages.
                  </h1>
                  <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-secondary sm:text-[15px]">
                    Start a live session to translate spoken conversations in real time between{' '}
                    <span className="font-medium text-lane-a">{langA.name}</span> and{' '}
                    <span className="font-medium text-lane-b">{langB.name}</span> with natural
                    translated speech and synchronized captions.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={onToggleLive}
                      disabled={isConnecting}
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#262B31] cursor-pointer disabled:opacity-60"
                    >
                      <Mic className="h-4 w-4" />
                      {isConnecting ? 'Connecting...' : 'Start live conversation'}
                    </button>
                    <button
                      type="button"
                      onClick={onToggleFaceToFace}
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-medium text-ink-secondary transition-colors hover:border-line-strong hover:text-ink cursor-pointer"
                    >
                      <FlipVertical2 className="h-4 w-4" />
                      {faceToFaceFlip ? 'Disable flip' : 'Face-to-face flip'}
                    </button>
                  </div>
                </div>

                <div
                  className={`flex flex-col justify-center md:pl-8 transition-transform duration-200 ${
                    faceToFaceFlip ? 'rotate-180' : ''
                  }`}
                >
                  <p className="text-xs font-medium text-ink-muted">How two-way turn mode works</p>
                  <ol className="mt-4 divide-y divide-line/80 text-sm">
                    <li className="py-3">
                      <span className="font-semibold text-ink">01. Choose both languages</span>
                      <p className="mt-0.5 text-ink-secondary">
                        Tap either lane header above to search from 70+ spoken languages.
                      </p>
                    </li>
                    <li className="py-3">
                      <span className="font-semibold text-ink">02. Take turns or use Auto</span>
                      <p className="mt-0.5 text-ink-secondary">
                        Switch between {langA.name} and {langB.name} with one tap, or enable Auto
                        for hands-free listening.
                      </p>
                    </li>
                    <li className="py-3">
                      <span className="font-semibold text-ink">03. Read and listen side by side</span>
                      <p className="mt-0.5 text-ink-secondary">
                        Translated speech plays aloud while both transcripts appear together.
                      </p>
                    </li>
                  </ol>
                </div>
              </div>

              {/* Quick language pair presets */}
              <div className="mt-8 border-t border-line pt-5">
                <p className="text-xs font-medium text-ink-muted">Common travel pairs</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {POPULAR_PAIR_PRESETS.map((preset) => {
                    const active = langA.code === preset.a && langB.code === preset.b;
                    const aLabel = getLanguageByCode(preset.a).name;
                    const bLabel = getLanguageByCode(preset.b).name;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => onApplyPreset(preset.a, preset.b)}
                        className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? 'border-ink bg-ink text-white'
                            : 'border-line bg-canvas/60 text-ink-secondary hover:border-line-strong hover:text-ink'
                        }`}
                      >
                        {aLabel} / {bLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-line">
              {utterances.map((u) => {
                const fromA = u.direction === 'a-to-b';
                return (
                  <article
                    key={u.id}
                    className="grid grid-cols-1 md:grid-cols-2"
                  >
                    <div
                      className={`group flex flex-col justify-between gap-2 px-5 py-4 md:border-r md:border-line ${
                        fromA ? 'bg-surface' : 'bg-lane-a-soft/35'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                        <span className="font-medium text-lane-a">
                          {langA.name} · {fromA ? 'Spoken' : 'Translated'}
                        </span>
                        <span className="font-mono tabular-nums">{formatTimeShort(u.timestamp)}</span>
                      </div>
                      <p className={`text-ink break-words ${captionTextClass}`}>
                        {u.textA || '—'}
                      </p>
                      <div className="flex justify-end">
                        {u.textA && (
                          <button
                            type="button"
                            onClick={() => handleCopyText(u.textA, `${u.id}-a`)}
                            aria-label={`Copy ${langA.name} caption`}
                            className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
                          >
                            {copiedId === `${u.id}-a` ? (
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
                        )}
                      </div>
                    </div>

                    <div
                      className={`group flex flex-col justify-between gap-2 border-t border-line/60 px-5 py-4 md:border-t-0 ${
                        !fromA ? 'bg-surface' : 'bg-lane-b-soft/35'
                      } ${faceToFaceFlip ? 'rotate-180' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                        <span className="font-medium text-lane-b">
                          {langB.name} · {!fromA ? 'Spoken' : 'Translated'}
                        </span>
                        <span className="font-mono tabular-nums">{formatTimeShort(u.timestamp)}</span>
                      </div>
                      <p className={`text-ink break-words ${captionTextClass}`}>
                        {u.textB || '—'}
                      </p>
                      <div className="flex justify-end">
                        {u.textB && (
                          <button
                            type="button"
                            onClick={() => handleCopyText(u.textB, `${u.id}-b`)}
                            aria-label={`Copy ${langB.name} caption`}
                            className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
                          >
                            {copiedId === `${u.id}-b` ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-lane-b" />
                                <span className="text-lane-b">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}

              {/* Live in-progress draft captions */}
              {(['a-to-b', 'b-to-a'] as Direction[]).map((dir) => {
                const draft = activeDrafts[dir];
                if (!draft || (!draft.inputText && !draft.outputText)) return null;
                const isAToB = dir === 'a-to-b';
                const leftText = isAToB ? draft.inputText : draft.outputText;
                const rightText = isAToB ? draft.outputText : draft.inputText;
                return (
                  <div
                    key={`draft-${dir}`}
                    aria-live="polite"
                    className="grid grid-cols-1 bg-canvas/50 md:grid-cols-2"
                  >
                    <div className="px-5 py-4 md:border-r md:border-line">
                      <p className="text-xs font-medium text-lane-a">
                        {langA.name} · Live
                      </p>
                      <p className={`mt-1.5 text-ink/90 break-words ${captionTextClass}`}>
                        {leftText || 'Listening...'}
                      </p>
                    </div>
                    <div
                      className={`border-t border-line/60 px-5 py-4 md:border-t-0 ${
                        faceToFaceFlip ? 'rotate-180' : ''
                      }`}
                    >
                      <p className="text-xs font-medium text-lane-b">
                        {langB.name} · Live
                      </p>
                      <p className={`mt-1.5 text-ink/90 break-words ${captionTextClass}`}>
                        {rightText || 'Translating...'}
                      </p>
                    </div>
                  </div>
                );
              })}
              <div ref={scrollEndRef} />
            </div>
          )}
        </div>
      </section>

      {/* Bottom tactile control dock */}
      <section
        aria-label="Live interpreter controls"
        className="mt-4 flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3 sm:flex-row sm:items-center sm:justify-between sm:p-3.5"
      >
        {/* Direction segmented control */}
        <div
          role="group"
          aria-label="Speaking direction"
          className="grid grid-cols-3 gap-1 rounded-xl bg-surface-muted p-1 sm:flex sm:items-center"
        >
          <button
            type="button"
            onClick={() => onSelectManualDirection('a-to-b')}
            className={`min-h-[44px] truncate rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
              mode === 'manual' && activeDirection === 'a-to-b'
                ? 'bg-lane-a text-white shadow-xs'
                : 'text-ink-secondary hover:text-ink'
            }`}
          >
            {langA.name}
          </button>
          <button
            type="button"
            onClick={onSelectAutoMode}
            className={`min-h-[44px] rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
              mode === 'auto'
                ? 'bg-ink text-white shadow-xs'
                : 'text-ink-secondary hover:text-ink'
            }`}
          >
            Auto
          </button>
          <button
            type="button"
            onClick={() => onSelectManualDirection('b-to-a')}
            className={`min-h-[44px] truncate rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
              mode === 'manual' && activeDirection === 'b-to-a'
                ? 'bg-lane-b text-white shadow-xs'
                : 'text-ink-secondary hover:text-ink'
            }`}
          >
            {langB.name}
          </button>
        </div>

        {/* Center primary mic trigger + real audio waveform */}
        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <div className="flex items-center gap-2.5">
            <LiveWaveform
              level={micLevel}
              isLive={isLive}
              isSpeakingOutput={isSpeakingOutput}
              tone={waveformTone}
            />
            <span className="text-xs text-ink-muted whitespace-nowrap">
              {isLive
                ? isSpeakingOutput
                  ? 'Playing audio'
                  : mode === 'auto'
                    ? 'Listening both'
                    : activeDirection === 'a-to-b'
                      ? `${langA.name} mic`
                      : `${langB.name} mic`
                : isConnecting
                  ? 'Starting...'
                  : 'Ready'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleAudioPlayback}
              aria-label={audioPlaybackEnabled ? 'Mute translated audio' : 'Unmute translated audio'}
              aria-pressed={audioPlaybackEnabled}
              title={audioPlaybackEnabled ? 'Mute playback' : 'Unmute playback'}
              className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lane-a ${
                audioPlaybackEnabled
                  ? 'border-line bg-surface text-ink hover:border-line-strong'
                  : 'border-live/30 bg-live-soft text-live'
              }`}
            >
              {audioPlaybackEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleFaceToFace}
              aria-label="Toggle face-to-face flip"
              aria-pressed={faceToFaceFlip}
              title="Flip partner lane"
              className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lane-a ${
                faceToFaceFlip
                  ? 'border-ink bg-ink text-white'
                  : 'border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink'
              }`}
            >
              <FlipVertical2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open interpreter settings"
              title="Settings"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface text-ink-secondary transition-colors hover:border-line-strong hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lane-a"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onToggleLive}
              disabled={isConnecting}
              aria-label={isLive ? 'Stop live translation' : 'Start live translation'}
              className={`flex h-11 min-w-[44px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lane-a ${
                isLive
                  ? 'bg-live text-white hover:bg-[#9E2E1A]'
                  : 'bg-ink text-white hover:bg-[#262B31]'
              }`}
            >
              {isLive ? (
                <>
                  <MicOff className="h-4 w-4" />
                  <span className="hidden sm:inline">Stop</span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" />
                  <span className="hidden sm:inline">{isConnecting ? 'Wait' : 'Speak'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
