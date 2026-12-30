import { useEffect, useState } from 'react';
import type { DeviceProfile } from '../config/performance';

export interface PerfStats {
  fps: number;
  frameMs: number;
  calls: number;
  triangles: number;
  dpr: number;
  phase: string;
}

interface PerfDebugHudProps {
  profile: DeviceProfile;
  statsRef: React.MutableRefObject<PerfStats>;
}

/**
 * Opt-in ?debug diagnostics HUD (hidden for normal users).
 */
export function PerfDebugHud({ profile, statsRef }: PerfDebugHudProps) {
  const [text, setText] = useState('Measuring...');

  useEffect(() => {
    const id = window.setInterval(() => {
      const s = statsRef.current;
      setText(
        `FPS ${s.fps.toFixed(0)}  frame ${s.frameMs.toFixed(1)}ms  DPR ${s.dpr.toFixed(2)}\n` +
          `calls ${s.calls}  tris ${(s.triangles / 1000).toFixed(1)}k  tier ${profile.tier}\n` +
          `celebration: ${s.phase}`,
      );
    }, 350);
    return () => window.clearInterval(id);
  }, [profile.tier, statsRef]);

  return (
    <pre className="pointer-events-none fixed top-2.5 left-2.5 z-50 rounded-lg bg-slate-950/75 px-2.5 py-1.5 font-mono text-[11px] leading-snug text-amber-100">
      {text}
    </pre>
  );
}
