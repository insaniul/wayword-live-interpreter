interface LiveWaveformProps {
  level: number;
  isLive: boolean;
  isSpeakingOutput: boolean;
  tone?: 'a' | 'b' | 'auto';
}

const BAR_WEIGHTS = [0.45, 0.72, 1.0, 0.85, 0.62, 0.92, 0.55];

export function LiveWaveform({
  level,
  isLive,
  isSpeakingOutput,
  tone = 'a',
}: LiveWaveformProps) {
  const colorClass = isSpeakingOutput
    ? 'bg-ink'
    : tone === 'b'
      ? 'bg-lane-b'
      : tone === 'auto'
        ? 'bg-live'
        : 'bg-lane-a';

  return (
    <div
      aria-hidden="true"
      className="flex h-6 w-12 items-center justify-center gap-[3px]"
    >
      {BAR_WEIGHTS.map((weight, idx) => {
        const energy = isLive ? Math.max(isSpeakingOutput ? 0.45 : 0.14, level * weight) : 0.14;
        const heightPercent = Math.round(Math.min(1, energy) * 100);
        return (
          <span
            key={idx}
            className={`w-[3px] rounded-full transition-[height,opacity] duration-75 ${
              isLive ? colorClass : 'bg-line-strong'
            }`}
            style={{
              height: `${Math.max(16, heightPercent)}%`,
              opacity: isLive ? 0.5 + energy * 0.5 : 0.65,
            }}
          />
        );
      })}
    </div>
  );
}
