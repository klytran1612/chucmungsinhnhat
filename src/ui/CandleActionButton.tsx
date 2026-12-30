import { useSyncExternalStore } from 'react';
import type { CelebrationController } from '../systems/celebration';

interface CandleActionButtonProps {
  celebration: CelebrationController;
  onTrigger: () => void;
}

/**
 * Subtle, refined pastel lofi glass pill appearing centered at the bottom ONLY when the
 * chibi character walks close to the birthday cake (<= 2.6m).
 */
export function CandleActionButton({ celebration, onTrigger }: CandleActionButtonProps) {
  const snap = useSyncExternalStore(celebration.subscribe, celebration.getSnapshot);
  const visible = snap.nearCake && snap.actionLabel !== null;
  const isRelight = snap.actionLabel === 'Thắp lại nến';

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 bottom-[clamp(26px,5vh,48px)] z-25 flex justify-center transition-all duration-300 ease-out ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
      }`}
    >
      <button
        type="button"
        disabled={!visible}
        aria-label={snap.actionLabel ?? 'Thổi nến'}
        onPointerDown={(e) => {
          e.stopPropagation();
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (visible) onTrigger();
        }}
        className={`lofi-glass pointer-events-auto flex cursor-pointer items-center gap-2 rounded-full px-4.5 py-2.5 text-[14px] font-bold tracking-wide text-rose-950 transition-all duration-150 hover:scale-[1.03] active:scale-95 ${
          visible ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        {isRelight ? (
          <svg
            className="h-4 w-4 text-amber-600"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M12 2l2.1 5.9L20 10l-5.9 2.1L12 18l-2.1-5.9L4 10l5.9-2.1L12 2z" />
          </svg>
        ) : (
          <svg
            className="h-4 w-4 text-amber-500"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path
              d="M12 3c1.6 1.8 2.4 3.2 2.4 4.5a2.4 2.4 0 1 1-4.8 0C9.6 6.2 10.4 4.8 12 3z"
              fill="#ffb84d"
              stroke="#e58124"
            />
            <rect x="9.5" y="11" width="5" height="9" rx="1.5" fill="#fff5f8" stroke="#c85a76" />
          </svg>
        )}
        <span>{snap.actionLabel ?? 'Thổi nến'}</span>
        <kbd className="hidden rounded-md border border-rose-900/18 bg-white/55 px-1.5 py-0.5 text-[11px] font-semibold text-rose-900/75 sm:inline-block">
          E
        </kbd>
      </button>
    </div>
  );
}
