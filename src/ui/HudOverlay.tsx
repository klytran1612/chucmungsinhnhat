import type { AudioManager } from '../audio/AudioManager';
import type { DeviceProfile } from '../config/performance';
import type { CelebrationController } from '../systems/celebration';
import { CandleActionButton } from './CandleActionButton';
import { JumpButton } from './JumpButton';
import { MusicToggle } from './MusicToggle';
import { PerfDebugHud, type PerfStats } from './PerfDebugHud';
import { VirtualJoystick } from './VirtualJoystick';

interface HudOverlayProps {
  audioManager: AudioManager;
  celebration: CelebrationController;
  profile: DeviceProfile;
  statsRef: React.MutableRefObject<PerfStats>;
  onInteract: () => void;
  onTriggerCandleAction: () => void;
}

export function HudOverlay({
  audioManager,
  celebration,
  profile,
  statsRef,
  onInteract,
  onTriggerCandleAction,
}: HudOverlayProps) {
  return (
    <>
      <VirtualJoystick onInteract={onInteract} />
      <JumpButton onInteract={onInteract} />
      <CandleActionButton celebration={celebration} onTrigger={onTriggerCandleAction} />
      <MusicToggle audioManager={audioManager} />
      {profile.debug && <PerfDebugHud profile={profile} statsRef={statsRef} />}
    </>
  );
}
