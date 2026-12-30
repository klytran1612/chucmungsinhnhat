import { useSyncExternalStore } from 'react';
import type { AudioManager } from '../audio/AudioManager';

interface MusicToggleProps {
  audioManager: AudioManager;
}

/**
 * Single unobtrusive top-right pastel glass audio toggle controlling music, ocean waves & SFX.
 */
export function MusicToggle({ audioManager }: MusicToggleProps) {
  const status = useSyncExternalStore(audioManager.subscribe, audioManager.getStatus);
  const active = !status.isMuted && status.isPlaying;

  return (
    <button
      type="button"
      aria-label={status.isMuted ? 'Bật nhạc sinh nhật' : 'Tắt nhạc sinh nhật'}
      title={status.isMuted ? 'Bật âm thanh' : status.needsUnlock ? 'Chạm để phát nhạc' : 'Tắt âm thanh'}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        if (status.needsUnlock && !status.isMuted) {
          void audioManager.unlock();
        } else {
          audioManager.toggleMute();
        }
      }}
      className="lofi-glass fixed top-[clamp(14px,2.5vh,24px)] right-[clamp(14px,2.5vw,26px)] z-25 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-rose-950/85 transition-transform duration-150 hover:scale-105 active:scale-92"
    >
      {active ? (
        <div className="flex h-4 items-end gap-[3px]" aria-hidden="true">
          <span className="animate-wave-1 h-full w-[3px] origin-bottom rounded-full bg-rose-700" />
          <span className="animate-wave-2 h-full w-[3px] origin-bottom rounded-full bg-amber-600" />
          <span className="animate-wave-3 h-full w-[3px] origin-bottom rounded-full bg-rose-500" />
        </div>
      ) : status.isMuted ? (
        <svg
          className="h-5 w-5 text-rose-900/65"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <line x1="23" y1="9" x2="17" y2="15" />
          <line x1="17" y1="9" x2="23" y2="15" />
        </svg>
      ) : (
        <svg
          className="h-5 w-5 text-rose-800/80"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </svg>
      )}
    </button>
  );
}
