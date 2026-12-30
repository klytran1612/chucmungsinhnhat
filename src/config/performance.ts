export type QualityTier = 'low' | 'medium' | 'high';

export interface DeviceProfile {
  isMobile: boolean;
  isCoarsePointer: boolean;
  tier: QualityTier;
  maxDpr: number;
  minDpr: number;
  shadowMapSize: number;
  particleScale: number;
  debug: boolean;
}

export function detectDeviceProfile(win?: Window): DeviceProfile {
  const targetWin = win ?? (typeof window !== 'undefined' ? window : undefined);
  const search = targetWin?.location?.search ?? '';
  const params = new URLSearchParams(search);
  const debug = params.has('debug');

  const ua = targetWin?.navigator?.userAgent ?? '';
  const isCoarsePointer =
    typeof targetWin?.matchMedia === 'function' &&
    targetWin.matchMedia('(pointer: coarse)').matches;
  const minViewport = targetWin
    ? Math.min(targetWin.innerWidth || 1280, targetWin.innerHeight || 720)
    : 1280;
  const isMobile =
    /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (isCoarsePointer && minViewport < 900);

  const nav = targetWin?.navigator as (Navigator & { deviceMemory?: number }) | undefined;
  const deviceMemory = nav?.deviceMemory ?? 0;
  const cores = nav?.hardwareConcurrency ?? 4;

  const forced = params.get('quality');
  let tier: QualityTier;
  if (forced === 'low' || forced === 'medium' || forced === 'high') {
    tier = forced;
  } else if (!isMobile) {
    tier = 'high';
  } else if ((deviceMemory > 0 && deviceMemory <= 3) || cores <= 4) {
    tier = 'low';
  } else {
    tier = 'medium';
  }

  const maxDpr = isMobile ? (tier === 'low' ? 1.25 : 1.5) : 2;
  const minDpr = isMobile ? 0.85 : 1;
  const shadowMapSize = tier === 'high' ? 2048 : 1024;
  const particleScale = tier === 'high' ? 1 : tier === 'medium' ? 0.72 : 0.55;

  return {
    isMobile,
    isCoarsePointer,
    tier,
    maxDpr,
    minDpr,
    shadowMapSize,
    particleScale,
    debug,
  };
}
