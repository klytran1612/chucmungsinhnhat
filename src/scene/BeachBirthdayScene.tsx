import { Suspense, useCallback, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { AudioManager } from '../audio/AudioManager';
import type { DeviceProfile } from '../config/performance';
import { SUN_DIRECTION } from '../shaders/skyShader';
import type { CelebrationController, FireworkPattern } from '../systems/celebration';
import type { PerfStats } from '../ui/PerfDebugHud';
import { AmbientParticles, type DustEmitterFn } from './AmbientParticles';
import { CandleSmoke } from './CandleSmoke';
import { ChibiPlayer } from './ChibiPlayer';
import { CoastalPlaza } from './CoastalPlaza';
import { ColdSparkFountains } from './ColdSparkFountains';
import { FireworksShow } from './FireworksShow';
import { PartyStage } from './PartyStage';
import { SkyAndOcean } from './SkyAndOcean';
import { TropicalFlora } from './TropicalFlora';

interface BeachBirthdaySceneProps {
  celebration: CelebrationController;
  audioManager: AudioManager;
  profile: DeviceProfile;
  statsRef: React.MutableRefObject<PerfStats>;
  onTriggerCandleAction: () => void;
}

export function BeachBirthdayScene({
  celebration,
  audioManager,
  profile,
  statsRef,
  onTriggerCandleAction,
}: BeachBirthdaySceneProps) {
  const [candleTips, setCandleTips] = useState<THREE.Vector3[]>([]);
  const dustEmitterRef = useRef<DustEmitterFn | null>(null);
  const { gl } = useThree();

  const perfAccRef = useRef({ frames: 0, accMs: 0 });
  const lastSparkAudioRef = useRef(-1);

  const handleCandleTipsReady = useCallback((tips: THREE.Vector3[]) => {
    setCandleTips(tips);
  }, []);

  const handleStepDust = useCallback((x: number, y: number, z: number, count: number) => {
    dustEmitterRef.current?.(x, y, z, count);
  }, []);

  const handleFireworkLaunch = useCallback(() => {
    audioManager.playFireworkLaunch();
  }, [audioManager]);

  const handleFireworkBurst = useCallback(
    (pattern: FireworkPattern) => {
      audioManager.playFireworkBurst(pattern);
    },
    [audioManager],
  );

  // Sync continuous cold-spark audio bed & optional ?debug stats
  useFrame((_, delta) => {
    const snap = celebration.getSnapshot();
    let maxSpark = 0;
    for (let i = 0; i < snap.fountainIntensities.length; i++) {
      if (snap.fountainIntensities[i] > maxSpark) maxSpark = snap.fountainIntensities[i];
    }
    if (
      (maxSpark === 0 && lastSparkAudioRef.current !== 0) ||
      Math.abs(maxSpark - lastSparkAudioRef.current) > 0.04
    ) {
      lastSparkAudioRef.current = maxSpark;
      audioManager.setColdSparkIntensity(maxSpark);
    }

    if (profile.debug) {
      const p = perfAccRef.current;
      p.frames++;
      p.accMs += delta * 1000;
      if (p.accMs >= 300) {
        const avgMs = p.accMs / p.frames;
        statsRef.current = {
          fps: avgMs > 0.1 ? 1000 / avgMs : 60,
          frameMs: avgMs,
          calls: gl.info.render.calls,
          triangles: gl.info.render.triangles,
          dpr: gl.getPixelRatio(),
          phase: snap.phase,
        };
        p.frames = 0;
        p.accMs = 0;
      }
    }
  });

  const sunPos: [number, number, number] = [
    SUN_DIRECTION.x * 28,
    SUN_DIRECTION.y * 28,
    SUN_DIRECTION.z * 28,
  ];

  return (
    <>
      {/* Seamless sunlit coastal pastel horizon fog */}
      <fog attach="fog" args={['#c6ecff', 58, 155]} />

      {/* Warm Sunny Coastal Anime Lofi Lighting */}
      <hemisphereLight args={['#c8eeff', '#f7d9b4', 1.25]} />
      <directionalLight
        position={sunPos}
        intensity={1.75}
        color="#fff6e0"
        castShadow
        shadow-mapSize-width={profile.shadowMapSize}
        shadow-mapSize-height={profile.shadowMapSize}
        shadow-camera-left={-13}
        shadow-camera-right={13}
        shadow-camera-top={13}
        shadow-camera-bottom={-13}
        shadow-camera-near={4}
        shadow-camera-far={62}
        shadow-bias={-0.0005}
        shadow-normalBias={0.025}
      />
      {/* Gentle warm sky fill from front-left so chibi face & teddy bears stay bright & cheerful */}
      <directionalLight position={[-10, 8, 14]} intensity={0.48} color="#fff2e6" />

      {/* Lightweight coastal environment (renders immediately on frame 1!) */}
      <SkyAndOcean />
      <CoastalPlaza />
      <TropicalFlora />

      {/* Hero Blender GLBs (chibi, 3 bears, cake/table/easel) + Celebration FX */}
      <Suspense fallback={null}>
        <PartyStage celebration={celebration} onCandleTipsReady={handleCandleTipsReady} />
        <ChibiPlayer
          celebration={celebration}
          onTriggerCandleAction={onTriggerCandleAction}
          onStepDust={handleStepDust}
        />
      </Suspense>

      <CandleSmoke candleTips={candleTips} celebration={celebration} />
      <ColdSparkFountains celebration={celebration} particleScale={profile.particleScale} />
      <FireworksShow
        celebration={celebration}
        particleScale={profile.particleScale}
        onFireworkLaunch={handleFireworkLaunch}
        onFireworkBurst={handleFireworkBurst}
      />
      <AmbientParticles dustEmitterRef={dustEmitterRef} particleScale={profile.particleScale} />
    </>
  );
}
