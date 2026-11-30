import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronsUp,
  FastForward,
  HelpCircle,
  Lock,
  Search,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { InventoryItem, SkinDefinition } from '../types';
import {
  buildMysticRouletteStrip,
  calculateUpgradeChance,
  computeArrowPointerTargetRotation,
  formatWearRu,
  isRareSkinRarity,
  RARITY_META,
} from '../lib/gameRules';
import { UPGRADER_WHEEL_THEME } from '../config/upgraderTheme';
import { WeaponArtwork } from './WeaponArtwork';
import { useSoundEffects } from '../hooks/useSoundEffects';
import { BearCoinIcon } from './BrandAssets';

interface UpgraderViewProps {
  isAuthenticated: boolean;
  inventory: InventoryItem[];
  skins: SkinDefinition[];
  balance: number;
  levelLuckBonusPct: number;
  onSpinUpgradeApi: (params: {
    sourceInstanceId: string | null;
    balanceStake: number;
    targetSkinId?: string;
    mode?: 'classic' | 'mystic';
  }) => Promise<{
    mode?: 'classic' | 'mystic';
    chancePct: number;
    won: boolean;
    winningSectorEndDeg: number;
    landedDeg: number;
    wonItem: InventoryItem | null;
  }>;
  onCelebrate: (accentColor: string, epic?: boolean) => void;
  onRequireAuth: () => void;
}

interface SpinSnapshot {
  mode: 'classic' | 'mystic';
  chancePct: number;
  leftTab: 'inventory' | 'balance';
  sourceItem: InventoryItem | null;
  balanceStake: number;
  targetSkin: SkinDefinition | null;
  inputValue: number;
}

type MysticPhase = 'idle' | 'wheel' | 'locked' | 'roulette' | 'done';

const MULTIPLIERS = [1.75, 2, 3, 5, 10, 25];
const CHANCE_PRESETS = [30, 50, 75] as const;
const IDLE_NEEDLE_DEG = 180;
const MYSTIC_CARD_W = 104;
const MYSTIC_CARD_GAP = 8;
const MYSTIC_CARD_STEP = MYSTIC_CARD_W + MYSTIC_CARD_GAP;
const MYSTIC_LANDED_IDX = 28;
const MYSTIC_STRIP_LEN = 36;

function getChanceSubtitle(chancePct: number): string {
  if (chancePct <= 0) return 'Выберите скин';
  if (chancePct < 15) return 'Очень низкий шанс';
  if (chancePct < 35) return 'Неплохой шанс';
  if (chancePct < 58) return 'Средний шанс';
  return 'Высокий шанс';
}

