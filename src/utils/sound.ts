import { SOUND_CONFIG, type CustomSoundSlot, type SoundEventType } from '../config/soundConfig';

let audioCtx: AudioContext | null = null;
let globalVolume = 0.65;
let globalSoundEnabled = true;

// Populated once from /api/sounds/manifest so missing files never produce 404 console errors
let customSoundUrlMap: Partial<Record<CustomSoundSlot, string>> = {};
let manifestLoaded = false;
const decodedBuffers = new Map<string, AudioBuffer>();
const pendingLoads = new Set<string>();

// Active HTMLAudioElements per slot for restart-from-zero re-trigger rule
const activeAudioElements = new Map<CustomSoundSlot, HTMLAudioElement>();

export function setSoundVolume(vol: number) {
  globalVolume = Math.max(0, Math.min(1, vol));
}

export function setSoundEnabled(enabled: boolean) {
  globalSoundEnabled = Boolean(enabled);
}

export function isSoundEnabled(): boolean {
  return globalSoundEnabled;
}

export function getCustomSoundManifest(): Partial<Record<CustomSoundSlot, string>> {
  return { ...customSoundUrlMap };
}

export async function initCustomSoundManifest(): Promise<void> {
  if (typeof window === 'undefined' || manifestLoaded) return;
  manifestLoaded = true;
  try {
    const resp = await fetch('/api/sounds/manifest');
    if (!resp.ok) return;
    const data = (await resp.json()) as { files?: Partial<Record<CustomSoundSlot, string>> };
    if (data.files) {
      customSoundUrlMap = data.files;
    }
  } catch {
    // Fallback purely to built-in Web Audio synthesis
  }
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined' || !globalSoundEnabled || globalVolume <= 0.01) return null;
  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tryPlayCustomSound(slot: CustomSoundSlot, playbackRate = 1): boolean {
  const url = customSoundUrlMap[slot];
  if (!url) return false;
  if (!globalSoundEnabled || globalVolume <= 0.01) return false;

  const vol = Math.max(0, Math.min(1, globalVolume * SOUND_CONFIG[slot].gainMultiplier));

  // Re-trigger rule: if previous sound for this slot is playing, stop it and reset
  const prevAudio = activeAudioElements.get(slot);
  if (prevAudio) {
    try {
      prevAudio.pause();
      prevAudio.currentTime = 0;
    } catch {}
    activeAudioElements.delete(slot);
  }

  const cached = decodedBuffers.get(url);
  const ctx = getCtx();
  if (ctx && cached && slot !== 'case_tick') {
    try {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = cached;
      src.playbackRate.value = playbackRate;
      gain.gain.value = vol;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(0);
      return true;
    } catch {}
  }

  if (ctx && cached && slot === 'case_tick') {
    // For rapid ticks, allow concurrent buffers for mechanical clatter
    try {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = cached;
      src.playbackRate.value = playbackRate;
      gain.gain.value = vol * 0.8;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(0);
      return true;
    } catch {}
  }

  if (url && !decodedBuffers.has(url) && !pendingLoads.has(url)) {
    pendingLoads.add(url);
    void fetch(url)
      .then((r) => r.arrayBuffer())
      .then((buf) => ctx ? ctx.decodeAudioData(buf) : null)
      .then((decoded) => {
        if (decoded) decodedBuffers.set(url, decoded);
      })
      .catch(() => {})
      .finally(() => pendingLoads.delete(url));
  }

  try {
    const audio = new Audio(url);
    audio.volume = vol;
    audio.playbackRate = playbackRate;
    activeAudioElements.set(slot, audio);
    audio.onended = () => {
      if (activeAudioElements.get(slot) === audio) {
        activeAudioElements.delete(slot);
      }
    };
    void audio.play().catch(() => {});
    return true;
  } catch {
    return false;
  }
}

export function playUiClickSound() {
  if (tryPlayCustomSound('ui_click')) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(980, now);
  osc.frequency.exponentialRampToValueAtTime(420, now + 0.028);
  gain.gain.setValueAtTime(0.045 * globalVolume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.035);
}

export function playPickUpSound() {
  if (tryPlayCustomSound('pick_up')) return;
  playUiClickSound();
}

export function playUpgradeStartSound() {
  if (tryPlayCustomSound('upgrade_start')) return;
  playCaseOpenStartSound();
}

export function playCaseOpenStartSound() {
  if (tryPlayCustomSound('case_open')) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const thump = ctx.createOscillator();
  const thumpGain = ctx.createGain();
  thump.type = 'sine';
  thump.frequency.setValueAtTime(140, now);
  thump.frequency.exponentialRampToValueAtTime(48, now + 0.16);
  thumpGain.gain.setValueAtTime(0.18 * globalVolume, now);
  thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
  thump.connect(thumpGain);
  thumpGain.connect(ctx.destination);
  thump.start(now);
  thump.stop(now + 0.19);
}

export function playTickSound(pitch = 680) {
  if (tryPlayCustomSound('case_tick', Math.max(0.75, Math.min(1.35, pitch / 680)))) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(pitch, now);
  osc.frequency.exponentialRampToValueAtTime(pitch * 0.58, now + 0.032);
  gain.gain.setValueAtTime(0.075 * globalVolume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.04);
}

export function playGoodWinSound() {
  if (tryPlayCustomSound('case_win_good')) return;
  const ctx = getCtx();
  if (!ctx) return;

  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    const start = ctx.currentTime + idx * 0.068;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = idx === notes.length - 1 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.12 * globalVolume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.36);
  });
}

export function playLegendaryWinSound() {
  if (tryPlayCustomSound('case_win_legendary')) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const bass = ctx.createOscillator();
  const bassGain = ctx.createGain();
  bass.type = 'sine';
  bass.frequency.setValueAtTime(110, now);
  bass.frequency.exponentialRampToValueAtTime(55, now + 0.45);
  bassGain.gain.setValueAtTime(0.2 * globalVolume, now);
  bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
  bass.connect(bassGain);
  bassGain.connect(ctx.destination);
  bass.start(now);
  bass.stop(now + 0.5);

  const notes = [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
  notes.forEach((freq, idx) => {
    const start = now + idx * 0.06;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = idx < 3 ? 'sawtooth' : 'sine';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2600, start);
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime((idx < 3 ? 0.06 : 0.13) * globalVolume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.58);
  });
}

export function playBadDropOrFailSound() {
  if (tryPlayCustomSound('case_win_bad')) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(650, now);
  filter.frequency.exponentialRampToValueAtTime(180, now + 0.28);
  osc.frequency.setValueAtTime(210, now);
  osc.frequency.exponentialRampToValueAtTime(92, now + 0.28);
  gain.gain.setValueAtTime(0.1 * globalVolume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.31);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.33);
}

export function playWinFanfare(_isGold = false) {
  // Uses start-round-awolnation.mp3 via case_win_good/legendary
  if (tryPlayCustomSound('case_win_good')) return;
  playGoodWinSound();
}

export function playUpgradeSuccessSound(_isRare = false) {
  if (tryPlayCustomSound('case_win_good')) return;
  playGoodWinSound();
}

export function playDuelVictorySound() {
  if (tryPlayCustomSound('duel_win')) return;
  playLegendaryWinSound();
}

export function playFailSound() {
  playBadDropOrFailSound();
}

export function playCoinSound() {
  if (tryPlayCustomSound('coin')) return;
  const ctx = getCtx();
  if (!ctx) return;
  [880, 1318.5].forEach((freq, idx) => {
    const start = ctx.currentTime + idx * 0.06;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.09 * globalVolume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.24);
  });
}
