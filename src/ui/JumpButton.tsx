import { useState } from 'react';
import { queueJump } from '../systems/input';

interface JumpButtonProps {
  onInteract?: () => void;
}

/**
 * Pastel circular jump button matching the virtual joystick (desktop & mobile, multi-touch safe).
 */
export function JumpButton({ onInteract }: JumpButtonProps) {
  const [pressed, setPressed] = useState(false);

  return (
    <button
      type="button"
      aria-label="Nhảy"
      className={`lofi-glass fixed right-[clamp(16px,3.5vw,38px)] bottom-[clamp(24px,4.5vh,46px)] z-20 flex h-[clamp(64px,9vw,78px)] w-[clamp(64px,9vw,78px)] cursor-pointer touch-none items-center justify-center rounded-full text-rose-900/85 outline-none transition-all duration-150 ${
        pressed ? 'lofi-glass-active scale-92' : 'opacity-85 hover:opacity-100'
      }`}
      onPointerDown={(e) => {
        e.stopPropagation();
        onInteract?.();
        setPressed(true);
        queueJump();
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        setPressed(false);
      }}
      onPointerCancel={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
    >
      <svg
        className="pointer-events-none h-[44%] w-[44%]"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <line x1="12" y1="19" x2="12" y2="5" />
        <polyline points="6 11 12 5 18 11" />
      </svg>
    </button>
  );
}
