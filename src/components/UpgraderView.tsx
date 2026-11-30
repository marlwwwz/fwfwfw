import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronsUp, FastForward, Lock, Search, Sparkles, Volume2, VolumeX, X, Zap } from 'lucide-react';
import type { InventoryItem, SkinDefinition } from '../types';
import {
  calculateUpgradeChance,
  computeArrowPointerTargetRotation,
  isRareSkinRarity,
  RARITY_META,
} from '../lib/gameRules';
import { WeaponArtwork } from './WeaponArtwork';
import { useSoundEffects } from '../hooks/useSoundEffects';
import { BearCoinIcon, WeaponSilhouette } from './BrandAssets';

interface UpgraderViewProps {
  isAuthenticated: boolean;
  inventory: InventoryItem[];
  skins: SkinDefinition[];
  balance: number;
  levelLuckBonusPct: number;
  onSpinUpgradeApi: (params: {
    sourceInstanceId: string | null;
    balanceStake: number;
    targetSkinId: string;
  }) => Promise<{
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
  chancePct: number;
  leftTab: 'inventory' | 'balance';
  sourceItem: InventoryItem | null;
  balanceStake: number;
  targetSkin: SkinDefinition;
}

const MULTIPLIERS = [1.75, 2, 3, 5, 10, 25];
const CHANCE_PRESETS = [30, 50, 75] as const;
const IDLE_NEEDLE_DEG = 180;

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
  const { soundEnabled, toggleSound, triggerSound } = useSoundEffects();
  const [leftTab, setLeftTab] = useState<'inventory' | 'balance'>('inventory');
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(
    inventory[0]?.instanceId ?? null
  );
  const [balanceStake, setBalanceStake] = useState<number>(250);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [activeMultiplier, setActiveMultiplier] = useState<number | null>(2);
  const [activeChancePreset, setActiveChancePreset] = useState<number | null>(null);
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
    won: boolean;
    wonItem: InventoryItem | null;
    chancePct: number;
  } | null>(null);
  const [flashKey, setFlashKey] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const timersRef = useRef<number[]>([]);
  const rafSpinRef = useRef<number | null>(null);
  const targetDegRef = useRef<number>(IDLE_NEEDLE_DEG);
  const pendingResultRef = useRef<{
    chancePct: number;
    won: boolean;
    winningSectorEndDeg: number;
    landedDeg: number;
    wonItem: InventoryItem | null;
  } | null>(null);

  const clearSpinTimers = () => {
    if (rafSpinRef.current !== null) {
      window.cancelAnimationFrame(rafSpinRef.current);
      rafSpinRef.current = null;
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
    if (!isAuthenticated) return null;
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
  }, [isAuthenticated, skins, selectedTargetId, inputValue, activeMultiplier]);

  const chancePct = useMemo(() => {
    if (!isAuthenticated || !selectedTarget || inputValue <= 0) return 0;
    return calculateUpgradeChance(inputValue, selectedTarget.basePrice, levelLuckBonusPct);
  }, [isAuthenticated, inputValue, selectedTarget, levelLuckBonusPct]);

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

  const finalizeSpin = (res: {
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
        won: true,
        wonItem: res.wonItem,
        chancePct: res.chancePct,
      });
      setFlashKey((k) => k + 1);
      setSelectedSourceId(res.wonItem.instanceId);
    } else {
      triggerSound('upgrade_fail');
      setUpgradeResult({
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

  const handleUpgrade = async () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (!selectedTarget || inputValue <= 0 || isSpinning) return;

    // Snapshot active source, target & exact chancePct BEFORE deducting item on server
    // so the green liquid sector and percentage NEVER drop to 0.00% mid-spin or after loss!
    const snapshot: SpinSnapshot = {
      chancePct,
      leftTab,
      sourceItem: leftTab === 'inventory' ? selectedSource : null,
      balanceStake: leftTab === 'balance' ? balanceStake : 0,
      targetSkin: selectedTarget,
    };

    clearSpinTimers();
    setErrorMsg(null);
    setUpgradeResult(null);
    setSpinSnapshot(snapshot);
    setIsSpinning(true);
    triggerSound('upgrade_start');

    try {
      const res = await onSpinUpgradeApi({
        sourceInstanceId: leftTab === 'inventory' ? selectedSource?.instanceId ?? null : null,
        balanceStake: leftTab === 'balance' ? balanceStake : 0,
        targetSkinId: selectedTarget.id,
      });

      setSpinSnapshot((prev) => (prev ? { ...prev, chancePct: res.chancePct } : prev));
      pendingResultRef.current = res;
      setLastLandedDeg(res.landedDeg);

      // Compute cumulative clockwise arrow rotation so res.landedDeg stops dead-center on the stationary dial
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const instantSpin = fastMode || prefersReducedMotion;
      const extraTurns = instantSpin ? 2 : 7;
      const startDeg = needleDeg;
      const targetArrowDeg = computeArrowPointerTargetRotation(
        startDeg,
        res.landedDeg,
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
            finalizeSpin(pendingResultRef.current);
          }
        }
      };

      rafSpinRef.current = window.requestAnimationFrame(stepFrame);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ошибка апгрейда');
      setIsSpinning(false);
      setSpinSnapshot(null);
      pendingResultRef.current = null;
    }
  };

  const handleSkipSpin = () => {
    if (!isSpinning || !pendingResultRef.current) return;
    setNeedleDeg(targetDegRef.current);
    finalizeSpin(pendingResultRef.current);
  };

  const handleChainUpgrade = () => {
    if (!upgradeResult?.wonItem) return;
    const won = upgradeResult.wonItem;
    setLeftTab('inventory');
    setSelectedSourceId(won.instanceId);
    setSpinSnapshot(null);
    setUpgradeResult(null);
    setNeedleDeg(IDLE_NEEDLE_DEG);
    pickMultiplier(activeMultiplier ?? 2, won.price);
  };

  const handleClaimUpgradeSkin = () => {
    setSpinSnapshot(null);
    setUpgradeResult(null);
    setSelectedSourceId(null);
    setSelectedTargetId(null);
    setNeedleDeg(IDLE_NEEDLE_DEG);
  };

  // Displayed Left/Right Cards stay locked to spinSnapshot while spinning/showing result
  const activeLeftTab = spinSnapshot ? spinSnapshot.leftTab : leftTab;
  const shownSource = spinSnapshot ? spinSnapshot.sourceItem : selectedSource;
  const shownBalanceStake = spinSnapshot ? spinSnapshot.balanceStake : balanceStake;
  const shownTarget = spinSnapshot ? spinSnapshot.targetSkin : selectedTarget;

  // Stationary Wheel Geometry (150, 150 center, R=106 track)
  const wheelArcRadius = 106;
  const circumference = 2 * Math.PI * wheelArcRadius;
  const displayChance = upgradeResult?.chancePct ?? spinSnapshot?.chancePct ?? chancePct;
  const spanDeg = (displayChance / 100) * 360;
  const halfSpanDeg = spanDeg / 2;
  const amberStroke = (displayChance / 100) * circumference;
  // SVG circle stroke starts at 3 o'clock (+90° from top). Rotating by (90 - halfSpanDeg)
  // centers the glowing amber/orange winning arc symmetrically around 6 o'clock (0% bottom).
  const arcStartRotate = 90 - halfSpanDeg;

  const activeMultDisplay =
    shownSource && shownTarget
      ? (shownTarget.basePrice / Math.max(1, shownSource.price)).toFixed(2)
      : activeLeftTab === 'balance' && shownBalanceStake > 0 && shownTarget
      ? (shownTarget.basePrice / Math.max(1, shownBalanceStake)).toFixed(2)
      : null;

  return (
    <div className="p-4 md:p-5 pb-20 md:pb-8 max-w-[1160px] mx-auto space-y-4 relative z-10">
      {/* Main Frosted Glass Upgrader Arena Matching Reference Layout */}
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
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_348px_1fr] gap-4 items-stretch relative z-10">
          {/* LEFT COLUMN: Source Panel + Bottom "Добавить баланс" Bar */}
          <div className="flex flex-col gap-2.5">
            <div className="bb-upgrader-panel rounded-[3px] flex-1 min-h-[304px] flex flex-col overflow-hidden">
              {/* Top Header Bar */}
              <div className="px-4 py-2.5 bg-[#1b1f26]/85 border-b border-white/[0.07] text-xs font-semibold text-slate-300">
                Выберите предметы и баланс для использования
              </div>

              {/* Frosted Plus-Crosshair Body */}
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
                          {shownSource.skinName} [{shownSource.wear}]
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] relative z-10 text-xs">
                        <span className="text-slate-400">Итого</span>
                        <span className="font-mono-num font-bold text-[#f59e0b] inline-flex items-center gap-1">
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
                      <span className="font-mono-num font-bold text-[#f59e0b] inline-flex items-center gap-1">
                        <span>{shownBalanceStake.toLocaleString('ru-RU')}</span>
                        <BearCoinIcon className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Attached Bar: "Добавить баланс" + Slider + Max */}
            <div className="bb-upgrader-panel rounded-[3px] px-3.5 py-2.5 flex items-center gap-3">
              <div className="flex items-center gap-2 shrink-0">
                <BearCoinIcon className="w-4 h-4" />
                <span className="text-xs font-semibold text-slate-200">Добавить баланс</span>
              </div>

              <div className="flex-1 flex flex-col gap-1 min-w-0">
                <div className="flex items-center justify-between text-[11px] font-mono-num">
                  <span className="inline-flex items-center gap-1 font-bold text-white">
                    <BearCoinIcon className="w-3 h-3" />
                    <span>
                      {isAuthenticated
                        ? (activeLeftTab === 'balance' ? shownBalanceStake : 0).toLocaleString('ru-RU')
                        : 0}
                    </span>
                  </span>
                  <span className="text-slate-400 inline-flex items-center gap-1">
                    <span>Макс.</span>
                    <BearCoinIcon className="w-3 h-3" />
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
                  className="w-full h-1.5 rounded-full accent-[#ea580c] cursor-pointer disabled:opacity-45"
                />
              </div>
            </div>
          </div>

          {/* CENTER COLUMN: Brand Crest + Stationary Dial with Rotating Arrow + АПГРЕЙД Button */}
          <div className="flex flex-col items-center justify-between gap-2.5">
            {/* Top Centered Brand Strip */}
            <div className="w-full py-2 px-4 rounded-[3px] bg-gradient-to-r from-transparent via-[#1c2028]/85 to-transparent border-y border-white/[0.06] flex items-center justify-center gap-2">
              <svg viewBox="0 0 36 36" className="w-5 h-5 shrink-0" aria-hidden="true">
                <polygon
                  points="18,2 32,10 32,26 18,34 4,26 4,10"
                  fill="#1e1b18"
                  stroke="#f59e0b"
                  strokeWidth="2.4"
                />
                <path
                  d="M11 14 L14 10 L18 13 L22 10 L25 14 L23 23 L18 26 L13 23 Z"
                  fill="#f59e0b"
                />
                <circle cx="15" cy="17" r="1.4" fill="#18181b" />
                <circle cx="21" cy="17" r="1.4" fill="#18181b" />
              </svg>
              <span className="font-display text-base font-black italic tracking-[0.14em] text-white uppercase">
                BROWN<span className="text-[#f59e0b]">BEAR</span>
              </span>
            </div>

            {/* Stationary Wheel + Rotating Arrow Pointer */}
            <div
              data-testid="upgrade-wheel"
              data-result={upgradeResult ? (upgradeResult.won ? 'win' : 'loss') : 'idle'}
              data-flash-key={flashKey}
              className="relative w-[290px] h-[290px] sm:w-[316px] sm:h-[316px] flex items-center justify-center select-none"
            >
              <svg viewBox="0 0 300 300" className="w-full h-full">
                <defs>
                  <linearGradient id="amberWinArcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#9a3412" />
                    <stop offset="35%" stopColor="#ea580c" />
                    <stop offset="72%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#fb923c" />
                  </linearGradient>
                  <radialGradient id="amberInnerGlow" cx="50%" cy="50%" r="55%">
                    <stop offset="45%" stopColor="rgba(234,88,12,0.06)" />
                    <stop offset="82%" stopColor="rgba(234,88,12,0.34)" />
                    <stop offset="100%" stopColor="rgba(245,158,11,0.58)" />
                  </radialGradient>
                  <radialGradient id="hubCoreGrad" cx="50%" cy="32%" r="68%">
                    <stop
                      offset="0%"
                      stopColor={
                        upgradeResult?.won
                          ? '#1e3f20'
                          : upgradeResult && !upgradeResult.won
                          ? '#41181e'
                          : '#262b34'
                      }
                    />
                    <stop offset="100%" stopColor="#14171d" />
                  </radialGradient>
                  <filter id="amberArcGlow" x="-25%" y="-25%" width="150%" height="150%">
                    <feDropShadow
                      dx="0"
                      dy="0"
                      stdDeviation="5"
                      floodColor="#f59e0b"
                      floodOpacity="0.65"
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
                      stroke={isCardinal ? 'rgba(255,255,255,0.36)' : 'rgba(255,255,255,0.2)'}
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
                  stroke="rgba(255,255,255,0.09)"
                  strokeWidth="1"
                />

                {/* Stationary Dark Charcoal Circular Track */}
                <circle
                  cx="150"
                  cy="150"
                  r={wheelArcRadius}
                  fill="#171a20"
                  stroke="#22262f"
                  strokeWidth="32"
                />

                {/* Stationary Bottom-Centered Glowing Orange/Amber Winning Arc */}
                {displayChance > 0 && (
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
                    {/* Soft Warm Ambient Bloom */}
                    <circle
                      cx="150"
                      cy="150"
                      r={wheelArcRadius}
                      fill="none"
                      stroke="#ea580c"
                      strokeWidth="36"
                      strokeOpacity="0.28"
                      strokeDasharray={`${amberStroke} ${circumference}`}
                      style={{
                        transition: 'stroke-dasharray 420ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    />
                    {/* Main Glowing Amber-Orange Track Arc */}
                    <circle
                      cx="150"
                      cy="150"
                      r={wheelArcRadius}
                      fill="none"
                      stroke="url(#amberWinArcGrad)"
                      strokeWidth="29"
                      strokeDasharray={`${amberStroke} ${circumference}`}
                      filter="url(#amberArcGlow)"
                      style={{
                        transition: 'stroke-dasharray 420ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    />
                    {/* Crisp Outer Amber Edge Highlight */}
                    <circle
                      cx="150"
                      cy="150"
                      r={120.5}
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth="2"
                      strokeOpacity="0.72"
                      strokeDasharray={`${(displayChance / 100) * (2 * Math.PI * 120.5)} ${2 * Math.PI * 120.5}`}
                      style={{
                        transition: 'stroke-dasharray 420ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    />
                  </g>
                )}

                {/* Stationary Percentage Labels Inside Track (100% Top, 50% Left/Right, 0% Bottom) */}
                <text
                  x="150"
                  y="39"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="rgba(226,232,240,0.65)"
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
                  fill="rgba(226,232,240,0.65)"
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
                  fill="rgba(226,232,240,0.65)"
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
                  fill="rgba(254,215,170,0.75)"
                  fontSize="8.5"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  0%
                </text>

                {/* Inner Dark Hub Circle */}
                <circle
                  cx="150"
                  cy="150"
                  r="88"
                  fill="url(#hubCoreGrad)"
                  stroke={
                    upgradeResult?.won
                      ? 'rgba(132,204,22,0.85)'
                      : upgradeResult && !upgradeResult.won
                      ? 'rgba(239,68,68,0.78)'
                      : 'rgba(255,255,255,0.12)'
                  }
                  strokeWidth="2"
                />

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

                {/* Glowing Orange Hexagonal BROWNBEAR Bear Emblem Watermark Behind Text */}
                <g opacity="0.48" transform="translate(150 150)">
                  <polygon
                    points="0,-58 50,-29 50,29 0,58 -50,29 -50,-29"
                    fill="none"
                    stroke="#d97706"
                    strokeWidth="2.5"
                  />
                  <polygon
                    points="0,-49 42,-24.5 42,24.5 0,49 -42,24.5 -42,-24.5"
                    fill="rgba(217,119,6,0.14)"
                    stroke="#f59e0b"
                    strokeWidth="1.2"
                    strokeOpacity="0.65"
                  />
                  <path
                    d="M-24,-10 L-16,-24 L-5,-15 L5,-15 L16,-24 L24,-10 L20,16 L0,28 L-20,16 Z"
                    fill="none"
                    stroke="#ea580c"
                    strokeWidth="2.6"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M-12,-3 L-6,-6 L-4,0 Z M12,-3 L6,-6 L4,0 Z M-6,12 L0,16 L6,12"
                    fill="#ea580c"
                    stroke="#f59e0b"
                    strokeWidth="1"
                  />
                </g>
              </svg>

              {/* Center Typography Overlay */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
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
                  <span className="mt-1 px-2 py-0.5 rounded-[2px] bg-amber-500/20 border border-amber-400/35 font-mono-num text-[10px] font-bold text-[#fde047]">
                    ×{activeMultDisplay}
                  </span>
                )}
              </div>

              {/* Post-Spin Lime/Red Sheen Sweep Masked Strictly Inside Wheel */}
              {upgradeResult && (
                <div
                  key={`wheel_flash_${flashKey}`}
                  data-testid="upgrade-wheel-flash"
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-[6.5%] rounded-full overflow-hidden z-20 ${
                    upgradeResult.won ? 'bb-wheel-ring-win' : 'bb-wheel-ring-loss'
                  }`}
                >
                  <div
                    className={`absolute inset-y-[-10%] w-[58%] ${
                      upgradeResult.won ? 'bb-wheel-sheen-win' : 'bb-wheel-sheen-loss'
                    }`}
                  />
                </div>
              )}

              {/* ROTATING GLOWING AMBER CHEVRON POINTER (60fps Clockwise Around Stationary Wheel) */}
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
                    <filter id="pointerGlow" x="-40%" y="-40%" width="180%" height="180%">
                      <feDropShadow
                        dx="0"
                        dy="0"
                        stdDeviation="3.5"
                        floodColor="#f59e0b"
                        floodOpacity="0.95"
                      />
                    </filter>
                  </defs>
                  {/* Split-Facet Amber Chevron Arrow at 0° (12 o'clock) Pointing Inward */}
                  <g filter="url(#pointerGlow)">
                    <polygon
                      points="150,42 138,14 150,21"
                      fill="#f59e0b"
                      stroke="#fef08a"
                      strokeWidth="0.9"
                    />
                    <polygon
                      points="150,42 162,14 150,21"
                      fill="#ea580c"
                      stroke="#fed7aa"
                      strokeWidth="0.9"
                    />
                    <polygon points="150,36 144,20 150,24" fill="#fde68a" opacity="0.7" />
                  </g>
                </svg>
              </div>
            </div>

            {/* Bottom Rectangular "АПГРЕЙД" CTA Button */}
            {!isAuthenticated ? (
              <button
                type="button"
                onClick={onRequireAuth}
                className="bb-tactile w-full py-3 rounded-[3px] bg-gradient-to-b from-[#343a46] to-[#262b34] hover:from-[#2ca36c] hover:to-[#228456] border border-white/12 text-white text-sm font-bold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>ВОЙТИ В АККАУНТ</span>
              </button>
            ) : upgradeResult?.won ? (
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
                className="bb-tactile w-full py-3 rounded-[3px] bg-gradient-to-b from-[#f59e0b] to-[#d97706] border border-[#fde68a]/50 text-slate-950 text-sm font-extrabold uppercase tracking-[0.14em] flex items-center justify-center gap-2 cursor-pointer shadow-[0_12px_28px_-8px_rgba(245,158,11,0.6)]"
              >
                <FastForward className="w-4 h-4" />
                <span>ПРОПУСТИТЬ</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleUpgrade}
                disabled={chancePct <= 0 || !selectedTarget}
                className={`bb-tactile w-full py-3 rounded-[3px] border text-sm font-bold uppercase tracking-[0.18em] flex items-center justify-center gap-2 cursor-pointer ${
                  chancePct > 0 && selectedTarget
                    ? 'bg-gradient-to-b from-[#ea580c] to-[#c2410c] hover:from-[#f97316] hover:to-[#ea580c] border-[#fdba74]/45 text-white shadow-[0_14px_30px_-8px_rgba(234,88,12,0.58)]'
                    : 'bg-[#2a2f39]/65 border-white/[0.1] text-slate-400 disabled:opacity-75 disabled:cursor-not-allowed'
                }`}
              >
                <span>АПГРЕЙД</span>
              </button>
            )}
          </div>

          {/* RIGHT COLUMN: Target Panel + Bottom Quick Presets Bar [✨, X2, X5, X10, 30%, 50%, 75%] */}
          <div className="flex flex-col gap-2.5">
            <div className="bb-upgrader-panel rounded-[3px] flex-1 min-h-[304px] flex flex-col overflow-hidden">
              <div className="px-4 py-2.5 bg-[#1b1f26]/85 border-b border-white/[0.07] text-xs font-semibold text-slate-300">
                Выберите предмет для апгрейда
              </div>

              <div className="bb-plus-mesh flex-1 p-4 flex flex-col justify-between relative">
                {!isAuthenticated ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center">
                    <span className="text-xs font-medium text-slate-400">
                      Выберите предмет из списка ниже
                    </span>
                  </div>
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

            {/* Bottom Attached Bar: [✨, X2, X5, X10, 30%, 50%, 75%] */}
            <div className="bb-upgrader-panel rounded-[3px] p-1 grid grid-cols-7 gap-1">
              <button
                type="button"
                disabled={!isAuthenticated || isSpinning || inputValue <= 0}
                onClick={() => {
                  setSpinSnapshot(null);
                  setUpgradeResult(null);
                  setNeedleDeg(IDLE_NEEDLE_DEG);
                  pickMultiplier(2);
                }}
                aria-label="Автоподбор оптимального скина"
                title="Автоподбор лучшей цели (x2)"
                className="bb-tactile h-9 rounded-[2px] bg-gradient-to-b from-[#2ca36c] to-[#1f7d52] hover:brightness-110 border border-[#6ee7b7]/35 text-white flex items-center justify-center disabled:opacity-45 cursor-pointer shadow-[0_0_16px_rgba(44,163,108,0.45)]"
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
                    isAuthenticated && activeMultiplier === m && inputValue > 0
                      ? 'bg-[#363d49] border-[#f59e0b]/70 text-[#fbbf24]'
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
                    isAuthenticated && activeChancePreset === pct && inputValue > 0
                      ? 'bg-[#363d49] border-[#f59e0b]/70 text-[#fbbf24]'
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
          {/* Search + From + To Row */}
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

          {/* Full-Width 2-Tab Segmented Bar */}
          <div className="grid grid-cols-2 bg-[#16181e] rounded-[3px] p-1 border border-white/[0.06] shadow-inner">
            <button
              type="button"
              onClick={() => {
                if (!isSpinning) {
                  setSpinSnapshot(null);
                  setUpgradeResult(null);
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
          {/* Search + From + To Row */}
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

          {/* Full-Width 6-Tab Multiplier Strip */}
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
                  isAuthenticated && activeMultiplier === m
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
                const selected = selectedTarget?.id === skin.id;
                const rarityColor = RARITY_META[skin.rarity].color;
                return (
                  <button
                    key={skin.id}
                    type="button"
                    onClick={() => {
                      if (isSpinning) return;
                      triggerSound('pick_up');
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
