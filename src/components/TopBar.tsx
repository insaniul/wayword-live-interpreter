import type { AppView, ConnectionStatus } from '../types/interpreter';

interface TopBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  status: ConnectionStatus;
  onToggleLive: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'interpreter', label: 'Interpreter' },
  { id: 'phrasebook', label: 'Phrasebook' },
  { id: 'history', label: 'History' },
];

export function TopBar({ activeView, onSelectView, status, onToggleLive }: TopBarProps) {
  const isLive = status === 'live';
  const isConnecting = status === 'connecting';

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:h-16 sm:gap-8 sm:px-6">
          <button
            type="button"
            onClick={() => onSelectView('interpreter')}
            className="font-display text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lane-a cursor-pointer"
          >
            Wayword
          </button>

          <nav
            aria-label="Primary"
            className="hidden sm:flex items-center gap-7"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lane-a ${
                    active ? 'text-ink' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[15px] h-[2px] bg-ink"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onToggleLive}
              disabled={isConnecting}
              className={`min-h-[40px] rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lane-a disabled:opacity-60 disabled:cursor-wait ${
                isLive
                  ? 'bg-live text-white hover:bg-[#9E2E1A]'
                  : 'bg-ink text-white hover:bg-[#262B31]'
              }`}
            >
              {isLive ? 'End Session' : isConnecting ? 'Connecting...' : 'Start Live'}
            </button>
          </div>
        </div>
      </header>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-line bg-surface/95 backdrop-blur-md sm:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-[50px] items-center justify-center text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-lane-a ${
                active ? 'text-ink' : 'text-ink-muted'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-6 top-0 h-[2px] bg-ink"
                />
              )}
              {item.label}
            </button>
          );
        })}
      </nav>
    </>
  );
}
