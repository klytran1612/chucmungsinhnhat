import { useRef, useState } from 'react';
import { inputState } from '../systems/input';

interface VirtualJoystickProps {
  onInteract?: () => void;
}

/**
 * Pastel lofi glassmorphic virtual joystick (desktop & mobile, zero-reflow cached bounds).
 */
export function VirtualJoystick({ onInteract }: VirtualJoystickProps) {
  const zoneRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const boundsRef = useRef({ cx: 0, cy: 0, maxR: 40 });
  const [active, setActive] = useState(false);

  const updateKnob = (clientX: number, clientY: number) => {
    const { cx, cy, maxR } = boundsRef.current;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const len = Math.hypot(dx, dy);
    if (len > maxR) {
      dx = (dx / len) * maxR;
      dy = (dy / len) * maxR;
    }
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    }
    inputState.joyX = dx / maxR;
    inputState.joyY = dy / maxR;
  };

  const reset = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerIdRef.current) return;
    pointerIdRef.current = null;
    inputState.joyX = 0;
    inputState.joyY = 0;
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
    }
    setActive(false);
  };

  return (
    <div
      ref={zoneRef}
      aria-label="Di chuyển"
      className={`lofi-glass fixed bottom-[clamp(18px,4vh,38px)] left-[clamp(16px,3.5vw,38px)] z-20 flex h-[clamp(102px,13vw,126px)] w-[clamp(102px,13vw,126px)] cursor-pointer touch-none items-center justify-center rounded-full transition-all duration-200 ${
        active ? 'lofi-glass-active scale-[1.02]' : 'opacity-85 hover:opacity-100'
      }`}
      onPointerDown={(e) => {
        e.stopPropagation();
        onInteract?.();
        const rect = zoneRef.current?.getBoundingClientRect();
        if (rect) {
          boundsRef.current = {
            cx: rect.left + rect.width * 0.5,
            cy: rect.top + rect.height * 0.5,
            maxR: rect.width * 0.36,
          };
        }
        pointerIdRef.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore pointer capture failures in headless browsers
        }
        setActive(true);
        updateKnob(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (e.pointerId !== pointerIdRef.current) return;
        e.stopPropagation();
        updateKnob(e.clientX, e.clientY);
      }}
      onPointerUp={reset}
      onPointerCancel={reset}
    >
      {/* Delicate dashed inner ring */}
      <div className="pointer-events-none absolute inset-2.5 rounded-full border border-dashed border-rose-900/18" />

      {/* Subtle directional arrows */}
      <svg
        className="pointer-events-none absolute top-2 h-3.5 w-3.5 text-rose-900/45"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polyline points="6 15 12 9 18 15" />
      </svg>
      <svg
        className="pointer-events-none absolute bottom-2 h-3.5 w-3.5 rotate-180 text-rose-900/45"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polyline points="6 15 12 9 18 15" />
      </svg>
      <svg
        className="pointer-events-none absolute left-2 h-3.5 w-3.5 -rotate-90 text-rose-900/45"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polyline points="6 15 12 9 18 15" />
      </svg>
      <svg
        className="pointer-events-none absolute right-2 h-3.5 w-3.5 rotate-90 text-rose-900/45"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polyline points="6 15 12 9 18 15" />
      </svg>

      {/* Smooth zero-reflow thumb knob */}
      <div
        ref={knobRef}
        className="pointer-events-none h-[44%] w-[44%] rounded-full border border-white/85 bg-gradient-to-br from-white/95 via-rose-100/80 to-rose-300/65 shadow-md will-change-transform"
      />
    </div>
  );
}
