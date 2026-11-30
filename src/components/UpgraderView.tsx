import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronsUp, FastForward, Lock, Search, Sparkles, X, Zap } from 'lucide-react';
import { motion } from 'motion/react';
import type { InventoryItem, SkinDefinition } from '../types';
import {
  calculateUpgradeChance,
  computeFortuneWheelTargetRotation,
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
const IDLE_NEEDLE_DEG = 0;

function getChanceSubtitle(chancePct: number): string {
  if (chancePct <= 0) return 'Выбери скин';
  if (chancePct < 15) return 'Очень низкий шанс';
  if (chancePct < 35) return 'Неплохой шанс';
  if (chancePct < 50) return 'Средний шанс';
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
  const { triggerSound } = useSoundEffects();
  const [leftTab, setLeftTab] = useState<'inventory' | 'balance'>('inventory');
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(
    inventory[0]?.instanceId ?? null
  );
  const [balanceStake, setBalanceStake] = useState<number>(250);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [activeMultiplier, setActiveMultiplier] = useState<number | null>(2);
  const [fastMode, setFastMode] = useState(false);

  const [leftSearch, setLeftSearch] = useState('');
  const [leftMin, setLeftMin] = useState('');
  const [leftMax, setLeftMax] = useState('');

  const [rightSearch, setRightSearch] = useState('');
  const [rightMin, setRightMin] = useState('');
  const [rightMax, setRightMax] = useState('');

  const [isSpinning, setIsSpinning] = useState(false);
  const [needleDeg, setNeedleDeg] = useState(IDLE_NEEDLE_DEG);
  const [lastLandedDeg, setLastLandedDeg] = useState<number>(0);
  const [flapperTilt, setFlapperTilt] = useState<number>(0);
  const [activeLedIdx, setActiveLedIdx] = useState<number>(0);
  const [spinSnapshot, setSpinSnapshot] = useState<SpinSnapshot | null>(null);
  const [upgradeResult, setUpgradeResult] = useState<{
    won: boolean;
    wonItem: InventoryItem | null;
    chancePct: number;
    text: string;
  } | null>(null);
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
        text: `Успешный апгрейд! Получен ${res.wonItem.weapon} | ${res.wonItem.skinName} (${res.wonItem.price.toLocaleString('ru-RU')})`,
      });
      setSelectedSourceId(res.wonItem.instanceId);
    } else {
      triggerSound('upgrade_fail');
      setUpgradeResult({
        won: false,
        wonItem: null,
        chancePct: res.chancePct,
        text: 'Апгрейд не прошёл. Попробуйте другой скин или увеличьте шанс.',
      });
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

      // Compute cumulative clockwise Wheel of Fortune rotation so res.landedDeg stops dead-center under top flapper
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const instantSpin = fastMode || prefersReducedMotion;
      const extraTurns = instantSpin ? 2 : 7;
      const startDeg = needleDeg;
      const targetWheelDeg = computeFortuneWheelTargetRotation(
        startDeg,
        res.landedDeg,
        extraTurns
      );
      targetDegRef.current = targetWheelDeg;

      const duration = instantSpin ? 520 : 4800;
      const startTime = performance.now();
      let lastPegIdx = Math.floor(startDeg / 10);
      let lastTickSoundAt = 0;
      let currentTilt = 0;

      const stepFrame = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / duration);
        // Smooth high-inertia casino wheel deceleration (fast blastoff -> suspenseful final pegs)
        const eased = 1 - Math.pow(1 - progress, 4.15);
        const curDeg = startDeg + (targetWheelDeg - startDeg) * eased;
        setNeedleDeg(curDeg);

        const curPegIdx = Math.floor(curDeg / 10);
        if (curPegIdx > lastPegIdx) {
          lastPegIdx = curPegIdx;
          const speedFactor = Math.max(0.42, 1 - progress * 0.65);
          currentTilt = -28 * speedFactor;
          setActiveLedIdx(curPegIdx % 36);
          if (now - lastTickSoundAt >= 42) {
            lastTickSoundAt = now;
            triggerSound('case_tick', { pitch: Math.round(680 - progress * 210) });
          }
        } else {
          currentTilt *= 0.78;
          if (Math.abs(currentTilt) < 0.4) currentTilt = 0;
        }
        setFlapperTilt(currentTilt);

        if (progress < 1) {
          rafSpinRef.current = window.requestAnimationFrame(stepFrame);
        } else {
          rafSpinRef.current = null;
          setNeedleDeg(targetWheelDeg);
          setFlapperTilt(0);
          if (pendingResultRef.current) {
            finalizeSpin(pendingResultRef.current);
          }
        }
      };

      rafSpinRef.current = window.requestAnimationFrame(stepFrame);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ошибка апгрейда');
      setIsSpinning(false);
      setFlapperTilt(0);
      setSpinSnapshot(null);
      pendingResultRef.current = null;
    }
  };

  const handleSkipSpin = () => {
    if (!isSpinning || !pendingResultRef.current) return;
    setNeedleDeg(targetDegRef.current);
    setFlapperTilt(0);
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

  // Precision Wheel of Fortune Geometry (150, 150 center, R=112)
  const wheelCenter = 150;
  const wheelArcRadius = 112;
  const circumference = 2 * Math.PI * wheelArcRadius;
  const displayChance = upgradeResult?.chancePct ?? spinSnapshot?.chancePct ?? chancePct;
  const spanDeg = (displayChance / 100) * 360;
  const halfSpanDeg = spanDeg / 2;
  const greenStroke = (displayChance / 100) * circumference;
  // SVG circle stroke starts at 3 o'clock (+90° from top). Rotating by (90 - halfSpanDeg)
  // centers the emerald winning wedge symmetrically at 6 o'clock (180° bottom) on the unrotated wheel!
  const liquidStartRotate = 90 - halfSpanDeg;
  const wedgeRad = (Math.min(359.5, spanDeg) * Math.PI) / 180;
  const wedgeX2 = wheelCenter + wheelArcRadius * Math.cos(wedgeRad);
  const wedgeY2 = wheelCenter + wheelArcRadius * Math.sin(wedgeRad);
  const wedgeLargeArc = spanDeg > 180 ? 1 : 0;
  const wedgePathD =
    displayChance > 0
      ? `M ${wheelCenter} ${wheelCenter} L ${wheelCenter + wheelArcRadius} ${wheelCenter} A ${wheelArcRadius} ${wheelArcRadius} 0 ${wedgeLargeArc} 1 ${wedgeX2.toFixed(2)} ${wedgeY2.toFixed(2)} Z`
      : '';

  const activeMultDisplay =
    shownSource && shownTarget
      ? (shownTarget.basePrice / Math.max(1, shownSource.price)).toFixed(2)
      : activeLeftTab === 'balance' && shownBalanceStake > 0 && shownTarget
      ? (shownTarget.basePrice / Math.max(1, shownBalanceStake)).toFixed(2)
      : null;

  return (
    <div className="p-4 md:p-5 pb-20 md:pb-8 max-w-[1140px] mx-auto space-y-4 relative z-10">
      {/* Header Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <h1 className="font-display text-[28px] font-bold tracking-wider text-white uppercase leading-none drop-shadow-[0_4px_16px_rgba(0,0,0,0.75)]">
            КОЛЕСО АПГРЕЙДА
          </h1>
          {isAuthenticated && levelLuckBonusPct > 0 && (
            <span className="text-[11px] font-mono-num text-[#34d399] font-semibold">
              +{levelLuckBonusPct}% бонус уровня
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono-num text-slate-300">
          <Sparkles className="w-3.5 h-3.5 text-[#f59e0b]" />
          <span>Коэффициент до x25 · До 80% шанса</span>
        </div>
      </header>

      {/* Main 4K Wheel of Fortune Vault Arena */}
      <section className="bb-stage-4k bb-grid-mesh rounded-[4px] px-4 md:px-7 pt-3.5 pb-6 relative overflow-hidden">
        {/* Dynamic Ambient Spotlight + Volumetric Overhead Beam */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-500"
          style={{
            background: upgradeResult?.won
              ? 'radial-gradient(circle at 50% 46%, rgba(52,211,153,0.28) 0%, rgba(16,185,129,0.08) 38%, transparent 66%)'
              : upgradeResult && !upgradeResult.won
              ? 'radial-gradient(circle at 50% 46%, rgba(239,68,68,0.24) 0%, transparent 64%)'
              : isSpinning
              ? 'radial-gradient(circle at 50% 46%, rgba(245,158,11,0.18) 0%, rgba(52,211,153,0.12) 40%, transparent 68%)'
              : 'radial-gradient(circle at 50% 46%, rgba(16,185,129,0.11) 0%, rgba(245,158,11,0.06) 36%, transparent 66%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[270px] opacity-65"
          style={{
            background:
              'conic-gradient(from 180deg at 50% 0%, transparent 152deg, rgba(251,191,36,0.09) 172deg, rgba(255,255,255,0.14) 180deg, rgba(52,211,153,0.09) 188deg, transparent 208deg)',
          }}
        />

        {/* Centered BROWNBEAR HUD Bracket Crest */}
        <div className="flex justify-center mb-3 relative z-10">
          <div className="bb-hud-crest">
            <span className="font-display text-[15px] font-bold tracking-[0.22em] text-white uppercase drop-shadow-[0_2px_10px_rgba(224,83,60,0.28)]">
              BROWN<span className="text-[#e0533c]">BEAR</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px_1fr] gap-5 items-start relative z-10">
          {/* Left Source Slot (h-[234px] aligned symmetrically with the 344px Turbine Wheel) */}
          <div className="bb-slot-3d rounded-[4px] p-3.5 h-[234px] lg:mt-[38px] flex flex-col justify-between text-center relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-4 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/25 to-transparent"
            />
            {!isAuthenticated ? (
              <div className="h-full flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                <WeaponSilhouette className="w-36 h-16" />
                <div className="font-bold text-slate-300 leading-tight">
                  Войдите в аккаунт,
                  <br />
                  чтобы выбрать скин
                </div>
              </div>
            ) : activeLeftTab === 'inventory' ? (
              shownSource ? (
                <>
                  <div
                    className="pointer-events-none absolute inset-0 opacity-30"
                    style={{
                      background: `radial-gradient(circle at 50% 45%, ${RARITY_META[shownSource.rarity].color}55 0%, transparent 68%)`,
                    }}
                  />
                  {/* Top Bar: Price + Clear X */}
                  <div className="flex items-center justify-between relative z-10">
                    <div className="font-mono-num text-xs font-bold text-slate-100 inline-flex items-center gap-1">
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

                  {/* Center Artwork + Name */}
                  <div className="flex flex-col items-center justify-center relative z-10">
                    <div className="w-40 h-24 mb-1">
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
                    <div className="text-[11px] text-[#9aa1ad] leading-tight">
                      {shownSource.weapon}
                    </div>
                    <div className="text-xs font-bold text-white truncate max-w-full">
                      {shownSource.skinName} [{shownSource.wear}]
                    </div>
                  </div>

                  {/* Bottom Bar: Итого + Total Price */}
                  <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] relative z-10 text-xs">
                    <span className="text-slate-400 font-medium">Итого</span>
                    <span className="font-mono-num font-bold text-[#34a86e] inline-flex items-center gap-1">
                      <span>{shownSource.price.toLocaleString('ru-RU')}</span>
                      <BearCoinIcon className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </>
              ) : (
                <div className="h-full flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                  <WeaponSilhouette className="w-36 h-16" />
                  <div className="font-bold text-slate-200 leading-tight">
                    Выберите скин
                    <br />
                    для улучшения
                  </div>
                </div>
              )
            ) : (
              <div className="h-full flex flex-col justify-between relative z-10">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-300">Ставка балансом</span>
                  <span className="font-mono-num text-slate-400">
                    Макс: {Math.floor(balance).toLocaleString('ru-RU')}
                  </span>
                </div>
                <div className="space-y-3">
                  <input
                    type="range"
                    min={10}
                    max={Math.max(100, Math.floor(balance))}
                    step={10}
                    disabled={isSpinning}
                    value={Math.min(shownBalanceStake, Math.max(100, balance))}
                    onChange={(e) => {
                      setSpinSnapshot(null);
                      setUpgradeResult(null);
                      setBalanceStake(Number(e.target.value));
                    }}
                    aria-label="Сумма ставки с баланса"
                    className="w-full accent-[#2ca36c]"
                  />
                  <div className="flex items-center justify-center gap-2">
                    <input
                      type="number"
                      min={10}
                      max={Math.max(10, Math.floor(balance))}
                      disabled={isSpinning}
                      value={shownBalanceStake}
                      onChange={(e) => {
                        setSpinSnapshot(null);
                        setUpgradeResult(null);
                        setBalanceStake(Math.max(0, Number(e.target.value)));
                      }}
                      className="w-28 px-2.5 py-1.5 rounded-[2px] bb-input text-center font-mono-num text-sm font-bold"
                    />
                    <BearCoinIcon className="w-4 h-4" />
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-xs">
                  <span className="text-slate-400 font-medium">Итого</span>
                  <span className="font-mono-num font-bold text-[#34a86e] inline-flex items-center gap-1">
                    <span>{shownBalanceStake.toLocaleString('ru-RU')}</span>
                    <BearCoinIcon className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Center 4K Monumental Casino-Vault Turbine Wheel */}
          <div className="flex flex-col items-center relative">
            {/* Animated Plasma Conduits linking Left & Right Pedestals to the Stator Clamps */}
            <div
              aria-hidden="true"
              className="hidden lg:block pointer-events-none absolute top-[168px] -left-7 w-9 h-[3px] rounded-full overflow-hidden bg-black/50 border border-white/[0.08]"
            >
              <div
                className="bb-conduit-flow w-full h-full"
                style={{
                  backgroundImage:
                    displayChance > 0
                      ? 'repeating-linear-gradient(90deg, transparent 0px, #34d399 8px, #fbbf24 14px, transparent 22px)'
                      : 'repeating-linear-gradient(90deg, transparent 0px, rgba(52,211,153,0.45) 8px, transparent 18px)',
                }}
              />
            </div>
            <div
              aria-hidden="true"
              className="hidden lg:block pointer-events-none absolute top-[168px] -right-7 w-9 h-[3px] rounded-full overflow-hidden bg-black/50 border border-white/[0.08]"
            >
              <div
                className="bb-conduit-flow w-full h-full"
                style={{
                  backgroundImage:
                    displayChance > 0
                      ? 'repeating-linear-gradient(90deg, transparent 0px, #fbbf24 8px, #34d399 14px, transparent 22px)'
                      : 'repeating-linear-gradient(90deg, transparent 0px, rgba(251,191,36,0.45) 8px, transparent 18px)',
                }}
              />
            </div>

            <div className="relative w-[296px] h-[296px] sm:w-[344px] sm:h-[344px] flex items-center justify-center drop-shadow-[0_28px_56px_rgba(0,0,0,0.95)]">
              {/* Stationary Outer Serrated Gear Stator, 4 Cardinal Clamps & 36 Recessed Stadium Bulbs */}
              <svg viewBox="0 0 340 340" className="absolute inset-0 w-full h-full pointer-events-none">
                <defs>
                  <linearGradient id="fortuneHousingMetal" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#94a3b8" />
                    <stop offset="22%" stopColor="#334155" />
                    <stop offset="52%" stopColor="#141821" />
                    <stop offset="78%" stopColor="#28303d" />
                    <stop offset="100%" stopColor="#64748b" />
                  </linearGradient>
                  <linearGradient id="fortuneGoldTrim" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fde68a" />
                    <stop offset="45%" stopColor="#d97706" />
                    <stop offset="100%" stopColor="#78350f" />
                  </linearGradient>
                  <radialGradient id="wheelGlowAura" cx="50%" cy="50%" r="52%">
                    <stop
                      offset="62%"
                      stopColor={
                        upgradeResult?.won
                          ? 'rgba(52,211,153,0.42)'
                          : upgradeResult && !upgradeResult.won
                          ? 'rgba(239,68,68,0.34)'
                          : isSpinning
                          ? 'rgba(251,191,36,0.28)'
                          : 'rgba(52,211,153,0.18)'
                      }
                    />
                    <stop offset="100%" stopColor="transparent" />
                  </radialGradient>
                </defs>

                {/* Reactive outer bezel glow halo */}
                <circle cx="170" cy="170" r="168" fill="url(#wheelGlowAura)" />

                {/* 48 Serrated Milled Gear Teeth on Outer Stator Rim */}
                {Array.from({ length: 48 }).map((_, idx) => {
                  const angle = (idx / 48) * Math.PI * 2;
                  const x1 = 170 + Math.cos(angle) * 159;
                  const y1 = 170 + Math.sin(angle) * 159;
                  const x2 = 170 + Math.cos(angle) * 165;
                  const y2 = 170 + Math.sin(angle) * 165;
                  return (
                    <line
                      key={`gear_${idx}`}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={idx % 4 === 0 ? '#94a3b8' : '#475569'}
                      strokeWidth={idx % 4 === 0 ? 4.2 : 2.6}
                      strokeLinecap="butt"
                    />
                  );
                })}

                {/* Heavy Chamfered Titanium Stator Casing */}
                <circle
                  cx="170"
                  cy="170"
                  r="154"
                  fill="#0d1016"
                  stroke="url(#fortuneHousingMetal)"
                  strokeWidth="15"
                />
                {/* Outer specular rim highlight & recessed gold accent fillet */}
                <circle
                  cx="170"
                  cy="170"
                  r="161"
                  fill="none"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="1"
                />
                <circle
                  cx="170"
                  cy="170"
                  r="146.5"
                  fill="none"
                  stroke="url(#fortuneGoldTrim)"
                  strokeWidth="1.6"
                  strokeOpacity="0.65"
                />
                <circle
                  cx="170"
                  cy="170"
                  r="143"
                  fill="none"
                  stroke="rgba(0,0,0,0.9)"
                  strokeWidth="3"
                />

                {/* 4 Heavy Bolted Cardinal Armor Clamps (12, 3, 6, 9 o'clock) */}
                {[0, 90, 180, 270].map((deg) => (
                  <g key={`clamp_${deg}`} transform={`rotate(${deg} 170 170)`}>
                    <rect
                      x="157"
                      y="6"
                      width="26"
                      height="18"
                      rx="3"
                      fill="url(#fortuneHousingMetal)"
                      stroke="rgba(255,255,255,0.24)"
                      strokeWidth="0.9"
                    />
                    <circle cx="163" cy="15" r="2.2" fill="#0f172a" stroke="#94a3b8" strokeWidth="0.8" />
                    <circle cx="177" cy="15" r="2.2" fill="#0f172a" stroke="#94a3b8" strokeWidth="0.8" />
                  </g>
                ))}

                {/* 36 Stadium LED Bulb Housings (Recessed Collar + Glowing Core) */}
                {Array.from({ length: 36 }).map((_, idx) => {
                  const angle = (idx / 36) * Math.PI * 2 - Math.PI / 2;
                  const lx = 170 + Math.cos(angle) * 154;
                  const ly = 170 + Math.sin(angle) * 154;
                  const isLit = isSpinning
                    ? idx === activeLedIdx ||
                      (idx + 12) % 36 === activeLedIdx ||
                      (idx + 24) % 36 === activeLedIdx ||
                      (idx + 1) % 36 === activeLedIdx
                    : upgradeResult?.won
                    ? true
                    : upgradeResult && !upgradeResult.won
                    ? idx % 2 === 0
                    : idx % 3 === 0;
                  const ledColor = upgradeResult?.won
                    ? '#34d399'
                    : upgradeResult && !upgradeResult.won
                    ? '#ef4444'
                    : isLit
                    ? idx % 6 === 0
                      ? '#34d399'
                      : '#fbbf24'
                    : '#1e293b';
                  return (
                    <g key={`led_${idx}`}>
                      <circle cx={lx} cy={ly} r="4.1" fill="#080a0f" stroke="rgba(255,255,255,0.14)" strokeWidth="0.6" />
                      <circle
                        cx={lx}
                        cy={ly}
                        r={isLit ? 2.5 : 1.7}
                        fill={ledColor}
                        opacity={isLit ? 0.96 : 0.45}
                      />
                    </g>
                  );
                })}
              </svg>

              {/* Rotating Physical 4K Fortune Turbine Wheel (60fps rAF rotation) */}
              <div
                data-testid="upgrade-needle"
                data-deg={needleDeg}
                data-landed-deg={lastLandedDeg}
                className="w-[248px] h-[248px] sm:w-[288px] sm:h-[288px] rounded-full will-change-transform"
                style={{
                  transform: `rotate(${needleDeg}deg)`,
                }}
              >
                <svg viewBox="0 0 300 300" className="w-full h-full">
                  <defs>
                    <radialGradient id="dialInnerBg" cx="50%" cy="38%" r="65%">
                      <stop
                        offset="0%"
                        stopColor={
                          upgradeResult?.won
                            ? '#194a36'
                            : upgradeResult && !upgradeResult.won
                            ? '#441d27'
                            : '#2b3242'
                        }
                      />
                      <stop offset="100%" stopColor="#0f131a" />
                    </radialGradient>
                    <linearGradient id="sectorSteel" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="rgba(148,163,184,0.16)" />
                      <stop offset="50%" stopColor="rgba(51,65,85,0.12)" />
                      <stop offset="100%" stopColor="rgba(15,23,42,0.22)" />
                    </linearGradient>
                    <linearGradient id="sectorCarbon" x1="0%" y1="100%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="rgba(9,12,18,0.62)" />
                      <stop offset="100%" stopColor="rgba(24,29,39,0.42)" />
                    </linearGradient>
                    <linearGradient id="dialBezelMetal" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#64748b" />
                      <stop offset="45%" stopColor="#1f2530" />
                      <stop offset="100%" stopColor="#475569" />
                    </linearGradient>
                    <linearGradient id="liquidArcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#059669" />
                      <stop offset="48%" stopColor="#34d399" />
                      <stop offset="100%" stopColor="#6ee7b7" />
                    </linearGradient>
                    <radialGradient id="winWedgeFill" cx="50%" cy="50%" r="55%">
                      <stop offset="0%" stopColor="rgba(16,185,129,0.14)" />
                      <stop offset="58%" stopColor="rgba(52,211,153,0.34)" />
                      <stop offset="100%" stopColor="rgba(5,150,105,0.58)" />
                    </radialGradient>
                    <filter id="arcGlow" x="-25%" y="-25%" width="150%" height="150%">
                      <feDropShadow
                        dx="0"
                        dy="0"
                        stdDeviation="5.5"
                        floodColor="#34d399"
                        floodOpacity="0.92"
                      />
                    </filter>
                    <filter id="liquidBlur" x="-30%" y="-30%" width="160%" height="160%">
                      <feGaussianBlur stdDeviation="6.5" />
                    </filter>
                  </defs>

                  {/* Wheel Base Metallic Disc */}
                  <circle cx="150" cy="150" r="134" fill="url(#dialInnerBg)" />

                  {/* 24 Brushed Titanium & Carbon Radial Turbine Segments + Gold Milled Ribs */}
                  {Array.from({ length: 24 }).map((_, i) => {
                    const a1 = (i / 24) * Math.PI * 2 - Math.PI / 2;
                    const a2 = ((i + 1) / 24) * Math.PI * 2 - Math.PI / 2;
                    const r = 119;
                    const x1 = 150 + Math.cos(a1) * r;
                    const y1 = 150 + Math.sin(a1) * r;
                    const x2 = 150 + Math.cos(a2) * r;
                    const y2 = 150 + Math.sin(a2) * r;
                    return (
                      <path
                        key={`sec_${i}`}
                        d={`M 150 150 L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`}
                        fill={i % 2 === 0 ? 'url(#sectorSteel)' : 'url(#sectorCarbon)'}
                        stroke={i % 3 === 0 ? 'rgba(251,191,36,0.28)' : 'rgba(255,255,255,0.08)'}
                        strokeWidth={i % 3 === 0 ? '1' : '0.65'}
                      />
                    );
                  })}

                  {/* Outer Wheel Rim Track + Gold Calibration Rail */}
                  <circle
                    cx="150"
                    cy="150"
                    r={wheelArcRadius}
                    fill="none"
                    stroke="url(#dialBezelMetal)"
                    strokeWidth="17"
                  />
                  <circle
                    cx="150"
                    cy="150"
                    r="102"
                    fill="none"
                    stroke="rgba(251,191,36,0.22)"
                    strokeWidth="1"
                    strokeDasharray="6 4"
                  />

                  {/* Standby Calibration Arcs when awaiting selection (never affects upgrade-win-arc testid) */}
                  {displayChance <= 0 && (
                    <g opacity="0.82">
                      <circle
                        cx="150"
                        cy="150"
                        r={wheelArcRadius}
                        fill="none"
                        stroke="#34d399"
                        strokeWidth="7"
                        strokeOpacity="0.48"
                        strokeDasharray="95 610"
                        strokeLinecap="round"
                        transform="rotate(42 150 150)"
                      />
                      <circle
                        cx="150"
                        cy="150"
                        r={wheelArcRadius}
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth="5"
                        strokeOpacity="0.42"
                        strokeDasharray="72 633"
                        strokeLinecap="round"
                        transform="rotate(222 150 150)"
                      />
                    </g>
                  )}

                  {/* Active Spinning Emerald Plasma Winning Wedge + Laser Edges */}
                  {displayChance > 0 && (
                    <g
                      data-testid="upgrade-win-arc"
                      data-chance={displayChance.toFixed(2)}
                      style={{
                        transform: `rotate(${liquidStartRotate}deg)`,
                        transformOrigin: '150px 150px',
                        transition: isSpinning
                          ? 'none'
                          : 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    >
                      {/* Conical Emerald Plasma Wedge inside the Wheel */}
                      <path
                        d={wedgePathD}
                        fill="url(#winWedgeFill)"
                        stroke="#6ee7b7"
                        strokeWidth="1.6"
                      />
                      {/* Glowing Edge Boundary Laser Rays */}
                      <line
                        x1="150"
                        y1="150"
                        x2={150 + wheelArcRadius}
                        y2="150"
                        stroke="#a7f3d0"
                        strokeWidth="1.5"
                        strokeOpacity="0.82"
                      />
                      <line
                        x1="150"
                        y1="150"
                        x2={wedgeX2}
                        y2={wedgeY2}
                        stroke="#a7f3d0"
                        strokeWidth="1.5"
                        strokeOpacity="0.82"
                      />
                      {/* Outer Emerald Plasma Bloom */}
                      <circle
                        cx="150"
                        cy="150"
                        r={wheelArcRadius}
                        fill="none"
                        stroke="#34d399"
                        strokeWidth="22"
                        strokeOpacity="0.35"
                        strokeDasharray={`${greenStroke} ${circumference}`}
                        strokeLinecap="round"
                        filter="url(#liquidBlur)"
                        style={{
                          transition: 'stroke-dasharray 460ms cubic-bezier(0.22, 1, 0.36, 1)',
                        }}
                      />
                      {/* Main Vivid Emerald Neon Track */}
                      <circle
                        cx="150"
                        cy="150"
                        r={wheelArcRadius}
                        fill="none"
                        stroke="url(#liquidArcGrad)"
                        strokeWidth="14"
                        strokeDasharray={`${greenStroke} ${circumference}`}
                        strokeLinecap="round"
                        filter="url(#arcGlow)"
                        style={{
                          transition: 'stroke-dasharray 460ms cubic-bezier(0.22, 1, 0.36, 1)',
                        }}
                      />
                      {/* White-hot Plasma Core Filament */}
                      <circle
                        cx="150"
                        cy="150"
                        r={wheelArcRadius}
                        fill="none"
                        stroke="#d1fae5"
                        strokeWidth="3.4"
                        strokeOpacity="0.88"
                        strokeDasharray={`${greenStroke} ${circumference}`}
                        strokeLinecap="round"
                        style={{
                          transition: 'stroke-dasharray 460ms cubic-bezier(0.22, 1, 0.36, 1)',
                        }}
                      />
                    </g>
                  )}

                  {/* Fine 72 Precision Vernier Ticks */}
                  {Array.from({ length: 72 }).map((_, idx) => {
                    const angle = (idx / 72) * Math.PI * 2 - Math.PI / 2;
                    const inner = idx % 6 === 0 ? 120 : 124;
                    const outer = 129;
                    return (
                      <line
                        key={`tick_${idx}`}
                        x1={150 + Math.cos(angle) * inner}
                        y1={150 + Math.sin(angle) * inner}
                        x2={150 + Math.cos(angle) * outer}
                        y2={150 + Math.sin(angle) * outer}
                        stroke={
                          idx % 6 === 0
                            ? 'rgba(253,230,138,0.68)'
                            : 'rgba(255,255,255,0.22)'
                        }
                        strokeWidth={idx % 6 === 0 ? 1.6 : 0.9}
                      />
                    );
                  })}

                  {/* 36 Machined Metallic Pegs (Gold & Brushed Chrome) that Strike the Top Flapper */}
                  {Array.from({ length: 36 }).map((_, idx) => {
                    const angle = (idx / 36) * Math.PI * 2 - Math.PI / 2;
                    const px = 150 + Math.cos(angle) * 124.5;
                    const py = 150 + Math.sin(angle) * 124.5;
                    return (
                      <g key={`peg_${idx}`}>
                        <circle cx={px} cy={py} r="3.4" fill="#07090d" stroke="rgba(255,255,255,0.16)" strokeWidth="0.5" />
                        <circle
                          cx={px}
                          cy={py}
                          r="2.2"
                          fill={idx % 3 === 0 ? '#fbbf24' : '#e2e8f0'}
                        />
                        <circle cx={px - 0.5} cy={py - 0.5} r="0.7" fill="#ffffff" opacity="0.8" />
                      </g>
                    );
                  })}

                  {/* Wheel Degree Orientation Markers */}
                  <text
                    x="150"
                    y="48"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="rgba(253,230,138,0.75)"
                    fontSize="8.5"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    0%
                  </text>
                  <text
                    x="48"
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
                    x="252"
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
                </svg>
              </div>

              {/* Counter-Rotating Inner Gyroscopic Vernier Gear Ring */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-[158px] h-[158px] sm:w-[172px] sm:h-[172px] rounded-full z-15 will-change-transform"
                style={{
                  transform: `rotate(${-needleDeg * 0.42}deg)`,
                }}
              >
                <svg viewBox="0 0 180 180" className="w-full h-full">
                  <circle
                    cx="90"
                    cy="90"
                    r="84"
                    fill="none"
                    stroke="rgba(251,191,36,0.35)"
                    strokeWidth="2"
                    strokeDasharray="10 6 3 6"
                  />
                  {Array.from({ length: 24 }).map((_, idx) => {
                    const angle = (idx / 24) * Math.PI * 2;
                    return (
                      <line
                        key={`gyro_${idx}`}
                        x1={90 + Math.cos(angle) * 77}
                        y1={90 + Math.sin(angle) * 77}
                        x2={90 + Math.cos(angle) * 82}
                        y2={90 + Math.sin(angle) * 82}
                        stroke={idx % 2 === 0 ? 'rgba(52,211,153,0.55)' : 'rgba(255,255,255,0.28)'}
                        strokeWidth="1.4"
                      />
                    );
                  })}
                </svg>
              </div>

              {/* Fixed Top 12-O'Clock Spring-Loaded Gold/Ruby Flapper + Laser Sightline */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center"
              >
                {/* Vertical amber target laser hair terminating cleanly at the rim pegs */}
                <div className="absolute top-10 w-[1.5px] h-7 bg-gradient-to-b from-[#fbbf24] via-[#fde047]/65 to-transparent" />
                <div className="w-8 h-3.5 rounded-t-[4px] bg-gradient-to-b from-[#94a3b8] via-[#334155] to-[#0f172a] border border-white/30 shadow-[0_6px_14px_rgba(0,0,0,0.85)] flex items-center justify-around px-1">
                  <span className="w-1 h-1 rounded-full bg-amber-300" />
                  <span className="w-1 h-1 rounded-full bg-amber-300" />
                </div>
                <svg
                  viewBox="0 0 32 48"
                  className="w-8 h-12 -mt-1 origin-[16px_7px] drop-shadow-[0_8px_16px_rgba(245,158,11,0.9)]"
                  style={{ transform: `rotate(${flapperTilt}deg)` }}
                >
                  <circle cx="16" cy="8" r="6" fill="#92400e" stroke="#fde68a" strokeWidth="1.6" />
                  <circle cx="16" cy="8" r="2.2" fill="#fef08a" />
                  <polygon points="16,46 26,13 16,6 6,13" fill="#d97706" />
                  <polygon points="16,46 16,6 26,13" fill="#fde047" opacity="0.92" />
                  <polygon points="16,46 12,15 16,11 20,15" fill="#ffffff" opacity="0.28" />
                </svg>
              </div>

              {/* Stationary Center 3D Sapphire-Glass Dome HUD Hub */}
              <div
                className="pointer-events-none absolute w-[134px] h-[134px] sm:w-[144px] sm:h-[144px] rounded-full flex flex-col items-center justify-center text-center px-3 z-20 overflow-hidden"
                style={{
                  background:
                    upgradeResult?.won
                      ? 'radial-gradient(circle at 50% 30%, #1f5c43 0%, #0e1718 78%)'
                      : upgradeResult && !upgradeResult.won
                      ? 'radial-gradient(circle at 50% 30%, #52202c 0%, #13141a 78%)'
                      : 'radial-gradient(circle at 50% 26%, #313b4d 0%, #10141c 82%)',
                  border: upgradeResult?.won
                    ? '2.5px solid rgba(52,211,153,0.85)'
                    : upgradeResult && !upgradeResult.won
                    ? '2.5px solid rgba(239,68,68,0.75)'
                    : isSpinning
                    ? '2.5px solid rgba(251,191,36,0.65)'
                    : '2.5px solid rgba(255,255,255,0.22)',
                  boxShadow:
                    '0 18px 38px rgba(0,0,0,0.92), inset 0 3px 12px rgba(255,255,255,0.18), inset 0 -10px 20px rgba(0,0,0,0.75)',
                }}
              >
                {/* 3D Sapphire Dome Upper Crescent Specular Reflection */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-6 inset-x-3 h-16 rounded-full opacity-35"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 100%)',
                  }}
                />
                <ChevronsUp
                  aria-hidden="true"
                  className={`w-11 h-11 absolute opacity-10 ${
                    upgradeResult?.won ? 'text-[#34d399]' : 'text-white'
                  }`}
                />
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider leading-tight relative z-10 ${
                    upgradeResult?.won
                      ? 'text-[#6ee7b7]'
                      : upgradeResult && !upgradeResult.won
                      ? 'text-red-300'
                      : 'text-slate-300'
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
                <span
                  data-testid="upgrade-chance"
                  className="font-mono-num text-[28px] sm:text-[30px] font-extrabold tracking-tight text-white tabular-nums leading-none mt-1 relative z-10 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]"
                >
                  {displayChance.toFixed(2)}%
                </span>
                {activeMultDisplay && (
                  <span className="mt-1.5 px-2 py-0.5 rounded-[2px] bg-amber-400/15 border border-amber-300/35 font-mono-num text-[10px] font-bold text-[#fde047] relative z-10">
                    ×{activeMultDisplay}
                  </span>
                )}
              </div>
            </div>

            {/* Action Buttons Below Dial */}
            {!isAuthenticated ? (
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className="bb-btn-emerald bb-cta-shine bb-tactile px-6 py-2.5 rounded-[3px] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>ВОЙТИ В АККАУНТ</span>
                </button>
              </div>
            ) : upgradeResult?.won ? (
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleChainUpgrade}
                  className="bb-btn-emerald bb-cta-shine bb-tactile px-4 py-2.5 rounded-[3px] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                >
                  <ChevronsUp className="w-4 h-4" />
                  <span>УЛУЧШИТЬ СКИН</span>
                </button>
                <button
                  type="button"
                  onClick={handleClaimUpgradeSkin}
                  className="bb-tactile px-4 py-2.5 rounded-[3px] bg-gradient-to-b from-[#343a46] to-[#262b34] hover:from-[#3f4654] hover:to-[#2e343f] border border-white/12 text-slate-100 text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  ЗАБРАТЬ СКИН
                </button>
              </div>
            ) : isSpinning ? (
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSkipSpin}
                  className="bb-btn-emerald bb-cta-shine bb-tactile px-8 py-2.5 rounded-[3px] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                >
                  <FastForward className="w-4 h-4" />
                  <span>ПРОПУСТИТЬ</span>
                </button>
              </div>
            ) : (
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleUpgrade}
                  disabled={chancePct <= 0 || !selectedTarget}
                  className="bb-btn-emerald bb-cta-shine bb-tactile px-8 py-2.5 rounded-[3px] disabled:opacity-45 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                >
                  <ChevronsUp className="w-4 h-4" />
                  <span>УЛУЧШИТЬ</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFastMode((v) => !v)}
                  aria-label="Быстрый режим апгрейда"
                  aria-pressed={fastMode}
                  title={fastMode ? 'Быстрый режим (Молния): ВКЛ' : 'Быстрый режим (Молния): ВЫКЛ'}
                  className={`bb-tactile w-10 h-[38px] rounded-[3px] border flex items-center justify-center cursor-pointer ${
                    fastMode
                      ? 'bg-gradient-to-b from-[#fbbf24] to-[#d97706] border-[#fde68a]/60 text-slate-950 shadow-[0_0_18px_rgba(245,158,11,0.55)]'
                      : 'bg-gradient-to-b from-[#333843] to-[#262a33] border-white/[0.1] text-slate-300 hover:text-white hover:border-white/25'
                  }`}
                >
                  <Zap className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Right Target Slot + Multipliers Directly Underneath (h-[234px] equal to left slot) */}
          <div className="lg:mt-[38px]">
            <div className="bb-slot-3d rounded-[4px] p-3.5 h-[234px] flex flex-col justify-between text-center relative overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-4 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/25 to-transparent"
              />
              {!isAuthenticated ? (
                <div className="h-full flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                  <WeaponSilhouette className="w-36 h-16" />
                  <span className="font-bold text-slate-300 leading-tight">
                    Авторизуйтесь для
                    <br />
                    выбора цели
                  </span>
                </div>
              ) : shownTarget ? (
                <>
                  <div
                    className="pointer-events-none absolute inset-0 opacity-35"
                    style={{
                      background: `radial-gradient(circle at 50% 45%, ${RARITY_META[shownTarget.rarity].color}66 0%, transparent 68%)`,
                    }}
                  />
                  {/* Top Bar: Price + Clear X */}
                  <div className="flex items-center justify-between relative z-10">
                    <div className="font-mono-num text-xs font-bold text-slate-100 inline-flex items-center gap-1">
                      <span>{shownTarget.basePrice.toLocaleString('ru-RU')}</span>
                      <BearCoinIcon className="w-3.5 h-3.5" />
                    </div>
                    <button
                      type="button"
                      disabled={isSpinning}
                      onClick={() => {
                        setSelectedTargetId(null);
                        setActiveMultiplier(null);
                        setSpinSnapshot(null);
                        setUpgradeResult(null);
                        setNeedleDeg(IDLE_NEEDLE_DEG);
                      }}
                      aria-label="Убрать целевой скин"
                      className="bb-tactile p-1 rounded-[3px] text-slate-400 hover:text-white hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Center Artwork + Name */}
                  <div className="flex flex-col items-center justify-center relative z-10">
                    <div className="w-40 h-24 mb-1">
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
                    <div className="text-[11px] text-[#9aa1ad] leading-tight">
                      {shownTarget.weapon}
                    </div>
                    <div className="text-xs font-bold text-white truncate max-w-full">
                      {shownTarget.skinName}
                    </div>
                  </div>

                  {/* Bottom Bar: Итого + Target Price */}
                  <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] relative z-10 text-xs">
                    <span className="text-slate-400 font-medium">Итого</span>
                    <span className="font-mono-num font-bold text-[#34d399] inline-flex items-center gap-1">
                      <span>{shownTarget.basePrice.toLocaleString('ru-RU')}</span>
                      <BearCoinIcon className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </>
              ) : (
                <div className="h-full flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                  <WeaponSilhouette className="w-36 h-16" />
                  <span className="font-bold text-slate-200 leading-tight">
                    Выберите скин
                    <br />
                    для улучшения
                  </span>
                </div>
              )}
            </div>

            <div className="mt-2.5 grid grid-cols-6 gap-1.5">
              {MULTIPLIERS.map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={!isAuthenticated || isSpinning}
                  onClick={() => {
                    setSpinSnapshot(null);
                    setUpgradeResult(null);
                    setNeedleDeg(IDLE_NEEDLE_DEG);
                    pickMultiplier(m);
                  }}
                  className={`bb-tactile h-[38px] rounded-[3px] text-xs font-mono-num font-bold border disabled:opacity-45 cursor-pointer ${
                    isAuthenticated && activeMultiplier === m && inputValue > 0
                      ? 'bg-gradient-to-b from-[#2ca36c] to-[#218154] border-[#34d399]/75 text-white shadow-[0_0_16px_rgba(46,160,102,0.45)]'
                      : 'bg-gradient-to-b from-[#303540] to-[#232730] border-white/[0.08] text-slate-200 hover:border-white/20 hover:text-white shadow-md'
                  }`}
                >
                  X{m}
                </button>
              ))}
            </div>
          </div>
        </div>

        {upgradeResult && (
          <motion.div
            data-testid="upgrade-result-banner"
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.22 }}
            className={`mt-4 p-3.5 rounded-[4px] text-xs font-semibold text-center border relative z-10 shadow-lg ${
              upgradeResult.won
                ? 'bg-gradient-to-r from-[#173529]/90 via-[#1d4032]/90 to-[#173529]/90 border-[#34d399]/55 text-[#6ee7b7]'
                : 'bg-gradient-to-r from-[#361b22]/90 via-[#421f28]/90 to-[#361b22]/90 border-red-500/45 text-red-200'
            }`}
          >
            {upgradeResult.text}
          </motion.div>
        )}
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
