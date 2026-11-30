import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { SoundEventType } from '../config/soundConfig';
import {
  initCustomSoundManifest,
  playBadDropOrFailSound,
  playCaseLockSound,
  playCaseOpenStartSound,
  playCoinSound,
  playCommonCaseDropSound,
  playDuelVictorySound,
  playGoodWinSound,
  playLegendaryWinSound,
  playPickUpSound,
  playTickSound,
  playUiClickSound,
  playUpgradeStartSound,
  playUpgradeSuccessSound,
  playWinFanfare,
  setSoundEnabled,
  setSoundVolume,
} from '../utils/sound';

export type { SoundEventType };

export interface SoundTriggerOptions {
  pitch?: number;
  isRare?: boolean;
}

interface SoundEffectsContextValue {
  soundEnabled: boolean;
  soundVolume: number;
  setSoundEnabledState: (enabled: boolean) => void;
  setSoundVolumeState: (volume: number) => void;
  toggleSound: () => void;
  triggerSound: (event: SoundEventType, options?: SoundTriggerOptions) => void;
}

const SoundEffectsContext = createContext<SoundEffectsContextValue | null>(null);

function dispatchSoundEvent(event: SoundEventType, options?: SoundTriggerOptions) {
  switch (event) {
    case 'case_open':
      playCaseOpenStartSound();
      break;
    case 'case_tick':
      playTickSound(options?.pitch ?? 680);
      break;
    case 'case_lock':
      playCaseLockSound();
      break;
    case 'case_win':
      playWinFanfare(Boolean(options?.isRare));
      break;
    case 'case_win_good':
      playGoodWinSound();
      break;
    case 'case_win_legendary':
      playLegendaryWinSound();
      break;
    case 'case_win_bad':
      playCommonCaseDropSound();
      break;
    case 'upgrade_fail':
      playBadDropOrFailSound();
      break;
    case 'upgrade_win':
      playUpgradeSuccessSound(Boolean(options?.isRare));
      break;
    case 'duel_win':
      playDuelVictorySound();
      break;
    case 'coin':
      playCoinSound();
      break;
    case 'ui_click':
      playUiClickSound();
      break;
    case 'pick_up':
      playPickUpSound();
      break;
    case 'upgrade_start':
      playUpgradeStartSound();
      break;
  }
}

interface SoundEffectsProviderProps {
  initialEnabled?: boolean;
  initialVolume?: number;
  children: ReactNode;
}

export function SoundEffectsProvider({
  initialEnabled = true,
  initialVolume = 0.65,
  children,
}: SoundEffectsProviderProps) {
  const [soundEnabled, setEnabled] = useState(initialEnabled);
  const [soundVolume, setVolume] = useState(initialVolume);

  useEffect(() => {
    void initCustomSoundManifest();
  }, []);

  useEffect(() => {
    setEnabled(initialEnabled);
    setSoundEnabled(initialEnabled);
  }, [initialEnabled]);

  useEffect(() => {
    setVolume(initialVolume);
    setSoundVolume(initialVolume);
  }, [initialVolume]);

  // Global tactile click sound on interactive buttons & navigation controls
  useEffect(() => {
    if (typeof document === 'undefined') return;
    let lastClickAt = 0;
    const onPointerDown = (e: PointerEvent) => {
      if (!soundEnabled || soundVolume <= 0.01) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const clickable = target.closest('button, [role="button"], a[href]');
      if (!clickable) return;
      if (clickable.hasAttribute('disabled') || clickable.getAttribute('aria-disabled') === 'true') {
        return;
      }
      const now = performance.now();
      if (now - lastClickAt < 45) return;
      lastClickAt = now;
      playUiClickSound();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [soundEnabled, soundVolume]);

  const setSoundEnabledState = useCallback((enabled: boolean) => {
    setEnabled(enabled);
    setSoundEnabled(enabled);
  }, []);

  const setSoundVolumeState = useCallback((volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    setVolume(clamped);
    setSoundVolume(clamped);
  }, []);

  const toggleSound = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      setSoundEnabled(next);
      return next;
    });
  }, []);

  const triggerSound = useCallback(
    (event: SoundEventType, options?: SoundTriggerOptions) => {
      if (!soundEnabled || soundVolume <= 0.01) return;
      dispatchSoundEvent(event, options);
    },
    [soundEnabled, soundVolume]
  );

  const value = useMemo(
    () => ({
      soundEnabled,
      soundVolume,
      setSoundEnabledState,
      setSoundVolumeState,
      toggleSound,
      triggerSound,
    }),
    [soundEnabled, soundVolume, setSoundEnabledState, setSoundVolumeState, toggleSound, triggerSound]
  );

  return <SoundEffectsContext.Provider value={value}>{children}</SoundEffectsContext.Provider>;
}

export function useSoundEffects(): SoundEffectsContextValue {
  const ctx = useContext(SoundEffectsContext);
  if (ctx) return ctx;

  return {
    soundEnabled: true,
    soundVolume: 0.65,
    setSoundEnabledState: setSoundEnabled,
    setSoundVolumeState: setSoundVolume,
    toggleSound: () => {},
    triggerSound: (event, options) => dispatchSoundEvent(event, options),
  };
}
