import { describe, expect, it, vi } from 'vitest';
import { AudioManager, type AudioElementLike } from '../AudioManager';

function createMockAudioElement(rejectFirstPlay: boolean): AudioElementLike & {
  playCalls: number;
  pauseCalls: number;
  setAllowPlay: (ok: boolean) => void;
} {
  let allowPlay = !rejectFirstPlay;
  return {
    loop: false,
    preload: '',
    volume: 1,
    muted: false,
    paused: true,
    playCalls: 0,
    pauseCalls: 0,
    setAllowPlay(ok: boolean) {
      allowPlay = ok;
    },
    async play() {
      this.playCalls++;
      if (!allowPlay) {
        throw new Error('NotAllowedError: Autoplay blocked');
      }
      this.paused = false;
    },
    pause() {
      this.pauseCalls++;
      this.paused = true;
    },
  };
}

describe('AudioManager autoplay resilience, mute state & visibility lifecycle (Review Focus #5)', () => {
  it('handles rejected autoplay silently, arms needsUnlock, and unlocks cleanly on first user gesture', async () => {
    const mockEl = createMockAudioElement(true);
    const mgr = new AudioManager('/happybirthdaymusic.mp3', {
      createAudio: () => mockEl,
      createAudioContext: () => null,
    });

    await mgr.init();
    expect(mgr.getStatus().needsUnlock).toBe(true);
    expect(mgr.getStatus().isPlaying).toBe(false);
    expect(mgr.getStatus().isMuted).toBe(false);

    // User taps anywhere on screen -> browser now permits play()
    mockEl.setAllowPlay(true);
    await mgr.unlock();
    expect(mgr.getStatus().needsUnlock).toBe(false);
    expect(mgr.getStatus().isPlaying).toBe(true);
    mgr.dispose();
  });

  it('pauses on hidden tab and resumes on return, while preserving explicit user mute', async () => {
    const mockEl = createMockAudioElement(false);
    const mgr = new AudioManager('/happybirthdaymusic.mp3', {
      createAudio: () => mockEl,
      createAudioContext: () => null,
    });

    await mgr.init();
    expect(mgr.getStatus().isPlaying).toBe(true);

    // Tab backgrounded -> pauses cleanly
    mgr.handleVisibilityChange(true);
    expect(mockEl.paused).toBe(true);
    expect(mgr.getStatus().isPlaying).toBe(false);

    // Tab foregrounded -> resumes automatically because user did not mute
    await mgr.handleVisibilityChange(false);
    expect(mockEl.paused).toBe(false);
    expect(mgr.getStatus().isPlaying).toBe(true);

    // User explicitly mutes -> stays muted even after hiding and returning to tab!
    mgr.toggleMute();
    expect(mgr.getStatus().isMuted).toBe(true);
    expect(mockEl.muted).toBe(true);

    mgr.handleVisibilityChange(true);
    await mgr.handleVisibilityChange(false);
    expect(mgr.getStatus().isMuted).toBe(true);
    expect(mgr.getStatus().isPlaying).toBe(false);
    mgr.dispose();
  });

  it('safely executes procedural SFX calls as no-ops when muted or without AudioContext', () => {
    const mockEl = createMockAudioElement(false);
    const onChange = vi.fn();
    const mgr = new AudioManager('/happybirthdaymusic.mp3', {
      createAudio: () => mockEl,
      createAudioContext: () => null,
    });
    const unsub = mgr.subscribe(onChange);

    expect(() => {
      mgr.playCandleBlow();
      mgr.setColdSparkIntensity(0.9);
      mgr.playFireworkLaunch();
      mgr.playFireworkBurst('heart');
      mgr.playRelightChime();
    }).not.toThrow();

    unsub();
    mgr.dispose();
  });

  it('clamps volume safely in [0, 1] even when requestAnimationFrame timestamp precedes startTs', async () => {
    const mockEl = createMockAudioElement(false);
    let capturedCb: ((ts: number) => void) | null = null;
    const rafSpy = vi
      .spyOn(globalThis, 'requestAnimationFrame')
      .mockImplementation((cb: FrameRequestCallback) => {
        capturedCb = cb;
        return 1;
      });
    const perfSpy = vi.spyOn(performance, 'now').mockReturnValue(1000);

    const mgr = new AudioManager('/happybirthdaymusic.mp3', {
      createAudio: () => mockEl,
      createAudioContext: () => null,
    });
    await mgr.init();

    // Simulate rAF delivering a timestamp earlier than performance.now() (the exact Chrome race!)
    expect(() => capturedCb?.(950)).not.toThrow();
    expect(mockEl.volume).toBeGreaterThanOrEqual(0);
    expect(mockEl.volume).toBeLessThanOrEqual(1);

    mgr.dispose();
    rafSpy.mockRestore();
    perfSpy.mockRestore();
  });

  it('Critical #3a: survives React StrictMode mount -> dispose -> remount cleanly without staying dead', async () => {
    const mockEl = createMockAudioElement(false);
    const mgr = new AudioManager('/happybirthdaymusic.mp3', {
      createAudio: () => mockEl,
      createAudioContext: () => null,
    });
    const listener = vi.fn();
    mgr.subscribe(listener);

    await mgr.init();
    expect(mgr.getStatus().isPlaying).toBe(true);

    // StrictMode unmount cleanup
    mgr.dispose();
    expect(mockEl.paused).toBe(true);

    // StrictMode remount must re-activate cleanly AND keep existing listener working
    await mgr.init();
    expect(mgr.getStatus().isPlaying).toBe(true);
    mgr.toggleMute();
    expect(mgr.getStatus().isMuted).toBe(true);
    expect(listener).toHaveBeenCalled();
    mgr.dispose();
  });

  it('Critical #3b: aborts playback cleanly if user mutes or hides tab while play() is still pending', async () => {
    let resolvePlay!: () => void;
    const pendingEl: AudioElementLike & { pauseCalls: number } = {
      loop: false,
      preload: '',
      volume: 1,
      muted: false,
      paused: true,
      pauseCalls: 0,
      play() {
        return new Promise<void>((res) => {
          resolvePlay = () => {
            this.paused = false;
            res();
          };
        });
      },
      pause() {
        this.pauseCalls++;
        this.paused = true;
      },
    };

    const mgr = new AudioManager('/happybirthdaymusic.mp3', {
      createAudio: () => pendingEl,
      createAudioContext: () => null,
    });

    const initPromise = mgr.init();
    // User backgrounds the tab BEFORE play() finishes buffering
    void mgr.handleVisibilityChange(true);
    resolvePlay();
    await initPromise;

    expect(pendingEl.paused).toBe(true);
    expect(mgr.getStatus().isPlaying).toBe(false);
    mgr.dispose();
  });
});