export function UpgraderView({
  isAuthenticated,
  inventory,
  skins,
  balance,
  levelLuckBonusPct,
  onSpinUpgradeApi,
  onCelebrate,
  onRequireAuth,
}: UpgraderViewProps) {
  const uid = useId().replace(/:/g, '');
  const { soundEnabled, toggleSound, triggerSound } = useSoundEffects();
  const [leftTab, setLeftTab] = useState<'inventory' | 'balance'>('inventory');
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(
    inventory[0]?.instanceId ?? null
  );
  const [balanceStake, setBalanceStake] = useState<number>(250);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [activeMultiplier, setActiveMultiplier] = useState<number | null>(2);
  const [activeChancePreset, setActiveChancePreset] = useState<number | null>(null);
  const [isMysticMode, setIsMysticMode] = useState(false);
  const [fastMode, setFastMode] = useState(false);

  const [leftSearch, setLeftSearch] = useState('');
  const [leftMin, setLeftMin] = useState('');
  const [leftMax, setLeftMax] = useState('');

  const [rightSearch, setRightSearch] = useState('');
  const [rightMin, setRightMin] = useState('');
  const [rightMax, setRightMax] = useState('');

  const [isSpinning, setIsSpinning] = useState(false);
  const [needleDeg, setNeedleDeg] = useState(IDLE_NEEDLE_DEG);
  const [lastLandedDeg, setLastLandedDeg] = useState<number>(IDLE_NEEDLE_DEG);
  const [spinSnapshot, setSpinSnapshot] = useState<SpinSnapshot | null>(null);
  const [upgradeResult, setUpgradeResult] = useState<{
    mode: 'classic' | 'mystic';
    won: boolean;
    wonItem: InventoryItem | null;
    chancePct: number;
  } | null>(null);
  const [flashKey, setFlashKey] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Mystic mode runtime states
  const [mysticPhase, setMysticPhase] = useState<MysticPhase>('idle');
  const [mysticWheelPolarity, setMysticWheelPolarity] = useState<'win' | 'loss'>('win');
  const [mysticSignal, setMysticSignal] = useState<{ green: number; red: number }>({
    green: 0,
    red: 0,
  });
  const [mysticStrip, setMysticStrip] = useState<SkinDefinition[]>([]);
  const [mysticOffsetPx, setMysticOffsetPx] = useState<number>(0);

  const timersRef = useRef<number[]>([]);
  const rafSpinRef = useRef<number | null>(null);
  const mysticRafRef = useRef<number | null>(null);
  const mysticViewportRef = useRef<HTMLDivElement | null>(null);
  const targetDegRef = useRef<number>(IDLE_NEEDLE_DEG);
  const pendingResultRef = useRef<{
    mode: 'classic' | 'mystic';
    chancePct: number;
    won: boolean;
    winningSectorEndDeg: number;
    landedDeg: number;
    wonItem: InventoryItem | null;
    inputValue: number;
  } | null>(null);

  const clearSpinTimers = () => {
    if (rafSpinRef.current !== null) {
      window.cancelAnimationFrame(rafSpinRef.current);
      rafSpinRef.current = null;
    }
    if (mysticRafRef.current !== null) {
      window.cancelAnimationFrame(mysticRafRef.current);
      mysticRafRef.current = null;
    }
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearSpinTimers();
  }, []);

  // Reset upgrader selections cleanly when user logs out
  useEffect(() => {
    if (!isAuthenticated) {
      clearSpinTimers();
      pendingResultRef.current = null;
      setIsSpinning(false);
      setSpinSnapshot(null);
      setUpgradeResult(null);
      setSelectedSourceId(null);
      setSelectedTargetId(null);
      setIsMysticMode(false);
      setMysticPhase('idle');
      setMysticStrip([]);
      setNeedleDeg(IDLE_NEEDLE_DEG);
    } else if (!selectedSourceId && inventory[0] && !isSpinning && !upgradeResult) {
      setSelectedSourceId(inventory[0].instanceId);
    }
  }, [isAuthenticated, inventory, selectedSourceId, isSpinning, upgradeResult]);

  const selectedSource = useMemo(
    () => inventory.find((i) => i.instanceId === selectedSourceId) ?? null,
    [inventory, selectedSourceId]
  );

  const inputValue = !isAuthenticated
    ? 0
    : leftTab === 'inventory'
    ? selectedSource?.price ?? 0
    : Math.max(0, balanceStake);

  const pickMultiplier = (mult: number, overrideInput?: number) => {
    setIsMysticMode(false);
    setMysticPhase('idle');
    setMysticStrip([]);
    setActiveChancePreset(null);
    setActiveMultiplier(mult);
    const val = overrideInput ?? inputValue;
    if (val <= 0) return;
    const idealPrice = val * mult;
    const candidates = skins
      .filter((s) => s.basePrice >= val * 1.15)
      .sort((a, b) => Math.abs(a.basePrice - idealPrice) - Math.abs(b.basePrice - idealPrice));
    if (candidates[0]) {
      setSelectedTargetId(candidates[0].id);
    }
  };

  const pickChancePreset = (targetPct: number, overrideInput?: number) => {
    setIsMysticMode(false);
    setMysticPhase('idle');
    setMysticStrip([]);
    setActiveMultiplier(null);
    setActiveChancePreset(targetPct);
    const val = overrideInput ?? inputValue;
    if (val <= 0) return;
    const candidates = skins
      .filter((s) => s.basePrice > val * 1.05)
      .sort((a, b) => {
        const chA = calculateUpgradeChance(val, a.basePrice, levelLuckBonusPct);
        const chB = calculateUpgradeChance(val, b.basePrice, levelLuckBonusPct);
        return Math.abs(chA - targetPct) - Math.abs(chB - targetPct);
      });
    if (candidates[0]) {
      setSelectedTargetId(candidates[0].id);
    }
  };

  const selectedTarget = useMemo(() => {
    if (!isAuthenticated || isMysticMode) return null;
    if (selectedTargetId) {
      return skins.find((s) => s.id === selectedTargetId) ?? null;
    }
    if (inputValue > 0) {
      const ideal = inputValue * (activeMultiplier ?? 2);
      const sorted = [...skins]
        .filter((s) => s.basePrice > inputValue)
        .sort((a, b) => Math.abs(a.basePrice - ideal) - Math.abs(b.basePrice - ideal));
      return sorted[0] ?? null;
    }
    return null;
  }, [isAuthenticated, isMysticMode, skins, selectedTargetId, inputValue, activeMultiplier]);

  const chancePct = useMemo(() => {
    if (!isAuthenticated || isMysticMode || !selectedTarget || inputValue <= 0) return 0;
    return calculateUpgradeChance(inputValue, selectedTarget.basePrice, levelLuckBonusPct);
  }, [isAuthenticated, isMysticMode, inputValue, selectedTarget, levelLuckBonusPct]);

  const filteredInventory = useMemo(() => {
    if (!isAuthenticated) return [];
    const q = leftSearch.trim().toLowerCase();
    const min = leftMin ? Number(leftMin) : 0;
    const max = leftMax ? Number(leftMax) : Infinity;
    return inventory.filter((item) => {
      if (item.price < min || item.price > max) return false;
      if (q && !`${item.weapon} ${item.skinName}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [isAuthenticated, inventory, leftSearch, leftMin, leftMax]);

  const filteredTargets = useMemo(() => {
    if (!isAuthenticated) return [];
    const q = rightSearch.trim().toLowerCase();
    const min = rightMin ? Number(rightMin) : 0;
    const max = rightMax ? Number(rightMax) : Infinity;

    return [...skins]
      .filter((s) => {
        if (inputValue > 0 && s.basePrice <= inputValue * 1.05) return false;
        if (s.basePrice < min || s.basePrice > max) return false;
        if (q && !`${s.weapon} ${s.skinName}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (activeMultiplier && inputValue > 0) {
          const ideal = inputValue * activeMultiplier;
          return Math.abs(a.basePrice - ideal) - Math.abs(b.basePrice - ideal);
        }
        return a.basePrice - b.basePrice;
      });
  }, [isAuthenticated, skins, inputValue, rightSearch, rightMin, rightMax, activeMultiplier]);

  const finalizeClassicSpin = (res: {
    chancePct: number;
    won: boolean;
    winningSectorEndDeg: number;
    landedDeg: number;
    wonItem: InventoryItem | null;
  }) => {
    clearSpinTimers();
    pendingResultRef.current = null;
    setIsSpinning(false);

    if (res.won && res.wonItem) {
      const rareWin = isRareSkinRarity(res.wonItem.rarity);
      triggerSound('upgrade_win', { isRare: rareWin });
      onCelebrate(RARITY_META[res.wonItem.rarity].color, rareWin);
      setUpgradeResult({
        mode: 'classic',
        won: true,
        wonItem: res.wonItem,
        chancePct: res.chancePct,
      });
      setFlashKey((k) => k + 1);
      setSelectedSourceId(res.wonItem.instanceId);
    } else {
      triggerSound('upgrade_fail');
      setUpgradeResult({
        mode: 'classic',
        won: false,
        wonItem: null,
        chancePct: res.chancePct,
      });
      setFlashKey((k) => k + 1);
      if (leftTab === 'inventory') {
        setSelectedSourceId(null);
      }
    }
  };

  const finalizeMysticSpin = (res: {
    chancePct: number;
    won: boolean;
    wonItem: InventoryItem | null;
  }) => {
    clearSpinTimers();
    pendingResultRef.current = null;
    setIsSpinning(false);
    setMysticPhase('done');
    setMysticWheelPolarity(res.won ? 'win' : 'loss');
    setMysticSignal(res.won ? { green: 1, red: 0 } : { green: 0, red: 1 });

    if (res.won && res.wonItem) {
      const rareWin = isRareSkinRarity(res.wonItem.rarity);
      triggerSound('upgrade_win', { isRare: rareWin });
      onCelebrate(RARITY_META[res.wonItem.rarity].color, rareWin);
    } else {
      triggerSound('upgrade_fail');
    }

    setUpgradeResult({
      mode: 'mystic',
      won: res.won,
      wonItem: res.wonItem,
      chancePct: res.chancePct,
    });
    setFlashKey((k) => k + 1);

    if (res.wonItem && leftTab === 'inventory') {
      setSelectedSourceId(res.wonItem.instanceId);
    }
  };

  const launchMysticRightRoulette = (
    res: {
      mode: 'classic' | 'mystic';
      chancePct: number;
      won: boolean;
      winningSectorEndDeg: number;
      landedDeg: number;
      wonItem: InventoryItem | null;
      inputValue: number;
    },
    instantSpin: boolean
  ) => {
    if (!res.wonItem) {
      finalizeMysticSpin(res);
      return;
    }

    const strip = buildMysticRouletteStrip(
      skins,
      res.wonItem,
      res.won,
      res.inputValue,
      MYSTIC_STRIP_LEN,
      MYSTIC_LANDED_IDX
    );
    setMysticStrip(strip);
    setMysticPhase('roulette');
    setMysticOffsetPx(0);

    // Measure after DOM mounts the roulette viewport
    const startTimer = window.setTimeout(() => {
      const containerW = mysticViewportRef.current?.clientWidth || 300;
      const targetCenterX = MYSTIC_LANDED_IDX * MYSTIC_CARD_STEP + MYSTIC_CARD_W / 2;
      const finalOffset = -(targetCenterX - containerW / 2);
      const duration = instantSpin ? 460 : 2700;
      const startTime = performance.now();
      let lastCardSoundIdx = -1;

      const stepRoulette = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / duration);
        const eased = 1 - Math.pow(1 - progress, 3.2);
        const currentOffset = finalOffset * eased;
        setMysticOffsetPx(currentOffset);

        const cardIndexUnderPin = Math.floor((Math.abs(currentOffset) + containerW / 2) / MYSTIC_CARD_STEP);
        if (cardIndexUnderPin !== lastCardSoundIdx) {
          lastCardSoundIdx = cardIndexUnderPin;
          triggerSound('case_tick', { pitch: Math.round(760 - progress * 240) });
        }

        if (progress < 1) {
          mysticRafRef.current = window.requestAnimationFrame(stepRoulette);
        } else {
          mysticRafRef.current = null;
          setMysticOffsetPx(finalOffset);
          finalizeMysticSpin(res);
        }
      };

      mysticRafRef.current = window.requestAnimationFrame(stepRoulette);
    }, 30);
    timersRef.current.push(startTimer);
  };

  const handleUpgrade = async () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (inputValue <= 0 || isSpinning) return;
    if (!isMysticMode && !selectedTarget) return;

    const mode: 'classic' | 'mystic' = isMysticMode ? 'mystic' : 'classic';
    const snapshotInput = inputValue;

    const snapshot: SpinSnapshot = {
      mode,
      chancePct: mode === 'mystic' ? 42 : chancePct,
      leftTab,
      sourceItem: leftTab === 'inventory' ? selectedSource : null,
      balanceStake: leftTab === 'balance' ? balanceStake : 0,
      targetSkin: mode === 'mystic' ? null : selectedTarget,
      inputValue: snapshotInput,
    };

    clearSpinTimers();
    setErrorMsg(null);
    setUpgradeResult(null);
    setMysticStrip([]);
    setMysticOffsetPx(0);
    setSpinSnapshot(snapshot);
    setIsSpinning(true);
    if (mode === 'mystic') {
      setMysticPhase('wheel');
      setMysticSignal({ green: 0, red: 0 });
    }
    triggerSound('upgrade_start');

    try {
      const apiRes = await onSpinUpgradeApi({
        sourceInstanceId: leftTab === 'inventory' ? selectedSource?.instanceId ?? null : null,
        balanceStake: leftTab === 'balance' ? balanceStake : 0,
        targetSkinId: mode === 'classic' ? selectedTarget?.id : undefined,
        mode,
      });

      const resolved = {
        mode,
        chancePct: apiRes.chancePct,
        won: apiRes.won,
        winningSectorEndDeg: apiRes.winningSectorEndDeg,
        landedDeg: apiRes.landedDeg,
        wonItem: apiRes.wonItem,
        inputValue: snapshotInput,
      };
      pendingResultRef.current = resolved;

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const instantSpin = fastMode || prefersReducedMotion;

      if (mode === 'mystic') {
        // Phase 1: Cinematic sine-wave fade-in & fade-out green ↔ red swells, landing on final polarity peak
        const flashDuration = instantSpin ? 460 : 2750;
        const totalTheta = instantSpin
          ? apiRes.won
            ? 2.5 * Math.PI
            : 1.5 * Math.PI
          : apiRes.won
          ? 4.5 * Math.PI
          : 5.5 * Math.PI;
        const startTime = performance.now();
        let lastHalfCycle = -1;

        const stepMysticFlash = (now: number) => {
          const elapsed = now - startTime;
          const progress = Math.min(1, elapsed / flashDuration);
          const eased = 1 - Math.pow(1 - progress, 2.2);
          const theta = totalTheta * eased;
          const s = Math.sin(theta);

          const greenAlpha = s > 0 ? Math.pow(s, 1.35) : 0;
          const redAlpha = s < 0 ? Math.pow(-s, 1.35) : 0;
          setMysticSignal({ green: greenAlpha, red: redAlpha });

          const halfCycle = Math.floor(theta / Math.PI);
          if (halfCycle !== lastHalfCycle) {
            lastHalfCycle = halfCycle;
            const risingGreen = halfCycle % 2 === 0;
            setMysticWheelPolarity(risingGreen ? 'win' : 'loss');
            triggerSound('case_tick', { pitch: risingGreen ? 820 : 560 });
          }

          if (progress < 1) {
            rafSpinRef.current = window.requestAnimationFrame(stepMysticFlash);
          } else {
            rafSpinRef.current = null;
            const finalPol: 'win' | 'loss' = resolved.won ? 'win' : 'loss';
            setMysticWheelPolarity(finalPol);
            setMysticSignal(resolved.won ? { green: 1, red: 0 } : { green: 0, red: 1 });
            setMysticPhase('locked');
            setFlashKey((k) => k + 1);
            triggerSound('case_tick', { pitch: resolved.won ? 980 : 420 });

            // Pause briefly on locked glowing Green/Red ring, then launch Right-Panel Roulette
            const phase2Delay = window.setTimeout(() => {
              if (pendingResultRef.current) {
                launchMysticRightRoulette(pendingResultRef.current, instantSpin);
              }
            }, instantSpin ? 150 : 520);
            timersRef.current.push(phase2Delay);
          }
        };

        rafSpinRef.current = window.requestAnimationFrame(stepMysticFlash);
        return;
      }

      // Classic Wheel Spin
      setSpinSnapshot((prev) => (prev ? { ...prev, chancePct: apiRes.chancePct } : prev));
      setLastLandedDeg(apiRes.landedDeg);

      const extraTurns = instantSpin ? 2 : 7;
      const startDeg = needleDeg;
      const targetArrowDeg = computeArrowPointerTargetRotation(
        startDeg,
        apiRes.landedDeg,
        extraTurns
      );
      targetDegRef.current = targetArrowDeg;

      const duration = instantSpin ? 520 : 4800;
      const startTime = performance.now();
      let lastTickSeg = Math.floor(startDeg / 10);
      let lastTickSoundAt = 0;

      const stepFrame = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / duration);
        const eased = 1 - Math.pow(1 - progress, 4.15);
        const curDeg = startDeg + (targetArrowDeg - startDeg) * eased;
        setNeedleDeg(curDeg);

        const curTickSeg = Math.floor(curDeg / 10);
        if (curTickSeg > lastTickSeg) {
          lastTickSeg = curTickSeg;
          if (now - lastTickSoundAt >= 40) {
            lastTickSoundAt = now;
            triggerSound('case_tick', { pitch: Math.round(700 - progress * 220) });
          }
        }

        if (progress < 1) {
          rafSpinRef.current = window.requestAnimationFrame(stepFrame);
        } else {
          rafSpinRef.current = null;
          setNeedleDeg(targetArrowDeg);
          if (pendingResultRef.current) {
            finalizeClassicSpin(pendingResultRef.current);
          }
        }
      };

      rafSpinRef.current = window.requestAnimationFrame(stepFrame);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ошибка апгрейда');
      setIsSpinning(false);
      setSpinSnapshot(null);
      setMysticPhase('idle');
      pendingResultRef.current = null;
    }
  };

  const handleSkipSpin = () => {
    if (!isSpinning || !pendingResultRef.current) return;
    const pending = pendingResultRef.current;
    setNeedleDeg(targetDegRef.current);
    if (pending.mode === 'mystic') {
      if (pending.wonItem) {
        const strip = buildMysticRouletteStrip(
          skins,
          pending.wonItem,
          pending.won,
          pending.inputValue,
          MYSTIC_STRIP_LEN,
          MYSTIC_LANDED_IDX
        );
        setMysticStrip(strip);
      }
      finalizeMysticSpin(pending);
    } else {
      finalizeClassicSpin(pending);
    }
  };

  const handleChainUpgrade = () => {
    if (!upgradeResult?.wonItem) return;
    const won = upgradeResult.wonItem;
    setLeftTab('inventory');
    setSelectedSourceId(won.instanceId);
    setSpinSnapshot(null);
    setUpgradeResult(null);
    setMysticPhase(isMysticMode ? 'idle' : 'idle');
    setMysticStrip([]);
    setNeedleDeg(IDLE_NEEDLE_DEG);
    if (!isMysticMode) {
      pickMultiplier(activeMultiplier ?? 2, won.price);
    }
  };

  const handleClaimUpgradeSkin = () => {
    setSpinSnapshot(null);
    setUpgradeResult(null);
    setMysticPhase('idle');
    setMysticStrip([]);
    setSelectedSourceId(null);
    if (!isMysticMode) {
      setSelectedTargetId(null);
    }
    setNeedleDeg(IDLE_NEEDLE_DEG);
  };

  const handleToggleMystic = () => {
    if (isSpinning) return;
    triggerSound('pick_up');
    setSpinSnapshot(null);
    setUpgradeResult(null);
    setMysticStrip([]);
    setMysticPhase('idle');
    setNeedleDeg(IDLE_NEEDLE_DEG);
    setIsMysticMode((prev) => {
      const next = !prev;
      if (next) {
        setActiveMultiplier(null);
        setActiveChancePreset(null);
      }
      return next;
    });
  };

  // Displayed Left/Right Cards stay locked to spinSnapshot while spinning/showing result
  const activeMode: 'classic' | 'mystic' = spinSnapshot
    ? spinSnapshot.mode
    : upgradeResult
    ? upgradeResult.mode
    : isMysticMode
    ? 'mystic'
    : 'classic';
  const isMysticVisual = activeMode === 'mystic';
  const activeLeftTab = spinSnapshot ? spinSnapshot.leftTab : leftTab;
  const shownSource = spinSnapshot ? spinSnapshot.sourceItem : selectedSource;
  const shownBalanceStake = spinSnapshot ? spinSnapshot.balanceStake : balanceStake;
  const shownTarget = spinSnapshot ? spinSnapshot.targetSkin : selectedTarget;
  const shownInputVal = spinSnapshot ? spinSnapshot.inputValue : inputValue;

  // Stationary Wheel Geometry (150, 150 center, R=106 track)
  const wheelArcRadius = 106;
  const circumference = 2 * Math.PI * wheelArcRadius;
  const displayChance = upgradeResult?.chancePct ?? spinSnapshot?.chancePct ?? chancePct;
  const spanDeg = (displayChance / 100) * 360;
  const halfSpanDeg = spanDeg / 2;
  const winStroke = (displayChance / 100) * circumference;
  const arcStartRotate = 90 - halfSpanDeg;

  const activeMultDisplay =
    !isMysticVisual && shownSource && shownTarget
      ? (shownTarget.basePrice / Math.max(1, shownSource.price)).toFixed(2)
      : !isMysticVisual && activeLeftTab === 'balance' && shownBalanceStake > 0 && shownTarget
      ? (shownTarget.basePrice / Math.max(1, shownBalanceStake)).toFixed(2)
      : null;

  const activeMysticColor =
    mysticWheelPolarity === 'win'
      ? UPGRADER_WHEEL_THEME.mysticWinColor
      : UPGRADER_WHEEL_THEME.mysticLossColor;

  const canLaunchUpgrade = isMysticMode ? inputValue > 0 : chancePct > 0 && Boolean(selectedTarget);

  return (
    <div className="p-4 md:p-5 pb-20 md:pb-8 max-w-[1160px] mx-auto space-y-4 relative z-10">
      {/* Main Frosted Glass Upgrader Arena */}
      <section className="rounded-[4px] border border-white/[0.08] bg-[#21252d]/65 backdrop-blur-xl shadow-[0_32px_80px_-24px_rgba(0,0,0,0.92)] p-3 md:p-4 relative overflow-hidden">
        {/* Top-Left Fast Mode (Lightning) & Sound Toggle Buttons */}
        <div className="flex items-center gap-1.5 mb-2.5 relative z-20">
          <button
            type="button"
            onClick={() => setFastMode((v) => !v)}
            aria-label="Быстрый режим апгрейда"
            aria-pressed={fastMode}
            title={fastMode ? 'Быстрый режим (Молния): ВКЛ' : 'Быстрый режим (Молния): ВЫКЛ'}
            className={`bb-tactile w-8 h-8 rounded-[3px] border flex items-center justify-center cursor-pointer ${
              fastMode
                ? 'bg-gradient-to-b from-[#f59e0b] to-[#d97706] border-[#fde68a]/65 text-slate-950 shadow-[0_0_14px_rgba(245,158,11,0.55)]'
                : 'bg-[#2a2f39]/90 border-white/[0.08] text-slate-400 hover:text-white hover:border-white/20'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? 'Выключить звук' : 'Включить звук'}
            aria-pressed={soundEnabled}
            title={soundEnabled ? 'Звук включён' : 'Звук выключен'}
            className={`bb-tactile w-8 h-8 rounded-[3px] border flex items-center justify-center cursor-pointer ${
              soundEnabled
                ? 'bg-gradient-to-b from-[#336a8a] to-[#244c64] border-sky-300/35 text-sky-100 shadow-[0_0_12px_rgba(56,189,248,0.28)]'
                : 'bg-[#2a2f39]/90 border-white/[0.08] text-slate-400 hover:text-white hover:border-white/20'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* 3-Column Arena Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_348px_minmax(0,1fr)] gap-4 items-stretch relative z-10">
          {/* LEFT COLUMN: Source Panel + Bottom "Добавить баланс" Bar */}
          <div className="flex flex-col gap-2.5 min-w-0">
            <div className="bb-upgrader-panel rounded-[3px] flex-1 min-h-[304px] flex flex-col overflow-hidden">
              <div className="px-4 py-2.5 bg-[#1b1f26]/85 border-b border-white/[0.07] text-xs font-semibold text-slate-300">
                Выберите предметы и баланс для использования
              </div>

              <div className="bb-plus-mesh flex-1 p-4 flex flex-col justify-between relative">
                {!isAuthenticated ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center">
                    <span className="text-xs font-medium text-slate-400">
                      Выбранные предметы появятся здесь
                    </span>
                  </div>
                ) : activeLeftTab === 'inventory' ? (
                  shownSource ? (
                    <>
                      <div
                        className="pointer-events-none absolute inset-0 opacity-28"
                        style={{
                          background: `radial-gradient(circle at 50% 48%, ${RARITY_META[shownSource.rarity].color}55 0%, transparent 66%)`,
                        }}
                      />
                      <div className="flex items-center justify-between relative z-10">
                        <div className="font-mono-num text-xs font-bold text-white inline-flex items-center gap-1">
                          <span>{shownSource.price.toLocaleString('ru-RU')}</span>
                          <BearCoinIcon className="w-3.5 h-3.5" />
                        </div>
                        <button
                          type="button"
                          disabled={isSpinning}
                          onClick={() => {
                            setSelectedSourceId(null);
                            setSpinSnapshot(null);
                            setUpgradeResult(null);
                            setMysticPhase('idle');
                            setMysticStrip([]);
                            setNeedleDeg(IDLE_NEEDLE_DEG);
                          }}
                          aria-label="Убрать выбранный скин"
                          className="p-1 rounded-[2px] text-slate-400 hover:text-white hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-col items-center justify-center text-center relative z-10 my-auto">
                        <div className="w-44 h-28 mb-2">
                          <WeaponArtwork
                            imageUrl={shownSource.imageUrl}
                            weapon={shownSource.weapon}
                            skinName={shownSource.skinName}
                            category={shownSource.category}
                            rarity={shownSource.rarity}
                            accentColor={shownSource.accentColor}
                            secondaryColor={shownSource.secondaryColor}
                          />
                        </div>
                        <div className="text-[11px] text-slate-300/80 leading-tight">
                          {shownSource.weapon}
                        </div>
                        <div className="text-sm font-bold text-white truncate max-w-full mt-0.5">
                          {shownSource.skinName} [{formatWearRu(shownSource.wear)}]
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] relative z-10 text-xs">
                        <span className="text-slate-400">Итого</span>
                        <span className="font-mono-num font-bold text-[#34d399] inline-flex items-center gap-1">
                          <span>{shownSource.price.toLocaleString('ru-RU')}</span>
                          <BearCoinIcon className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-center">
                      <span className="text-xs font-medium text-slate-400">
                        Выбранные предметы появятся здесь
                      </span>
                    </div>
                  )
                ) : (
                  <div className="flex-1 flex flex-col justify-between relative z-10">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-200">Ставка балансом</span>
                      <button
                        type="button"
                        disabled={isSpinning}
                        onClick={() => {
                          setLeftTab('inventory');
                          setSpinSnapshot(null);
                          setUpgradeResult(null);
                          setMysticPhase('idle');
                          setMysticStrip([]);
                          setNeedleDeg(IDLE_NEEDLE_DEG);
                        }}
                        className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                      >
                        Сбросить
                      </button>
                    </div>
                    <div className="flex flex-col items-center justify-center my-auto space-y-2">
                      <div className="inline-flex items-center gap-2 font-mono-num text-3xl font-extrabold text-white">
                        <span>{shownBalanceStake.toLocaleString('ru-RU')}</span>
                        <BearCoinIcon className="w-6 h-6" />
                      </div>
                      <span className="text-[11px] text-slate-400">
                        Регулируйте сумму ползунком ниже
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-xs">
                      <span className="text-slate-400">Итого</span>
                      <span className="font-mono-num font-bold text-[#34d399] inline-flex items-center gap-1">
                        <span>{shownBalanceStake.toLocaleString('ru-RU')}</span>
                        <BearCoinIcon className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Attached Bar: "Добавить баланс" + Slider + Max */}
            <div className="bb-upgrader-panel rounded-[3px] px-3 py-2.5 flex items-center gap-2.5 min-w-0">
              <div className="flex items-center gap-1.5 shrink-0">
                <BearCoinIcon className="w-4 h-4 shrink-0" />
                <span className="text-[11px] font-semibold text-slate-200 whitespace-nowrap">
                  Добавить баланс
                </span>
              </div>

              <div className="flex-1 flex flex-col gap-1 min-w-0">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num">
                  <span className="inline-flex items-center gap-1 font-bold text-white whitespace-nowrap">
                    <BearCoinIcon className="w-3 h-3 shrink-0" />
                    <span>
                      {isAuthenticated
                        ? (activeLeftTab === 'balance' ? shownBalanceStake : 0).toLocaleString('ru-RU')
                        : 0}
                    </span>
                  </span>
                  <span className="text-slate-400 inline-flex items-center gap-1 whitespace-nowrap">
                    <span>Макс.</span>
                    <BearCoinIcon className="w-3 h-3 shrink-0" />
                    <span>{isAuthenticated ? Math.floor(balance).toLocaleString('ru-RU') : 0}</span>
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={isAuthenticated ? Math.max(100, Math.floor(balance)) : 0}
                  step={10}
                  disabled={!isAuthenticated || isSpinning}
                  value={
                    isAuthenticated
                      ? activeLeftTab === 'balance'
                        ? Math.min(shownBalanceStake, Math.max(100, Math.floor(balance)))
                        : 0
                      : 0
                  }
                  onChange={(e) => {
                    const nextVal = Number(e.target.value);
                    setSpinSnapshot(null);
                    setUpgradeResult(null);
                    setMysticPhase('idle');
                    setMysticStrip([]);
                    setNeedleDeg(IDLE_NEEDLE_DEG);
                    if (nextVal > 0) {
                      setLeftTab('balance');
                      setBalanceStake(nextVal);
                    } else {
                      setLeftTab('inventory');
                      setBalanceStake(0);
                    }
                  }}
                  aria-label="Сумма ставки с баланса"
                  style={{ accentColor: UPGRADER_WHEEL_THEME.actionButtonFrom }}
                  className="w-full h-1.5 rounded-full cursor-pointer disabled:opacity-45"
                />
              </div>
            </div>
          </div>

          {/* CENTER COLUMN: Animated Brand Crest + Stationary Dial with Rotating Arrow + АПГРЕЙД CTA */}
          <div className="flex flex-col items-center justify-between gap-2.5">
            {/* Top Animated BROWNBEAR Dot-Matrix Plaque with Sliding Perimeter Tracer Lines */}
            <div
              data-testid="upgrader-brand-crest"
              className="bb-crest-plaque w-full max-w-[320px] h-[54px] mx-auto rounded-[3px] flex items-center justify-center overflow-hidden select-none"
            >
              <div aria-hidden="true" className="bb-crest-dotgrid absolute inset-1 pointer-events-none" />
              <svg
                viewBox="0 0 320 54"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full"
              >
                <defs>
                  <filter id={`crestGlow_${uid}`} x="-20%" y="-20%" width="140%" height="140%">
                    <feDropShadow dx="0" dy="0" stdDeviation="2.2" floodColor="#ffffff" floodOpacity="0.85" />
                  </filter>
                </defs>
                {/* Faint Base Frame */}
                <rect
                  x="1"
                  y="1"
                  width="318"
                  height="52"
                  rx="2"
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="1"
                />
                {/* Soft Secondary Trail */}
                <rect
                  x="1"
                  y="1"
                  width="318"
                  height="52"
                  rx="2"
                  fill="none"
                  stroke="rgba(255,255,255,0.45)"
                  strokeWidth="1.2"
                  className="bb-crest-tracer-soft"
                />
                {/* Bright Crisp Corner/Edge Tracer Segment */}
                <rect
                  x="1"
                  y="1"
                  width="318"
                  height="52"
                  rx="2"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="1.8"
                  strokeLinecap="square"
                  filter={`url(#crestGlow_${uid})`}
                  className="bb-crest-tracer"
                />
              </svg>

              <div className="relative z-10 flex items-center gap-2.5 px-4">
                <svg viewBox="0 0 36 36" className="w-5 h-5 shrink-0" aria-hidden="true">
                  <polygon
                    points="18,2 32,10 32,26 18,34 4,26 4,10"
                    fill="#161920"
                    stroke={UPGRADER_WHEEL_THEME.emblemPrimaryColor}
                    strokeWidth="2.4"
                  />
                  <path
                    d="M11 14 L14 10 L18 13 L22 10 L25 14 L23 23 L18 26 L13 23 Z"
                    fill="#ffffff"
                  />
                  <circle cx="15" cy="17" r="1.4" fill="#161920" />
                  <circle cx="21" cy="17" r="1.4" fill="#161920" />
                </svg>
                <span className="font-display text-[19px] font-black italic tracking-[0.18em] text-white uppercase drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                  BROWN
                  <span style={{ color: UPGRADER_WHEEL_THEME.emblemPrimaryColor }}>BEAR</span>
                </span>
              </div>
            </div>

            {/* Stationary Wheel + Rotating Arrow Pointer */}
            <div
              data-testid="upgrade-wheel"
              data-mode={activeMode}
              data-mystic-phase={isMysticVisual ? mysticPhase : 'none'}
              data-result={upgradeResult ? (upgradeResult.won ? 'win' : 'loss') : 'idle'}
              data-flash-key={flashKey}
              className="relative w-[290px] h-[290px] sm:w-[316px] sm:h-[316px] flex items-center justify-center select-none"
            >
              <svg viewBox="0 0 300 300" className="w-full h-full">
                <defs>
                  <linearGradient id={`winArcGrad_${uid}`} x1="0%" y1="100%" x2="100%" y2="0%">
                    {UPGRADER_WHEEL_THEME.winArcStops.map(([offset, color]) => (
                      <stop key={offset} offset={offset} stopColor={color} />
                    ))}
                  </linearGradient>
                  <radialGradient id={`hubCoreGrad_${uid}`} cx="50%" cy="32%" r="68%">
                    <stop
                      offset="0%"
                      stopColor={
                        !isMysticVisual && upgradeResult?.won
                          ? '#163b2a'
                          : !isMysticVisual && upgradeResult && !upgradeResult.won
                          ? '#41181e'
                          : '#242934'
                      }
                    />
                    <stop offset="100%" stopColor="#13161c" />
                  </radialGradient>
                  <radialGradient id={`hubMysticGreen_${uid}`} cx="50%" cy="35%" r="68%">
                    <stop offset="0%" stopColor="#16a34a" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#13161c" stopOpacity="0" />
                  </radialGradient>
                  <radialGradient id={`hubMysticRed_${uid}`} cx="50%" cy="35%" r="68%">
                    <stop offset="0%" stopColor="#dc2626" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#13161c" stopOpacity="0" />
                  </radialGradient>
                  <filter id={`arcGlow_${uid}`} x="-25%" y="-25%" width="150%" height="150%">
                    <feDropShadow
                      dx="0"
                      dy="0"
                      stdDeviation="5.5"
                      floodColor={
                        isMysticVisual ? activeMysticColor : UPGRADER_WHEEL_THEME.winGlowColor
                      }
                      floodOpacity="0.72"
                    />
                  </filter>
                </defs>

                {/* 48 Stationary Outer Perimeter Precision Ticks */}
                {Array.from({ length: 48 }).map((_, idx) => {
                  const angle = (idx / 48) * Math.PI * 2 - Math.PI / 2;
                  const isCardinal = idx % 12 === 0;
                  const r1 = 132;
                  const r2 = isCardinal ? 147 : 142;
                  return (
                    <line
                      key={`outer_tick_${idx}`}
                      x1={150 + Math.cos(angle) * r1}
                      y1={150 + Math.sin(angle) * r1}
                      x2={150 + Math.cos(angle) * r2}
                      y2={150 + Math.sin(angle) * r2}
                      stroke={isCardinal ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.2)'}
                      strokeWidth={isCardinal ? 2 : 1.15}
                      strokeLinecap="round"
                    />
                  );
                })}

                {/* Outer Hairline Framing Ring */}
                <circle
                  cx="150"
                  cy="150"
                  r="131"
                  fill="none"
                  stroke="rgba(255,255,255,0.1)"
                  strokeWidth="1.2"
                />

                {/* Stationary Dark Charcoal Circular Track */}
                <circle
                  cx="150"
                  cy="150"
                  r={wheelArcRadius}
                  fill="#161920"
                  stroke="#212630"
                  strokeWidth="32"
                />

                {isMysticVisual ? (
                  /* MYSTIC MODE: Dual Cinematic Breathing Full-360° Layers (Green & Red smoothly fade in & out) */
                  <g data-testid="mystic-wheel-arcs" data-polarity={mysticWheelPolarity}>
                    <defs>
                      <filter id={`mysticGreenGlow_${uid}`} x="-30%" y="-30%" width="160%" height="160%">
                        <feDropShadow
                          dx="0"
                          dy="0"
                          stdDeviation="6"
                          floodColor={UPGRADER_WHEEL_THEME.mysticWinColor}
                          floodOpacity="0.82"
                        />
                      </filter>
                      <filter id={`mysticRedGlow_${uid}`} x="-30%" y="-30%" width="160%" height="160%">
                        <feDropShadow
                          dx="0"
                          dy="0"
                          stdDeviation="6"
                          floodColor={UPGRADER_WHEEL_THEME.mysticLossColor}
                          floodOpacity="0.82"
                        />
                      </filter>
                    </defs>

                    {/* GREEN FULL-CIRCLE LAYER */}
                    <g
                      className={mysticPhase === 'idle' && !upgradeResult ? 'bb-mystic-cinema-green' : undefined}
                      style={
                        mysticPhase === 'idle' && !upgradeResult
                          ? undefined
                          : {
                              opacity: mysticPhase === 'wheel' ? mysticSignal.green : mysticWheelPolarity === 'win' ? 1 : 0,
                              transition: mysticPhase === 'wheel' ? 'none' : 'opacity 320ms ease',
                            }
                      }
                    >
                      <circle
                        cx="150"
                        cy="150"
                        r={wheelArcRadius}
                        fill="none"
                        stroke={UPGRADER_WHEEL_THEME.mysticWinColor}
                        strokeWidth="36"
                        strokeOpacity="0.28"
                      />
                      <circle
                        cx="150"
                        cy="150"
                        r={wheelArcRadius}
                        fill="none"
                        stroke={UPGRADER_WHEEL_THEME.mysticWinColor}
                        strokeWidth="29"
                        strokeOpacity="0.95"
                        filter={`url(#mysticGreenGlow_${uid})`}
                      />
                      <circle
                        cx="150"
                        cy="150"
                        r={120.5}
                        fill="none"
                        stroke={UPGRADER_WHEEL_THEME.mysticWinColor}
                        strokeWidth="2"
                        strokeOpacity="0.9"
                      />
                      <circle
                        cx="150"
                        cy="150"
                        r="131"
                        fill="none"
                        stroke={UPGRADER_WHEEL_THEME.mysticWinColor}
                        strokeWidth="1.4"
                        strokeOpacity="0.45"
                      />
                    </g>

                    {/* RED FULL-CIRCLE LAYER */}
                    <g
                      className={mysticPhase === 'idle' && !upgradeResult ? 'bb-mystic-cinema-red' : undefined}
                      style={
                        mysticPhase === 'idle' && !upgradeResult
                          ? undefined
                          : {
                              opacity: mysticPhase === 'wheel' ? mysticSignal.red : mysticWheelPolarity === 'loss' ? 1 : 0,
                              transition: mysticPhase === 'wheel' ? 'none' : 'opacity 320ms ease',
                            }
                      }
                    >
                      <circle
                        cx="150"
                        cy="150"
                        r={wheelArcRadius}
                        fill="none"
                        stroke={UPGRADER_WHEEL_THEME.mysticLossColor}
                        strokeWidth="36"
                        strokeOpacity="0.28"
                      />
                      <circle
                        cx="150"
                        cy="150"
                        r={wheelArcRadius}
                        fill="none"
                        stroke={UPGRADER_WHEEL_THEME.mysticLossColor}
                        strokeWidth="29"
                        strokeOpacity="0.95"
                        filter={`url(#mysticRedGlow_${uid})`}
                      />
                      <circle
                        cx="150"
                        cy="150"
                        r={120.5}
                        fill="none"
                        stroke={UPGRADER_WHEEL_THEME.mysticLossColor}
                        strokeWidth="2"
                        strokeOpacity="0.9"
                      />
                      <circle
                        cx="150"
                        cy="150"
                        r="131"
                        fill="none"
                        stroke={UPGRADER_WHEEL_THEME.mysticLossColor}
                        strokeWidth="1.4"
                        strokeOpacity="0.45"
                      />
                    </g>
                  </g>
                ) : (
                  /* CLASSIC MODE: Configurable Luminous Winning Arc */
                  displayChance > 0 && (
                    <g
                      data-testid="upgrade-win-arc"
                      data-chance={displayChance.toFixed(2)}
                      style={{
                        transform: `rotate(${arcStartRotate}deg)`,
                        transformOrigin: '150px 150px',
                        transition: isSpinning
                          ? 'none'
                          : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    >
                      <circle
                        cx="150"
                        cy="150"
                        r={wheelArcRadius}
                        fill="none"
                        stroke={UPGRADER_WHEEL_THEME.winGlowColor}
                        strokeWidth="36"
                        strokeOpacity="0.28"
                        strokeDasharray={`${winStroke} ${circumference}`}
                        style={{
                          transition: 'stroke-dasharray 420ms cubic-bezier(0.22, 1, 0.36, 1)',
                        }}
                      />
                      <circle
                        cx="150"
                        cy="150"
                        r={wheelArcRadius}
                        fill="none"
                        stroke={`url(#winArcGrad_${uid})`}
                        strokeWidth="29"
                        strokeDasharray={`${winStroke} ${circumference}`}
                        filter={`url(#arcGlow_${uid})`}
                        style={{
                          transition: 'stroke-dasharray 420ms cubic-bezier(0.22, 1, 0.36, 1)',
                        }}
                      />
                      <circle
                        cx="150"
                        cy="150"
                        r={120.5}
                        fill="none"
                        stroke={UPGRADER_WHEEL_THEME.winEdgeColor}
                        strokeWidth="2"
                        strokeOpacity="0.82"
                        strokeDasharray={`${(displayChance / 100) * (2 * Math.PI * 120.5)} ${2 * Math.PI * 120.5}`}
                        style={{
                          transition: 'stroke-dasharray 420ms cubic-bezier(0.22, 1, 0.36, 1)',
                        }}
                      />
                    </g>
                  )
                )}

                {/* Classic Mode Percentage Track Labels (Hidden cleanly in Mystic Mode) */}
                {!isMysticVisual && (
                  <>
                    <text
                      x="150"
                      y="39"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="rgba(226,232,240,0.68)"
                      fontSize="8.5"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      100%
                    </text>
                    <text
                      x="39"
                      y="150"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="rgba(226,232,240,0.68)"
                      fontSize="8.5"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      50%
                    </text>
                    <text
                      x="261"
                      y="150"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="rgba(226,232,240,0.68)"
                      fontSize="8.5"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      50%
                    </text>
                    <text
                      x="150"
                      y="261"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill={UPGRADER_WHEEL_THEME.zeroLabelColor}
                      fontSize="8.5"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      0%
                    </text>
                  </>
                )}

                {/* Inner Dark Hub Circle */}
                <circle
                  cx="150"
                  cy="150"
                  r="88"
                  fill={`url(#hubCoreGrad_${uid})`}
                  stroke={
                    upgradeResult?.won
                      ? 'rgba(132,204,22,0.85)'
                      : upgradeResult && !upgradeResult.won
                      ? 'rgba(239,68,68,0.78)'
                      : 'rgba(255,255,255,0.12)'
                  }
                  strokeWidth="2"
                />

                {/* Cinematic Breathing Hub Border & Inner Aura in Mystic Mode */}
                {isMysticVisual && (
                  <>
                    <circle
                      cx="150"
                      cy="150"
                      r="88"
                      fill={`url(#hubMysticGreen_${uid})`}
                      stroke={UPGRADER_WHEEL_THEME.mysticWinColor}
                      strokeWidth="2.4"
                      className={mysticPhase === 'idle' && !upgradeResult ? 'bb-mystic-cinema-green' : undefined}
                      style={
                        mysticPhase === 'idle' && !upgradeResult
                          ? undefined
                          : {
                              opacity: mysticPhase === 'wheel' ? mysticSignal.green : mysticWheelPolarity === 'win' ? 1 : 0,
                              transition: mysticPhase === 'wheel' ? 'none' : 'opacity 320ms ease',
                            }
                      }
                    />
                    <circle
                      cx="150"
                      cy="150"
                      r="88"
                      fill={`url(#hubMysticRed_${uid})`}
                      stroke={UPGRADER_WHEEL_THEME.mysticLossColor}
                      strokeWidth="2.4"
                      className={mysticPhase === 'idle' && !upgradeResult ? 'bb-mystic-cinema-red' : undefined}
                      style={
                        mysticPhase === 'idle' && !upgradeResult
                          ? undefined
                          : {
                              opacity: mysticPhase === 'wheel' ? mysticSignal.red : mysticWheelPolarity === 'loss' ? 1 : 0,
                              transition: mysticPhase === 'wheel' ? 'none' : 'opacity 320ms ease',
                            }
                      }
                    />
                  </>
                )}

                {/* 72 Fine Micro-Compass Ticks Inside Hub Perimeter */}
                {Array.from({ length: 72 }).map((_, idx) => {
                  const angle = (idx / 72) * Math.PI * 2 - Math.PI / 2;
                  const inner = idx % 6 === 0 ? 74 : 77;
                  const outer = 81;
                  return (
                    <line
                      key={`hub_tick_${idx}`}
                      x1={150 + Math.cos(angle) * inner}
                      y1={150 + Math.sin(angle) * inner}
                      x2={150 + Math.cos(angle) * outer}
                      y2={150 + Math.sin(angle) * outer}
                      stroke="rgba(255,255,255,0.14)"
                      strokeWidth={idx % 6 === 0 ? 1.2 : 0.75}
                    />
                  );
                })}

                {/* Glowing Hexagonal BROWNBEAR Emblem Watermark Behind Text */}
                <g opacity="0.48" transform="translate(150 150)">
                  <polygon
                    points="0,-58 50,-29 50,29 0,58 -50,29 -50,-29"
                    fill="none"
                    stroke={
                      isMysticVisual
                        ? mysticPhase === 'idle' || mysticPhase === 'wheel'
                          ? 'rgba(255,255,255,0.35)'
                          : activeMysticColor
                        : UPGRADER_WHEEL_THEME.emblemSecondaryColor
                    }
                    strokeWidth="2.5"
                  />
                  <polygon
                    points="0,-49 42,-24.5 42,24.5 0,49 -42,24.5 -42,-24.5"
                    fill="rgba(255,255,255,0.04)"
                    stroke={
                      isMysticVisual
                        ? mysticPhase === 'idle' || mysticPhase === 'wheel'
                          ? 'rgba(255,255,255,0.22)'
                          : activeMysticColor
                        : UPGRADER_WHEEL_THEME.emblemPrimaryColor
                    }
                    strokeWidth="1.2"
                    strokeOpacity="0.65"
                  />
                  <path
                    d="M-24,-10 L-16,-24 L-5,-15 L5,-15 L16,-24 L24,-10 L20,16 L0,28 L-20,16 Z"
                    fill="none"
                    stroke={
                      isMysticVisual
                        ? mysticPhase === 'idle' || mysticPhase === 'wheel'
                          ? 'rgba(255,255,255,0.28)'
                          : activeMysticColor
                        : UPGRADER_WHEEL_THEME.emblemPrimaryColor
                    }
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                  />
                </g>
              </svg>

              {/* Center Typography / Mystic Icon Overlay */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                {isMysticVisual ? (
                  <>
                    {(mysticPhase === 'idle' || mysticPhase === 'wheel') && !upgradeResult ? (
                      <>
                        <div className="relative w-11 h-11 mb-1">
                          <HelpCircle className="w-11 h-11 text-slate-500/55 drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)]" />
                          <HelpCircle
                            className={`w-11 h-11 absolute inset-0 ${
                              mysticPhase === 'idle' ? 'bb-mystic-cinema-green' : ''
                            }`}
                            style={{
                              color: UPGRADER_WHEEL_THEME.mysticWinColor,
                              opacity: mysticPhase === 'wheel' ? mysticSignal.green : undefined,
                            }}
                          />
                          <HelpCircle
                            className={`w-11 h-11 absolute inset-0 ${
                              mysticPhase === 'idle' ? 'bb-mystic-cinema-red' : ''
                            }`}
                            style={{
                              color: UPGRADER_WHEEL_THEME.mysticLossColor,
                              opacity: mysticPhase === 'wheel' ? mysticSignal.red : undefined,
                            }}
                          />
                        </div>
                        <span
                          data-testid="mystic-wheel-label"
                          className="font-display text-lg font-extrabold tracking-[0.16em] text-white uppercase"
                        >
                          МИСТИК
                        </span>
                      </>
                    ) : (
                      <>
                        <div
                          className="w-14 h-14 rounded-full flex items-center justify-center border-2 mb-1 transition-all duration-300 shadow-xl"
                          style={{
                            borderColor: activeMysticColor,
                            backgroundColor:
                              mysticWheelPolarity === 'win'
                                ? 'rgba(34, 197, 94, 0.22)'
                                : 'rgba(239, 68, 68, 0.22)',
                            boxShadow: `0 0 24px ${activeMysticColor}66`,
                          }}
                        >
                          {mysticWheelPolarity === 'win' ? (
                            <Check className="w-8 h-8 text-[#4ade80]" strokeWidth={3} />
                          ) : (
                            <X className="w-8 h-8 text-[#f87171]" strokeWidth={3} />
                          )}
                        </div>
                        <span
                          data-testid="mystic-wheel-label"
                          className={`text-xs font-extrabold tracking-widest uppercase drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] ${
                            mysticWheelPolarity === 'win' ? 'text-[#4ade80]' : 'text-[#f87171]'
                          }`}
                        >
                          {mysticWheelPolarity === 'win' ? 'ПОБЕДА!' : 'НЕ ПОВЕЗЛО'}
                        </span>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <span
                      data-testid="upgrade-chance"
                      className="font-mono-num text-[32px] sm:text-[36px] font-extrabold tracking-tight text-white tabular-nums leading-none drop-shadow-[0_3px_14px_rgba(0,0,0,0.95)]"
                    >
                      {displayChance.toFixed(2)}%
                    </span>
                    <span
                      className={`mt-1 text-xs font-semibold tracking-wide drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] ${
                        upgradeResult?.won
                          ? 'text-[#a3e635]'
                          : upgradeResult && !upgradeResult.won
                          ? 'text-red-400'
                          : 'text-slate-200'
                      }`}
                    >
                      {upgradeResult?.won
                        ? 'ПОБЕДА!'
                        : upgradeResult && !upgradeResult.won
                        ? 'НЕ ПОВЕЗЛО'
                        : isAuthenticated
                        ? getChanceSubtitle(displayChance)
                        : 'Войдите'}
                    </span>
                    {activeMultDisplay && (
                      <span
                        className="mt-1 px-2 py-0.5 rounded-[2px] border font-mono-num text-[10px] font-bold text-white"
                        style={{
                          backgroundColor: `${UPGRADER_WHEEL_THEME.winGlowColor}26`,
                          borderColor: `${UPGRADER_WHEEL_THEME.winEdgeColor}55`,
                        }}
                      >
                        ×{activeMultDisplay}
                      </span>
                    )}
                  </>
                )}
              </div>

              {/* Post-Spin Lime/Red Sheen Sweep Masked Strictly Inside Wheel */}
              {(upgradeResult ||
                (isMysticVisual && (mysticPhase === 'locked' || mysticPhase === 'roulette'))) && (
                <div
                  key={`wheel_flash_${flashKey}`}
                  data-testid="upgrade-wheel-flash"
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-[6.5%] rounded-full overflow-hidden z-20 ${
                    (upgradeResult ? upgradeResult.won : mysticWheelPolarity === 'win')
                      ? 'bb-wheel-ring-win'
                      : 'bb-wheel-ring-loss'
                  }`}
                >
                  <div
                    className={`absolute inset-y-[-10%] w-[58%] ${
                      (upgradeResult ? upgradeResult.won : mysticWheelPolarity === 'win')
                        ? 'bb-wheel-sheen-win'
                        : 'bb-wheel-sheen-loss'
                    }`}
                  />
                </div>
              )}

              {/* ROTATING CHEVRON POINTER (Classic Mode Only — Hidden in Mystic Mode) */}
              {!isMysticVisual && (
                <div
                  data-testid="upgrade-needle"
                  data-deg={needleDeg}
                  data-landed-deg={lastLandedDeg}
                  className="pointer-events-none absolute inset-0 z-30 will-change-transform"
                  style={{
                    transform: `rotate(${needleDeg}deg)`,
                  }}
                >
                  <svg viewBox="0 0 300 300" className="w-full h-full">
                    <defs>
                      <filter id={`pointerGlow_${uid}`} x="-40%" y="-40%" width="180%" height="180%">
                        <feDropShadow
                          dx="0"
                          dy="0"
                          stdDeviation="3.5"
                          floodColor={UPGRADER_WHEEL_THEME.needleGlowColor}
                          floodOpacity="0.95"
                        />
                      </filter>
                    </defs>
                    <g filter={`url(#pointerGlow_${uid})`}>
                      <polygon
                        points="150,42 138,14 150,21"
                        fill={UPGRADER_WHEEL_THEME.needlePrimaryColor}
                        stroke={UPGRADER_WHEEL_THEME.needleStrokeColor}
                        strokeWidth="0.9"
                      />
                      <polygon
                        points="150,42 162,14 150,21"
                        fill={UPGRADER_WHEEL_THEME.needleSecondaryColor}
                        stroke={UPGRADER_WHEEL_THEME.needleStrokeColor}
                        strokeWidth="0.9"
                      />
                      <polygon points="150,36 144,20 150,24" fill="#ffffff" opacity="0.65" />
                    </g>
                  </svg>
                </div>
              )}
            </div>

            {/* Bottom Rectangular CTA Button */}
            {!isAuthenticated ? (
              <button
                type="button"
                onClick={onRequireAuth}
                className="bb-tactile w-full py-3 rounded-[3px] bg-gradient-to-b from-[#343a46] to-[#262b34] hover:from-[#2ca36c] hover:to-[#228456] border border-white/12 text-white text-sm font-bold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>ВОЙТИ В АККАУНТ</span>
              </button>
            ) : upgradeResult?.wonItem && (upgradeResult.won || upgradeResult.mode === 'mystic') ? (
              <div className="w-full grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleChainUpgrade}
                  className="bb-btn-emerald bb-cta-shine bb-tactile py-3 rounded-[3px] text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ChevronsUp className="w-4 h-4" />
                  <span>УЛУЧШИТЬ СКИН</span>
                </button>
                <button
                  type="button"
                  onClick={handleClaimUpgradeSkin}
                  className="bb-tactile py-3 rounded-[3px] bg-gradient-to-b from-[#343a46] to-[#262b34] hover:from-[#3f4654] hover:to-[#2e343f] border border-white/12 text-slate-100 text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  ЗАБРАТЬ СКИН
                </button>
              </div>
            ) : isSpinning ? (
              <button
                type="button"
                onClick={handleSkipSpin}
                className="bb-tactile w-full py-3 rounded-[3px] text-white text-sm font-extrabold uppercase tracking-[0.14em] flex items-center justify-center gap-2 cursor-pointer"
                style={{
                  background: `linear-gradient(180deg, ${UPGRADER_WHEEL_THEME.actionButtonFrom}, ${UPGRADER_WHEEL_THEME.actionButtonTo})`,
                  border: `1px solid ${UPGRADER_WHEEL_THEME.actionButtonBorder}`,
                  boxShadow: `0 12px 28px -8px ${UPGRADER_WHEEL_THEME.actionButtonGlow}`,
                }}
              >
                <FastForward className="w-4 h-4" />
                <span>ПРОПУСТИТЬ</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleUpgrade}
                disabled={!canLaunchUpgrade}
                className="bb-tactile w-full py-3 rounded-[3px] border text-sm font-bold uppercase tracking-[0.18em] flex items-center justify-center gap-2 cursor-pointer disabled:bg-[#2a2f39]/65 disabled:border-white/[0.1] disabled:text-slate-400 disabled:opacity-75 disabled:cursor-not-allowed text-white"
                style={
                  canLaunchUpgrade
                    ? {
                        background: `linear-gradient(180deg, ${UPGRADER_WHEEL_THEME.actionButtonFrom}, ${UPGRADER_WHEEL_THEME.actionButtonTo})`,
                        borderColor: UPGRADER_WHEEL_THEME.actionButtonBorder,
                        boxShadow: `0 14px 30px -8px ${UPGRADER_WHEEL_THEME.actionButtonGlow}`,
                      }
                    : undefined
                }
              >
                {isMysticMode && <Sparkles className="w-4 h-4" />}
                <span>{isMysticMode ? 'ЗАПУСТИТЬ МИСТИК' : 'АПГРЕЙД'}</span>
              </button>
            )}
          </div>

          {/* RIGHT COLUMN: Target Panel / Mystic Mini-Roulette + Bottom Bar [✨, X2, X5, X10, 30%, 50%, 75%] */}
          <div className="flex flex-col gap-2.5 min-w-0">
            <div className="bb-upgrader-panel rounded-[3px] flex-1 min-h-[304px] flex flex-col overflow-hidden min-w-0">
              <div className="px-4 py-2.5 bg-[#1b1f26]/85 border-b border-white/[0.07] text-xs font-semibold text-slate-300 flex items-center justify-between">
                <span>
                  {isMysticVisual
                    ? mysticPhase === 'roulette'
                      ? mysticWheelPolarity === 'win'
                        ? 'Мистик · Подбор окупа...'
                        : 'Мистик · Подбор скина...'
                      : 'Мистический апгрейд'
                    : 'Выберите предмет для апгрейда'}
                </span>
                {isMysticVisual && !isSpinning && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMysticMode(false);
                      setMysticPhase('idle');
                      setMysticStrip([]);
                      setUpgradeResult(null);
                      setSpinSnapshot(null);
                    }}
                    className="text-[11px] text-emerald-300 hover:text-white cursor-pointer"
                  >
                    Выйти
                  </button>
                )}
              </div>

              <div className="bb-plus-mesh flex-1 p-4 flex flex-col justify-between relative overflow-hidden">
                {!isAuthenticated ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center">
                    <span className="text-xs font-medium text-slate-400">
                      Выберите предмет из списка ниже
                    </span>
                  </div>
                ) : isMysticVisual ? (
                  mysticPhase === 'roulette' && mysticStrip.length > 0 ? (
                    /* PHASE 2: HORIZONTAL MINI-ROULETTE CENTERED CLEANLY INSIDE EMPTY RIGHT PANEL */
                    <div
                      data-testid="mystic-roulette"
                      className="flex-1 flex flex-col items-center justify-center relative z-10 min-w-0 w-full"
                    >
                      <div
                        ref={mysticViewportRef}
                        className="bb-mystic-roulette-mask relative w-full min-w-0 h-[142px] overflow-hidden flex items-center bg-[#12151b]/80 border border-white/[0.08] rounded-[4px]"
                      >
                        {/* Center Vertical Marker Line */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1 bottom-1 left-1/2 -translate-x-1/2 w-[2px] z-20"
                          style={{
                            backgroundColor: activeMysticColor,
                            boxShadow: `0 0 12px ${activeMysticColor}`,
                          }}
                        />
                        <div
                          className="flex items-center will-change-transform"
                          style={{
                            gap: `${MYSTIC_CARD_GAP}px`,
                            transform: `translate3d(${mysticOffsetPx}px, 0, 0)`,
                          }}
                        >
                          {mysticStrip.map((skin, idx) => {
                            const rColor = RARITY_META[skin.rarity].color;
                            return (
                              <div
                                key={`mystic_card_${idx}_${skin.id}`}
                                style={{
                                  width: `${MYSTIC_CARD_W}px`,
                                  borderBottom: `3px solid ${rColor}`,
                                }}
                                className="shrink-0 h-[116px] rounded-[3px] bg-gradient-to-b from-[#2f3542] to-[#1b1f27] border border-white/10 p-2 flex flex-col justify-between"
                              >
                                <div className="h-14 flex items-center justify-center">
                                  <WeaponArtwork
                                    imageUrl={skin.imageUrl}
                                    weapon={skin.weapon}
                                    skinName={skin.skinName}
                                    category={skin.category}
                                    rarity={skin.rarity}
                                    accentColor={skin.accentColor}
                                    secondaryColor={skin.secondaryColor}
                                  />
                                </div>
                                <div>
                                  <div className="text-[10px] font-bold text-white truncate">
                                    {skin.weapon}
                                  </div>
                                  <div className="text-[9px] text-slate-300 truncate">
                                    {skin.skinName}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ) : mysticPhase === 'done' && upgradeResult?.wonItem ? (
                    /* PHASE 3: MYSTIC FINAL REVEALED SKIN */
                    <div
                      data-testid="mystic-result-card"
                      className="flex-1 flex flex-col justify-between relative z-10"
                    >
                      <div
                        className="pointer-events-none absolute inset-0 opacity-35"
                        style={{
                          background: `radial-gradient(circle at 50% 48%, ${RARITY_META[upgradeResult.wonItem.rarity].color}66 0%, transparent 66%)`,
                        }}
                      />
                      <div className="flex items-center justify-between relative z-10">
                        <div className="font-mono-num text-xs font-bold text-white inline-flex items-center gap-1">
                          <span>{upgradeResult.wonItem.price.toLocaleString('ru-RU')}</span>
                          <BearCoinIcon className="w-3.5 h-3.5" />
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-[2px] text-[10px] font-bold uppercase ${
                            upgradeResult.won
                              ? 'bg-emerald-500/20 text-[#4ade80] border border-emerald-400/40'
                              : 'bg-red-500/20 text-[#f87171] border border-red-400/40'
                          }`}
                        >
                          {upgradeResult.won ? 'ОКУП' : 'ОТКАТ'}
                        </span>
                      </div>

                      <div className="flex flex-col items-center justify-center text-center relative z-10 my-auto">
                        <div className="w-44 h-28 mb-2">
                          <WeaponArtwork
                            imageUrl={upgradeResult.wonItem.imageUrl}
                            weapon={upgradeResult.wonItem.weapon}
                            skinName={upgradeResult.wonItem.skinName}
                            category={upgradeResult.wonItem.category}
                            rarity={upgradeResult.wonItem.rarity}
                            accentColor={upgradeResult.wonItem.accentColor}
                            secondaryColor={upgradeResult.wonItem.secondaryColor}
                          />
                        </div>
                        <div className="text-[11px] text-slate-300/80 leading-tight">
                          {upgradeResult.wonItem.weapon}
                        </div>
                        <div className="text-sm font-bold text-white truncate max-w-full mt-0.5">
                          {upgradeResult.wonItem.skinName} [{formatWearRu(upgradeResult.wonItem.wear)}]
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] relative z-10 text-xs">
                        <span className="text-slate-400">Выигрыш</span>
                        <span
                          className={`font-mono-num font-bold inline-flex items-center gap-1 ${
                            upgradeResult.won ? 'text-[#4ade80]' : 'text-amber-300'
                          }`}
                        >
                          <span>{upgradeResult.wonItem.price.toLocaleString('ru-RU')}</span>
                          <BearCoinIcon className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  ) : (
                    /* MYSTIC IDLE / WHEEL FLASH PHASE: COMPLETELY EMPTY RIGHT PANEL (NO GUIDE) */
                    <div data-testid="mystic-idle-panel" className="flex-1" />
                  )
                ) : shownTarget ? (
                  <>
                    <div
                      className="pointer-events-none absolute inset-0 opacity-30"
                      style={{
                        background: `radial-gradient(circle at 50% 48%, ${RARITY_META[shownTarget.rarity].color}66 0%, transparent 66%)`,
                      }}
                    />
                    <div className="flex items-center justify-between relative z-10">
                      <div className="font-mono-num text-xs font-bold text-white inline-flex items-center gap-1">
                        <span>{shownTarget.basePrice.toLocaleString('ru-RU')}</span>
                        <BearCoinIcon className="w-3.5 h-3.5" />
                      </div>
                      <button
                        type="button"
                        disabled={isSpinning}
                        onClick={() => {
                          setSelectedTargetId(null);
                          setActiveMultiplier(null);
                          setActiveChancePreset(null);
                          setSpinSnapshot(null);
                          setUpgradeResult(null);
                          setNeedleDeg(IDLE_NEEDLE_DEG);
                        }}
                        aria-label="Убрать целевой скин"
                        className="p-1 rounded-[2px] text-slate-400 hover:text-white hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-col items-center justify-center text-center relative z-10 my-auto">
                      <div className="w-44 h-28 mb-2">
                        <WeaponArtwork
                          imageUrl={shownTarget.imageUrl}
                          weapon={shownTarget.weapon}
                          skinName={shownTarget.skinName}
                          category={shownTarget.category}
                          rarity={shownTarget.rarity}
                          accentColor={shownTarget.accentColor}
                          secondaryColor={shownTarget.secondaryColor}
                        />
                      </div>
                      <div className="text-[11px] text-slate-300/80 leading-tight">
                        {shownTarget.weapon}
                      </div>
                      <div className="text-sm font-bold text-white truncate max-w-full mt-0.5">
                        {shownTarget.skinName}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] relative z-10 text-xs">
                      <span className="text-slate-400">Итого</span>
                      <span className="font-mono-num font-bold text-[#34d399] inline-flex items-center gap-1">
                        <span>{shownTarget.basePrice.toLocaleString('ru-RU')}</span>
                        <BearCoinIcon className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center">
                    <span className="text-xs font-medium text-slate-400">
                      Выберите предмет из списка ниже
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Attached Bar: [✨ Мистик, X2, X5, X10, 30%, 50%, 75%] */}
            <div className="bb-upgrader-panel rounded-[3px] p-1 grid grid-cols-7 gap-1">
              <button
                type="button"
                data-testid="mystic-toggle-btn"
                disabled={!isAuthenticated || isSpinning}
                aria-pressed={isMysticMode}
                onClick={handleToggleMystic}
                aria-label="Режим Мистик"
                title="Мистик: случайный скин (зелёная = окуп, красная = откат)"
                className={`bb-tactile h-9 rounded-[2px] flex items-center justify-center disabled:opacity-45 cursor-pointer border transition-all ${
                  isMysticMode
                    ? 'bg-gradient-to-b from-[#22c55e] to-[#15803d] border-[#86efac] text-white shadow-[0_0_20px_rgba(34,197,94,0.75)] ring-1 ring-[#86efac]/70'
                    : 'bg-gradient-to-b from-[#2ca36c] to-[#1f7d52] hover:brightness-110 border-[#6ee7b7]/35 text-white shadow-[0_0_14px_rgba(44,163,108,0.4)]'
                }`}
              >
                <Sparkles className="w-4 h-4" />
              </button>

              {[2, 5, 10].map((m) => (
                <button
                  key={`quick_m_${m}`}
                  type="button"
                  disabled={!isAuthenticated || isSpinning}
                  onClick={() => {
                    setSpinSnapshot(null);
                    setUpgradeResult(null);
                    setNeedleDeg(IDLE_NEEDLE_DEG);
                    pickMultiplier(m);
                  }}
                  className={`bb-tactile h-9 rounded-[2px] text-xs font-mono-num font-bold border disabled:opacity-45 cursor-pointer ${
                    !isMysticMode && isAuthenticated && activeMultiplier === m && inputValue > 0
                      ? 'bg-[#363d49] border-[#34d399]/70 text-[#34d399]'
                      : 'bg-[#262b34]/80 border-white/[0.06] text-slate-300 hover:text-white hover:bg-[#313744]'
                  }`}
                >
                  X{m}
                </button>
              ))}

              {CHANCE_PRESETS.map((pct) => (
                <button
                  key={`quick_pct_${pct}`}
                  type="button"
                  disabled={!isAuthenticated || isSpinning || inputValue <= 0}
                  onClick={() => {
                    setSpinSnapshot(null);
                    setUpgradeResult(null);
                    setNeedleDeg(IDLE_NEEDLE_DEG);
                    pickChancePreset(pct);
                  }}
                  className={`bb-tactile h-9 rounded-[2px] text-xs font-mono-num font-bold border disabled:opacity-45 cursor-pointer ${
                    !isMysticMode && isAuthenticated && activeChancePreset === pct && inputValue > 0
                      ? 'bg-[#363d49] border-[#34d399]/70 text-[#34d399]'
                      : 'bg-[#262b34]/80 border-white/[0.06] text-slate-300 hover:text-white hover:bg-[#313744]'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 p-3 rounded-[4px] bg-red-500/15 border border-red-500/40 text-xs text-red-200 text-center relative z-10">
            {errorMsg}
          </div>
        )}
      </section>

      {/* Bottom Dual Pickers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left Source Picker */}
        <section className="bb-obsidian-4k rounded-[4px] p-3.5 space-y-2.5">
          <div className="grid grid-cols-12 gap-2">
            <div className="relative col-span-6">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={leftSearch}
                onChange={(e) => setLeftSearch(e.target.value)}
                placeholder="Поиск..."
                aria-label="Поиск в моих предметах"
                className="w-full h-9 pl-8 pr-2.5 rounded-[3px] bb-input text-xs"
              />
            </div>
            <div className="relative col-span-3">
              <BearCoinIcon className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="number"
                value={leftMin}
                onChange={(e) => setLeftMin(e.target.value)}
                placeholder="От"
                aria-label="Минимальная цена в инвентаре"
                className="w-full h-9 pl-7 pr-2 rounded-[3px] bb-input text-xs"
              />
            </div>
            <div className="relative col-span-3">
              <BearCoinIcon className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="number"
                value={leftMax}
                onChange={(e) => setLeftMax(e.target.value)}
                placeholder="До"
                aria-label="Максимальная цена в инвентаре"
                className="w-full h-9 pl-7 pr-2 rounded-[3px] bb-input text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 bg-[#16181e] rounded-[3px] p-1 border border-white/[0.06] shadow-inner">
            <button
              type="button"
              onClick={() => {
                if (!isSpinning) {
                  setSpinSnapshot(null);
                  setUpgradeResult(null);
                  setMysticPhase('idle');
                  setMysticStrip([]);
                  setLeftTab('inventory');
                }
              }}
              className={`bb-tactile py-2 rounded-[2px] text-xs font-semibold cursor-pointer ${
                leftTab === 'inventory'
                  ? 'bg-gradient-to-b from-[#3b414d] to-[#2e323c] text-white shadow-sm'
                  : 'text-[#8e95a2] hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              Мои предметы ({isAuthenticated ? inventory.length : 0})
            </button>
            <button
              type="button"
              onClick={() => {
                if (!isSpinning) {
                  setSpinSnapshot(null);
                  setUpgradeResult(null);
                  setMysticPhase('idle');
                  setMysticStrip([]);
                  setLeftTab('balance');
                }
              }}
              className={`bb-tactile py-2 rounded-[2px] text-xs font-semibold cursor-pointer ${
                leftTab === 'balance'
                  ? 'bg-gradient-to-b from-[#3b414d] to-[#2e323c] text-white shadow-sm'
                  : 'text-[#8e95a2] hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              Ставка балансом
            </button>
          </div>

          {!isAuthenticated ? (
            <div className="py-12 text-center space-y-3">
              <p className="text-xs text-slate-400">
                Войдите в аккаунт BrownBear, чтобы увидеть свой инвентарь и улучшать скины.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="bb-btn-emerald bb-cta-shine bb-tactile px-5 py-2.5 rounded-[3px] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Войти в аккаунт
              </button>
            </div>
          ) : leftTab === 'inventory' ? (
            filteredInventory.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                В инвентаре нет подходящих скинов. Откройте кейс или используйте ставку балансом.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[300px] overflow-y-auto pr-1 pt-0.5">
                {filteredInventory.map((item) => {
                  const selected = selectedSourceId === item.instanceId;
                  const rarityColor = RARITY_META[item.rarity].color;
                  return (
                    <button
                      key={item.instanceId}
                      type="button"
                      onClick={() => {
                        if (isSpinning) return;
                        triggerSound('pick_up');
                        setSpinSnapshot(null);
                        setUpgradeResult(null);
                        setMysticPhase('idle');
                        setMysticStrip([]);
                        setNeedleDeg(IDLE_NEEDLE_DEG);
                        setSelectedSourceId(item.instanceId);
                      }}
                      className={`group bb-tile-3d rounded-[3px] p-2.5 text-left cursor-pointer ${
                        selected ? 'ring-1 ring-[#34d399] shadow-[0_0_18px_-4px_rgba(52,211,153,0.45)]' : ''
                      }`}
                      style={{ borderBottom: `2.5px solid ${rarityColor}` }}
                    >
                      <div
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-30 group-hover:opacity-55 transition-opacity"
                        style={{
                          background: `radial-gradient(ellipse at 50% 100%, ${rarityColor}70 0%, transparent 72%)`,
                        }}
                      />
                      <div className="font-mono-num text-[11px] text-slate-100 font-bold mb-1 inline-flex items-center gap-1 relative z-10">
                        <span>{item.price.toLocaleString('ru-RU')}</span>
                        <BearCoinIcon className="w-3 h-3" />
                      </div>
                      <div className="h-14 mb-1.5 relative z-10">
                        <WeaponArtwork
                          imageUrl={item.imageUrl}
                          weapon={item.weapon}
                          skinName={item.skinName}
                          category={item.category}
                          rarity={item.rarity}
                          accentColor={item.accentColor}
                          secondaryColor={item.secondaryColor}
                          className="w-full h-full group-hover:scale-105 transition-transform duration-150"
                        />
                      </div>
                      <div className="text-[11px] font-semibold text-white truncate relative z-10">
                        {item.weapon} | {item.skinName}
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          ) : (
            <div className="py-10 text-center text-xs text-slate-300 space-y-3">
              <p>Используйте ползунок выше, чтобы указать ставку напрямую с баланса.</p>
              <div className="flex flex-wrap justify-center gap-2">
                {[100, 500, 1000, 2500].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      if (isSpinning) return;
                      setSpinSnapshot(null);
                      setUpgradeResult(null);
                      setMysticPhase('idle');
                      setMysticStrip([]);
                      setBalanceStake(Math.min(balance, preset));
                    }}
                    className="bb-tactile px-3.5 py-2 rounded-[3px] bg-gradient-to-b from-[#303540] to-[#232730] hover:from-[#2ca36c] hover:to-[#228456] border border-white/[0.1] font-mono-num text-xs text-white cursor-pointer inline-flex items-center gap-1.5 shadow-md"
                  >
                    <span>{preset}</span>
                    <BearCoinIcon className="w-3 h-3" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Right Target Picker */}
        <section className="bb-obsidian-4k rounded-[4px] p-3.5 space-y-2.5">
          <div className="grid grid-cols-12 gap-2">
            <div className="relative col-span-6">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={rightSearch}
                onChange={(e) => setRightSearch(e.target.value)}
                placeholder="Поиск..."
                aria-label="Поиск целевого скина"
                className="w-full h-9 pl-8 pr-2.5 rounded-[3px] bb-input text-xs"
              />
            </div>
            <div className="relative col-span-3">
              <BearCoinIcon className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="number"
                value={rightMin}
                onChange={(e) => setRightMin(e.target.value)}
                placeholder="От"
                aria-label="Минимальная цена цели"
                className="w-full h-9 pl-7 pr-2 rounded-[3px] bb-input text-xs"
              />
            </div>
            <div className="relative col-span-3">
              <BearCoinIcon className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="number"
                value={rightMax}
                onChange={(e) => setRightMax(e.target.value)}
                placeholder="До"
                aria-label="Максимальная цена цели"
                className="w-full h-9 pl-7 pr-2 rounded-[3px] bb-input text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-6 bg-[#16181e] rounded-[3px] p-1 border border-white/[0.06] shadow-inner">
            {MULTIPLIERS.map((m) => (
              <button
                key={m}
                type="button"
                disabled={!isAuthenticated || isSpinning}
                onClick={() => {
                  if (isSpinning) return;
                  setSpinSnapshot(null);
                  setUpgradeResult(null);
                  setNeedleDeg(IDLE_NEEDLE_DEG);
                  pickMultiplier(m);
                }}
                className={`bb-tactile py-2 rounded-[2px] text-xs font-mono-num font-semibold disabled:opacity-45 cursor-pointer ${
                  !isMysticMode && isAuthenticated && activeMultiplier === m
                    ? 'bg-gradient-to-b from-[#3b414d] to-[#2e323c] text-white shadow-sm'
                    : 'text-[#8e95a2] hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                x{m}
              </button>
            ))}
          </div>

          {!isAuthenticated ? (
            <div className="py-12 text-center space-y-3">
              <p className="text-xs text-slate-400">
                Список доступных для апгрейда скинов откроется после входа в аккаунт.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="bb-tactile px-5 py-2.5 rounded-[3px] bg-gradient-to-b from-[#343a46] to-[#262b34] hover:from-[#3f4654] hover:to-[#2e343f] border border-white/12 text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Авторизоваться
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[300px] overflow-y-auto pr-1 pt-0.5">
              {filteredTargets.map((skin) => {
                const selected = !isMysticMode && selectedTarget?.id === skin.id;
                const rarityColor = RARITY_META[skin.rarity].color;
                return (
                  <button
                    key={skin.id}
                    type="button"
                    onClick={() => {
                      if (isSpinning) return;
                      triggerSound('pick_up');
                      setIsMysticMode(false);
                      setMysticPhase('idle');
                      setMysticStrip([]);
                      setSpinSnapshot(null);
                      setUpgradeResult(null);
                      setNeedleDeg(IDLE_NEEDLE_DEG);
                      setActiveMultiplier(null);
                      setActiveChancePreset(null);
                      setSelectedTargetId(skin.id);
                    }}
                    className={`group bb-tile-3d rounded-[3px] p-2.5 text-left cursor-pointer ${
                      selected ? 'ring-1 ring-[#34d399] shadow-[0_0_18px_-4px_rgba(52,211,153,0.45)]' : ''
                    }`}
                    style={{ borderBottom: `2.5px solid ${rarityColor}` }}
                  >
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-30 group-hover:opacity-55 transition-opacity"
                      style={{
                        background: `radial-gradient(ellipse at 50% 100%, ${rarityColor}70 0%, transparent 72%)`,
                      }}
                    />
                    <div className="font-mono-num text-[11px] text-slate-100 font-bold mb-1 inline-flex items-center gap-1 relative z-10">
                      <span>{skin.basePrice.toLocaleString('ru-RU')}</span>
                      <BearCoinIcon className="w-3 h-3" />
                    </div>
                    <div className="h-14 mb-1.5 relative z-10">
                      <WeaponArtwork
                        imageUrl={skin.imageUrl}
                        weapon={skin.weapon}
                        skinName={skin.skinName}
                        category={skin.category}
                        rarity={skin.rarity}
                        accentColor={skin.accentColor}
                        secondaryColor={skin.secondaryColor}
                        className="w-full h-full group-hover:scale-105 transition-transform duration-150"
                      />
                    </div>
                    <div className="text-[11px] font-semibold text-white truncate relative z-10">
                      {skin.weapon} | {skin.skinName}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
