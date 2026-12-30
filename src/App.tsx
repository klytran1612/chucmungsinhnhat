import { Component, type ErrorInfo, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { AudioManager } from './audio/AudioManager';
import { assetUrl, BIRTHDAY_INFO } from './config/birthday';
import { detectDeviceProfile } from './config/performance';
import { BeachBirthdayScene } from './scene/BeachBirthdayScene';
import { CelebrationController } from './systems/celebration';
import { inputState, queueCandleAction, queueJump } from './systems/input';
import { HudOverlay } from './ui/HudOverlay';
import type { PerfStats } from './ui/PerfDebugHud';

class SceneErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('3D Scene Error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-sky-100 p-6 text-center text-rose-950">
          <h1 className="text-2xl font-bold">{BIRTHDAY_INFO.title}</h1>
          <p className="max-w-md text-sm opacity-80">
            Trình duyệt không thể khởi tạo khung cảnh 3D ({this.state.message}). Vui lòng tải lại trang.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const profile = useMemo(() => detectDeviceProfile(), []);
  const celebration = useMemo(() => new CelebrationController(), []);
  const audioManager = useMemo(() => new AudioManager(assetUrl(BIRTHDAY_INFO.musicUrl)), []);
  const [dpr, setDpr] = useState<[number, number]>([profile.minDpr, profile.maxDpr]);

  const statsRef = useRef<PerfStats>({
    fps: 60,
    frameMs: 16.6,
    calls: 0,
    triangles: 0,
    dpr: profile.maxDpr,
    phase: 'lit',
  });

  const activePointersRef = useRef<Map<number, { x: number; y: number; type: string }>>(new Map());
  const prevPinchDistRef = useRef<number | null>(null);

  const handleUserInteract = useCallback(() => {
    void audioManager.unlock();
  }, [audioManager]);

  const handleTriggerCandleAction = useCallback(() => {
    void audioManager.unlock();
    const res = celebration.triggerAction();
    if (res === 'blow') {
      audioManager.playCandleBlow();
    } else if (res === 'relight') {
      audioManager.playRelightChime();
    }
  }, [audioManager, celebration]);

  // Audio autoplay attempt, keyboard controls, and tab visibility lifecycle
  useEffect(() => {
    void audioManager.init();

    const onKeyDown = (e: KeyboardEvent) => {
      void audioManager.unlock();
      inputState.keys[e.code] = true;
      if (e.code === 'Space') {
        e.preventDefault();
        queueJump();
      } else if (e.code === 'KeyE') {
        queueCandleAction();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      inputState.keys[e.code] = false;
    };

    const onBlur = () => {
      for (const k of Object.keys(inputState.keys)) inputState.keys[k] = false;
      activePointersRef.current.clear();
      prevPinchDistRef.current = null;
      inputState.orbitDragging = false;
      inputState.joyX = 0;
      inputState.joyY = 0;
    };

    // Reliable iOS Safari / Zalo WKWebView audio unlock on touchend/click gesture completion
    const onGestureUnlock = () => {
      if (audioManager.getStatus().needsUnlock) {
        void audioManager.unlock();
      }
    };

    const onVisibility = () => {
      void audioManager.handleVisibilityChange(document.hidden);
    };

    const onPageHide = () => {
      void audioManager.handleVisibilityChange(true);
    };

    const onPageShow = () => {
      void audioManager.handleVisibilityChange(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('touchend', onGestureUnlock, { passive: true, capture: true });
    window.addEventListener('click', onGestureUnlock, { passive: true, capture: true });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('touchend', onGestureUnlock, { capture: true });
      window.removeEventListener('click', onGestureUnlock, { capture: true });
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      audioManager.dispose();
    };
  }, [audioManager]);

  // High-Hz coalesced pointer orbit & two-finger pinch zoom directly on the viewport wrapper
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    handleUserInteract();
    inputState.swipeVelYaw = 0;
    inputState.swipeVelPitch = 0;
    const pts = activePointersRef.current;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
    inputState.orbitDragging = pts.size === 1;
    inputState.lastSwipeTs = performance.now();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore in environments without capture support
    }
    if (pts.size === 2) {
      const [a, b] = Array.from(pts.values());
      prevPinchDistRef.current = Math.hypot(a.x - b.x, a.y - b.y);
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const pts = activePointersRef.current;
    const prev = pts.get(e.pointerId);
    if (!prev) return;

    let dx = 0;
    let dy = 0;
    const nativeEvt = e.nativeEvent;
    const coalesced =
      typeof nativeEvt.getCoalescedEvents === 'function' ? nativeEvt.getCoalescedEvents() : null;
    if (coalesced && coalesced.length > 0) {
      for (let i = 0; i < coalesced.length; i++) {
        const ce = coalesced[i];
        dx += ce.clientX - prev.x;
        dy += ce.clientY - prev.y;
        prev.x = ce.clientX;
        prev.y = ce.clientY;
      }
    } else {
      dx = e.clientX - prev.x;
      dy = e.clientY - prev.y;
      prev.x = e.clientX;
      prev.y = e.clientY;
    }

    if (pts.size === 1) {
      inputState.orbitDragging = true;
      inputState.userTouchedCamera = true;
      const sens = e.pointerType === 'touch' ? 0.011 : 0.0048;
      const dYaw = -dx * sens;
      const dPitch = dy * sens * 0.85;
      inputState.pendingYawDelta += dYaw;
      inputState.pendingPitchDelta += dPitch;

      const now = performance.now();
      const dtMove = Math.max(0.004, (now - inputState.lastSwipeTs) * 0.001);
      if (dtMove < 0.085) {
        const instYaw = Math.max(-7.5, Math.min(7.5, dYaw / dtMove));
        const instPitch = Math.max(-3.5, Math.min(3.5, dPitch / dtMove));
        inputState.swipeVelYaw = inputState.swipeVelYaw * 0.55 + instYaw * 0.45;
        inputState.swipeVelPitch = inputState.swipeVelPitch * 0.6 + instPitch * 0.4;
      } else {
        inputState.swipeVelYaw *= 0.3;
        inputState.swipeVelPitch *= 0.3;
      }
      inputState.lastSwipeTs = now;
    } else if (pts.size === 2) {
      inputState.orbitDragging = false;
      inputState.userTouchedCamera = true;
      inputState.swipeVelYaw = 0;
      inputState.swipeVelPitch = 0;
      const [a, b] = Array.from(pts.values());
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (prevPinchDistRef.current !== null) {
        inputState.pendingZoomDelta += -(dist - prevPinchDistRef.current) * 0.018;
      }
      prevPinchDistRef.current = dist;
    }
  };

  const endPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (audioManager.getStatus().needsUnlock) {
      void audioManager.unlock();
    }
    const pts = activePointersRef.current;
    pts.delete(e.pointerId);
    if (pts.size < 2) prevPinchDistRef.current = null;
    inputState.orbitDragging = pts.size === 1;
    // Cancel flick inertia cleanly if finger paused before release
    if (performance.now() - inputState.lastSwipeTs > 65) {
      inputState.swipeVelYaw = 0;
      inputState.swipeVelPitch = 0;
    }
  };

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    inputState.userTouchedCamera = true;
    inputState.pendingZoomDelta += e.deltaY * 0.0042;
  };

  return (
    <SceneErrorBoundary>
      <div
        className="relative h-full w-full cursor-grab overflow-hidden active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onWheel={onWheel}
        onContextMenu={(e) => e.preventDefault()}
      >
        <Canvas
          shadows
          dpr={dpr}
          camera={{ fov: 48, near: 0.12, far: 240, position: [0, 2.3, 8.0] }}
          gl={{
            antialias: profile.tier !== 'low',
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.04,
          }}
          onCreated={({ gl }) => {
            gl.outputColorSpace = THREE.SRGBColorSpace;
            gl.domElement.addEventListener('webglcontextlost', (evt) => {
              evt.preventDefault();
              setDpr([profile.minDpr, profile.minDpr]);
            });
          }}
        >
          <BeachBirthdayScene
            celebration={celebration}
            audioManager={audioManager}
            profile={profile}
            statsRef={statsRef}
            onTriggerCandleAction={handleTriggerCandleAction}
          />
        </Canvas>

        <HudOverlay
          audioManager={audioManager}
          celebration={celebration}
          profile={profile}
          statsRef={statsRef}
          onInteract={handleUserInteract}
          onTriggerCandleAction={handleTriggerCandleAction}
        />
      </div>
    </SceneErrorBoundary>
  );
}
