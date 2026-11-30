import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  FastForward,
  PackageOpen,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  AppView,
  CaseDefinition,
  InventoryItem,
  SiteStats,
  SkinDefinition,
} from '../types';
import {
  computeCaseReelProgress,
  CSGO_REEL_DURATION_MS,
  formatWearRu,
  getCaseReelRowSplit,
  RARITY_META,
  shouldTriggerConfettiForCaseDrop,
} from '../lib/gameRules';
import { ThreeCaseStage } from './ThreeCaseStage';
import { WeaponArtwork } from './WeaponArtwork';
import { useSoundEffects } from '../hooks/useSoundEffects';
import { BearCoinIcon, CaseArtwork3D } from './BrandAssets';
import { getCaseCardImage } from '../data/caseAssets';

interface CasesViewProps {
  cases: CaseDefinition[];
  skins: SkinDefinition[];
  balance: number;
  selectedCaseId: string | null;
  siteStats?: SiteStats;
  onNavigate?: (view: AppView) => void;
  onSelectCase: (caseId: string | null) => void;
  onOpenCasesApi: (caseId: string, count: number) => Promise<InventoryItem[]>;
  onSellItemsApi: (instanceIds: string[]) => Promise<void>;
  onCelebrate: (accentColor: string, epic?: boolean) => void;
}

type OpeningPhase = 'preview' | 'shaking' | 'spinning' | 'reveal';

interface CaseReelData {
  index: number;
  wonItem: InventoryItem;
  strip: SkinDefinition[];
  jitterRatio: number;
  durationOffsetMs: number;
}

const WIN_INDEX = 64;
const STRIP_LENGTH = 76;
const SHAKE_DURATION_MS = 1200;
const LOCK_PAUSE_MS = 680;

function getReelGeometry(count: number, isMobile: boolean) {
  if (isMobile) {
    return count === 1
      ? { cardW: 120, cardH: 112, gap: 8, lensSize: 184 }
      : { cardW: 96, cardH: 92, gap: 6, lensSize: 148 };
  }
  if (count === 1) return { cardW: 142, cardH: 132, gap: 10, lensSize: 224 };
  if (count === 2) return { cardW: 126, cardH: 118, gap: 8, lensSize: 196 };
  if (count <= 4) return { cardW: 116, cardH: 110, gap: 8, lensSize: 182 };
  return { cardW: 106, cardH: 100, gap: 6, lensSize: 166 };
}

function getSkinFlavorText(weapon: string, rarity: InventoryItem['rarity']): string {
  if (rarity === 'gold') {
    return `${weapon} редчайшей категории — легендарный трофей арсенала BROWNBEAR с безупречной отделкой клинка.`;
  }
  if (rarity === 'covert') {
    return `${weapon} тайного качества: агрессивный кастомный паттерн и высокая ликвидность на торговой площадке Steam.`;
  }
  if (rarity === 'classified' || rarity === 'restricted') {
    return `Боевой скин ${weapon} с ярким покрытием корпуса — идеально подходит для коллекции или смелого апгрейда.`;
  }
  return `Проверенный образец ${weapon} из коллекции BROWNBEAR — используйте в контрактах обмена или улучшайте в апгрейдере.`;
}

export function CasesView({
  cases,
  skins,
  balance,
  selectedCaseId,
  siteStats,
  onSelectCase,
  onOpenCasesApi,
  onSellItemsApi,
  onCelebrate,
}: CasesViewProps) {
  const { triggerSound } = useSoundEffects();
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [query, setQuery] = useState('');
  const [onlyAffordable, setOnlyAffordable] = useState(false);

  const [openCount, setOpenCount] = useState(1);
  const [phase, setPhase] = useState<OpeningPhase>('preview');
  const [reels, setReels] = useState<CaseReelData[]>([]);
  const [wonItems, setWonItems] = useState<InventoryItem[]>([]);
  const [soldInstanceIds, setSoldInstanceIds] = useState<Set<string>>(() => new Set());
  const [sellingId, setSellingId] = useState<string | null>(null);
  const [activeRevealIdx, setActiveRevealIdx] = useState(0);
  const [hoveredSkinId, setHoveredSkinId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sellToast, setSellToast] = useState<{ amount: number; count: number } | null>(null);
  const [spotlightStage, setSpotlightStage] = useState<'idle' | 'sweep' | 'locking' | 'locked'>(
    'idle'
  );
  const [spinRarityColor, setSpinRarityColor] = useState<string | null>(null);

  const timersRef = useRef<number[]>([]);
  const rafRef = useRef<number>(0);
  const pendingItemsRef = useRef<InventoryItem[]>([]);
  const reelViewportRefs = useRef<Array<HTMLDivElement | null>>([]);
  const reelTrackRefs = useRef<Array<HTMLDivElement | null>>([]);
  const lastTickCardIdxRef = useRef<number>(-1);
  const lastTickSoundAtRef = useRef<number>(0);
  const lockPlayedRef = useRef<boolean>(false);

  const clearAllTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
  };

  useEffect(() => {
    return () => clearAllTimers();
  }, []);

  // Reset opening phase when switching cases
  useEffect(() => {
    clearAllTimers();
    pendingItemsRef.current = [];
    setPhase('preview');
    setSpotlightStage('idle');
    setSpinRarityColor(null);
    setReels([]);
    setWonItems([]);
    setSoldInstanceIds(new Set());
    setSellingId(null);
    setActiveRevealIdx(0);
    setErrorMsg(null);
  }, [selectedCaseId]);

  const skinsById = useMemo(() => new Map(skins.map((s) => [s.id, s])), [skins]);

  const filteredCases = useMemo(() => {
    const min = minPrice ? Number(minPrice) : 0;
    const max = maxPrice ? Number(maxPrice) : Infinity;
    const q = query.trim().toLowerCase();
    return cases.filter((c) => {
      if (c.price < min || c.price > max) return false;
      if (onlyAffordable && c.price > balance) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.collection.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [cases, minPrice, maxPrice, query, onlyAffordable, balance]);

  const groupedCollections = useMemo(() => {
    const groups = new Map<string, CaseDefinition[]>();
    for (const c of filteredCases) {
      const list = groups.get(c.collection) ?? [];
      list.push(c);
      groups.set(c.collection, list);
    }
    return Array.from(groups.entries());
  }, [filteredCases]);

  const activeCase = useMemo(
    () => cases.find((c) => c.id === selectedCaseId) ?? null,
    [cases, selectedCaseId]
  );

  const finalizeReveal = (items: InventoryItem[]) => {
    clearAllTimers();
    setSpotlightStage('idle');
    setWonItems(items);
    setSoldInstanceIds(new Set());
    setSellingId(null);
    setActiveRevealIdx(0);
    setPhase('reveal');
    const hasGoldOrCovert = items.some((it) => it.rarity === 'gold' || it.rarity === 'covert');
    const hasGood = items.some(
      (it) => it.rarity === 'restricted' || it.rarity === 'classified'
    );
    if (hasGoldOrCovert) {
      triggerSound('case_win_legendary', { isRare: true });
    } else if (hasGood) {
      triggerSound('case_win_good');
    } else {
      triggerSound('case_win_bad');
    }
    if (shouldTriggerConfettiForCaseDrop(items)) {
      const best = [...items].sort((a, b) => b.price - a.price)[0];
      onCelebrate(RARITY_META[best.rarity].color, hasGoldOrCovert);
    }
  };

  // Drive all CS:GO reel strips via a single 60fps requestAnimationFrame loop with frame-accurate audio ticks
  useEffect(() => {
    if (phase !== 'spinning' || reels.length === 0) return;

    const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
    const { cardW, gap } = getReelGeometry(reels.length, isMobile);
    const step = cardW + gap;
    const maxReelDuration = reels.reduce(
      (max, r) => Math.max(max, CSGO_REEL_DURATION_MS + r.durationOffsetMs),
      CSGO_REEL_DURATION_MS
    );

    const spinStartPerf = performance.now();
    lastTickCardIdxRef.current = -1;
    lastTickSoundAtRef.current = 0;
    lockPlayedRef.current = false;

    // Pre-measure viewport widths on start so loop avoids layout thrashing
    const viewportWidths = reels.map(
      (_, idx) => reelViewportRefs.current[idx]?.clientWidth || (reels.length === 1 ? 680 : 340)
    );

    let stageFlag: 'sweep' | 'locking' | 'locked' = 'sweep';

    const stepFrame = (now: number) => {
      const elapsed = now - spinStartPerf;

      if (elapsed >= 5600 && stageFlag !== 'locked') {
        stageFlag = 'locked';
        setSpotlightStage('locked');
      } else if (elapsed >= 3600 && elapsed < 5600 && stageFlag !== 'locking') {
        stageFlag = 'locking';
        setSpotlightStage('locking');
      }

      for (let r = 0; r < reels.length; r++) {
        const reel = reels[r];
        const trackEl = reelTrackRefs.current[r];
        if (!trackEl) continue;

        const containerW = viewportWidths[r];
        const startPx = Math.max(0, 1 * step + cardW / 2 - containerW / 2);
        const targetPx = Math.max(
          0,
          WIN_INDEX * step + cardW / 2 - containerW / 2 + reel.jitterRatio * cardW
        );
        const reelDur = CSGO_REEL_DURATION_MS + reel.durationOffsetMs;
        const progress = computeCaseReelProgress(elapsed, reelDur);
        const curPx = startPx + (targetPx - startPx) * progress;

        trackEl.style.transform = `translate3d(-${curPx.toFixed(2)}px, 0, 0)`;

        if (r === 0) {
          const cardIdxAtNeedle = Math.floor((curPx + containerW / 2) / step);
          if (lastTickCardIdxRef.current === -1) {
            lastTickCardIdxRef.current = cardIdxAtNeedle;
          } else if (cardIdxAtNeedle !== lastTickCardIdxRef.current) {
            lastTickCardIdxRef.current = cardIdxAtNeedle;
            if (now - lastTickSoundAtRef.current >= 28) {
              lastTickSoundAtRef.current = now;
              const pitch = Math.round(620 + (1 - progress) * 145);
              triggerSound('case_tick', { pitch });
            }
          }
        }
      }

      if (elapsed < maxReelDuration) {
        rafRef.current = window.requestAnimationFrame(stepFrame);
      } else {
        if (!lockPlayedRef.current) {
          lockPlayedRef.current = true;
          triggerSound('case_lock');
        }
        const revealTimer = window.setTimeout(() => {
          finalizeReveal(pendingItemsRef.current);
        }, LOCK_PAUSE_MS);
        timersRef.current.push(revealTimer);
      }
    };

    rafRef.current = window.requestAnimationFrame(stepFrame);

    return () => {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [phase, reels]);

  const handleOpenCase = async () => {
    if (!activeCase || phase === 'shaking' || phase === 'spinning') return;
    clearAllTimers();
    setErrorMsg(null);
    setWonItems([]);
    setSoldInstanceIds(new Set());
    setSellingId(null);
    setActiveRevealIdx(0);

    try {
      const items = await onOpenCasesApi(activeCase.id, openCount);
      if (items.length === 0) return;

      pendingItemsRef.current = items;

      const casePool = activeCase.drops
        .map((d) => skinsById.get(d.skinId))
        .filter((s): s is SkinDefinition => Boolean(s));
      const teasePool = casePool.filter(
        (s) => s.rarity === 'gold' || s.rarity === 'covert' || s.rarity === 'classified'
      );

      const builtReels: CaseReelData[] = items.map((wonItem, reelIdx) => {
        const winSkin = skinsById.get(wonItem.skinId) ?? casePool[0];
        const strip: SkinDefinition[] = [];
        for (let i = 0; i < STRIP_LENGTH; i++) {
          if (i === WIN_INDEX) {
            strip.push(winSkin);
          } else if (
            (i === WIN_INDEX - 1 || i === WIN_INDEX + 1) &&
            teasePool.length > 0 &&
            Math.random() < 0.35
          ) {
            strip.push(teasePool[Math.floor(Math.random() * teasePool.length)]);
          } else {
            strip.push(casePool[Math.floor(Math.random() * casePool.length)]);
          }
        }
        return {
          index: reelIdx,
          wonItem,
          strip,
          jitterRatio: (Math.random() * 0.52 - 0.26),
          durationOffsetMs: reelIdx === 0 ? 0 : Math.round(Math.random() * 220 - 110),
        };
      });

      const bestDrop = [...items].sort((a, b) => b.price - a.price)[0];
      setReels(builtReels);
      setSpinRarityColor(RARITY_META[bestDrop.rarity].color);
      setSpotlightStage('idle');
      setPhase('shaking');
      triggerSound('case_open');

      const spinStartTimer = window.setTimeout(() => {
        setSpotlightStage('sweep');
        setPhase('spinning');
      }, SHAKE_DURATION_MS);

      timersRef.current.push(spinStartTimer);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Не удалось открыть кейс');
      setPhase('preview');
    }
  };

  const handleSkipAnimation = () => {
    if (pendingItemsRef.current.length === 0) return;
    finalizeReveal(pendingItemsRef.current);
  };

  const showSellToast = (amount: number, count: number) => {
    setSellToast({ amount, count });
    const toastTimer = window.setTimeout(() => {
      setSellToast(null);
    }, 3600);
    timersRef.current.push(toastTimer);
  };

  const handleSellSingleWon = async (item: InventoryItem) => {
    if (soldInstanceIds.has(item.instanceId) || sellingId) return;
    setSellingId(item.instanceId);
    try {
      await onSellItemsApi([item.instanceId]);
      setSoldInstanceIds((prev) => {
        const next = new Set(prev);
        next.add(item.instanceId);
        return next;
      });
      showSellToast(item.price, 1);
    } finally {
      setSellingId(null);
    }
  };

  const handleSellWon = async () => {
    const unsold = wonItems.filter((i) => !soldInstanceIds.has(i.instanceId));
    if (unsold.length === 0) return;
    const total = Math.round(unsold.reduce((s, i) => s + i.price, 0) * 100) / 100;
    const count = unsold.length;
    await onSellItemsApi(unsold.map((i) => i.instanceId));
    setWonItems([]);
    setSoldInstanceIds(new Set());
    setReels([]);
    setPhase('preview');
    showSellToast(total, count);
  };

  const handleBackToCatalog = () => {
    clearAllTimers();
    pendingItemsRef.current = [];
    setWonItems([]);
    setSoldInstanceIds(new Set());
    setReels([]);
    setPhase('preview');
    onSelectCase(null);
  };

  if (activeCase) {
    const totalCost = activeCase.price * openCount;
    const totalWeight = activeCase.drops.reduce((s, d) => s + d.weight, 0);
    const bestWon = [...wonItems].sort((a, b) => b.price - a.price)[0];
    const showcaseItem = wonItems[activeRevealIdx] ?? bestWon ?? null;
    const unsoldWonItems = wonItems.filter((i) => !soldInstanceIds.has(i.instanceId));
    const totalUnsoldValue =
      Math.round(unsoldWonItems.reduce((s, i) => s + i.price, 0) * 100) / 100;

    // Phase 4A: Multi-Drop Arena Reveal (matches Screenshot 3 — popped cards in row formation with individual sell buttons)
    if (phase === 'reveal' && wonItems.length > 1) {
      const rowCounts = getCaseReelRowSplit(wonItems.length);
      const itemRows: InventoryItem[][] = [];
      let cursor = 0;
      for (const rc of rowCounts) {
        itemRows.push(wonItems.slice(cursor, cursor + rc));
        cursor += rc;
      }

      return (
        <div
          data-testid="case-win-reveal"
          className="relative min-h-[calc(100vh-3rem)] px-4 md:px-8 py-6 pb-20 md:pb-8 flex flex-col items-center justify-center overflow-hidden z-10"
        >
          {/* Blurred 3D Case Arena Backdrop */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="w-full h-full flex items-center justify-center opacity-75 blur-[5px] scale-[1.06]">
              <ThreeCaseStage
                caseId={activeCase.id}
                caseName={activeCase.name}
                boxColor={activeCase.boxColor}
                emblemColor={activeCase.emblemColor}
                emblemLabel={activeCase.emblemLabel}
                phase="opened"
                wonRarityColor={bestWon ? RARITY_META[bestWon.rarity].color : undefined}
              />
            </div>
            <div className="absolute inset-0 bg-gradient-to-b from-[#101319]/55 via-[#101319]/25 to-[#101319]/78" />
          </div>

          <div className="relative z-10 w-full max-w-[940px] flex flex-col items-center space-y-6">
            <div className="text-center space-y-1">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wider text-white uppercase drop-shadow-[0_6px_20px_rgba(0,0,0,0.9)]">
                ВЫИГРЫШ ИЗ КЕЙСА · {wonItems.length} ПРЕДМ.
              </h1>
              <p className="text-xs text-slate-300">
                {activeCase.name} · выберите предметы для продажи или заберите в инвентарь
              </p>
            </div>

            <div className="w-full flex flex-col items-center gap-5">
              {itemRows.map((row, rIdx) => (
                <div
                  key={`reveal_row_${rIdx}`}
                  className="flex flex-wrap items-start justify-center gap-4 md:gap-5 w-full"
                >
                  {row.map((item) => {
                    const rarityInfo = RARITY_META[item.rarity];
                    const isSold = soldInstanceIds.has(item.instanceId);
                    const isSelling = sellingId === item.instanceId;
                    const cardDim =
                      wonItems.length >= 5
                        ? 'w-[148px] sm:w-[162px]'
                        : 'w-[164px] sm:w-[184px]';

                    return (
                      <motion.div
                        key={item.instanceId}
                        initial={{ opacity: 0, y: 18, scale: 0.9 }}
                        animate={{ opacity: isSold ? 0.55 : 1, y: 0, scale: 1 }}
                        transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                        className={`flex flex-col items-center gap-2 ${cardDim}`}
                      >
                        <div
                          className="bb-csgo-card w-full aspect-square rounded-[2px] p-3 flex flex-col justify-between relative overflow-hidden"
                          style={{
                            boxShadow: `0 22px 48px -14px rgba(0,0,0,0.92), 0 0 28px -10px ${rarityInfo.color}66`,
                          }}
                        >
                          <div
                            className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-45"
                            style={{
                              background: `radial-gradient(ellipse at 50% 100%, ${rarityInfo.color}88 0%, transparent 74%)`,
                            }}
                          />
                          <div className="flex-1 flex items-center justify-center relative z-10">
                            <WeaponArtwork
                              imageUrl={item.imageUrl}
                              weapon={item.weapon}
                              skinName={item.skinName}
                              category={item.category}
                              rarity={item.rarity}
                              accentColor={item.accentColor}
                              secondaryColor={item.secondaryColor}
                              className="w-[92%] h-[92%] drop-shadow-[0_14px_22px_rgba(0,0,0,0.75)]"
                            />
                          </div>
                          <div className="relative z-10 text-left pt-1">
                            <div className="text-[11px] font-bold text-white truncate leading-tight">
                              {item.statTrak ? (
                                <span className="text-[#f59e0b] mr-1">ST™</span>
                              ) : null}
                              {item.weapon}
                            </div>
                            <div className="text-[11px] text-slate-200/90 truncate leading-tight mt-0.5">
                              {item.skinName}{' '}
                              <span className="text-slate-300 font-semibold">[{formatWearRu(item.wear)}]</span>
                            </div>
                          </div>
                          <div
                            className="absolute inset-x-0 bottom-0 h-[4px]"
                            style={{
                              backgroundColor: rarityInfo.color,
                              boxShadow: `0 0 16px ${rarityInfo.color}`,
                            }}
                          />
                        </div>

                        <button
                          type="button"
                          disabled={isSold || Boolean(sellingId)}
                          onClick={() => void handleSellSingleWon(item)}
                          className={`bb-tactile w-full py-2 px-2.5 rounded-[2px] border text-[11px] font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                            isSold
                              ? 'bg-[#1c2026]/85 border-white/10 text-slate-400 cursor-default'
                              : 'bg-gradient-to-b from-[#333842] to-[#23272f] hover:from-[#2ca36c] hover:to-[#228456] border-white/15 hover:border-[#34d399]/60 text-white shadow-[0_10px_24px_-8px_rgba(0,0,0,0.85)]'
                          }`}
                        >
                          {isSold ? (
                            <span>ПРОДАНО</span>
                          ) : isSelling ? (
                            <span>ПРОДАЁМ...</span>
                          ) : (
                            <>
                              <span>ПРОДАТЬ ЗА {item.price.toLocaleString('ru-RU')}</span>
                              <BearCoinIcon className="w-3.5 h-3.5 shrink-0" />
                            </>
                          )}
                        </button>
                      </motion.div>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Bottom Multi-Drop Actions */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {unsoldWonItems.length > 0 && (
                <button
                  type="button"
                  onClick={handleSellWon}
                  className="bb-btn-emerald bb-cta-shine bb-tactile px-6 py-3 rounded-[3px] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>ПРОДАТЬ ВСЁ ЗА {totalUnsoldValue.toLocaleString('ru-RU')}</span>
                  <BearCoinIcon className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={handleOpenCase}
                className="bb-tactile px-5 py-3 rounded-[3px] bg-gradient-to-b from-[#313743] to-[#232730] hover:from-[#3a4150] hover:to-[#2b303b] border border-white/15 text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer shadow-[0_10px_24px_-8px_rgba(0,0,0,0.75)]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>ОТКРЫТЬ ЕЩЁ</span>
                <span className="font-mono-num text-[#34d399] inline-flex items-center gap-1">
                  {totalCost.toLocaleString('ru-RU')}
                  <BearCoinIcon className="w-3 h-3" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setWonItems([]);
                  setSoldInstanceIds(new Set());
                  setReels([]);
                  setPhase('preview');
                }}
                className="bb-tactile px-5 py-3 rounded-[3px] bg-[#1c2028]/92 hover:bg-[#282d38] border border-white/10 text-slate-200 text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                ВЕРНУТЬСЯ
              </button>
            </div>
          </div>
        </div>
      );
    }

    // Phase 4B: Single-Drop Full-Viewport 4K Win Reveal
    if (phase === 'reveal' && showcaseItem) {
      const rarityInfo = RARITY_META[showcaseItem.rarity];
      const wearMultipliers: Array<{ wear: string; mult: number }> = [
        { wear: 'FN', mult: 1.45 },
        { wear: 'MW', mult: 1.18 },
        { wear: 'FT', mult: 1.0 },
        { wear: 'WW', mult: 0.86 },
        { wear: 'BS', mult: 0.74 },
      ];
      const baseRefPrice = skinsById.get(showcaseItem.skinId)?.basePrice ?? showcaseItem.price;

      return (
        <div
          data-testid="case-win-reveal"
          className="relative min-h-[calc(100vh-3rem)] px-4 md:px-8 py-6 pb-20 md:pb-8 flex flex-col items-center justify-between overflow-hidden z-10"
        >
          {/* Radial Studio Rarity Volumetric Halo & Subtle Light Rays */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
          >
            <div
              className="w-[740px] h-[740px] rounded-full opacity-40 blur-[96px]"
              style={{
                background: `radial-gradient(circle, ${rarityInfo.color}bb 0%, ${rarityInfo.color}22 45%, transparent 72%)`,
              }}
            />
            <div
              className="w-[520px] h-[520px] rounded-full border border-white/[0.06] opacity-70"
              style={{
                boxShadow: `0 0 90px -20px ${rarityInfo.color}66, inset 0 0 60px -24px ${rarityInfo.color}55`,
              }}
            />
            <div className="absolute inset-0 flex flex-col items-center justify-center -rotate-6 select-none opacity-[0.04]">
              <span className="font-display text-[110px] md:text-[180px] font-black tracking-[0.14em] text-white leading-none">
                BROWNBEAR
              </span>
              <span className="font-display text-[68px] md:text-[112px] font-black tracking-[0.28em] text-white leading-none mt-2">
                АРСЕНАЛ CS2
              </span>
            </div>
          </div>

          {/* Top Large Centered Skin Title */}
          <motion.div
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28 }}
            className="relative z-10 text-center space-y-2 pt-2"
          >
            <div
              className="inline-block h-[2px] w-24 rounded-full mb-1"
              style={{
                background: `linear-gradient(90deg, transparent, ${rarityInfo.color}, transparent)`,
                boxShadow: `0 0 12px ${rarityInfo.color}`,
              }}
            />
            <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-bold tracking-wide text-white uppercase drop-shadow-[0_6px_24px_rgba(0,0,0,0.9)]">
              {showcaseItem.statTrak ? (
                <span className="text-[#f59e0b] mr-2">StatTrak™</span>
              ) : null}
              {showcaseItem.weapon} | {showcaseItem.skinName}{' '}
              <span className="text-slate-300">[{formatWearRu(showcaseItem.wear)}]</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 flex items-center justify-center gap-2">
              <span>{activeCase.name}</span>
              <span aria-hidden="true">·</span>
              <span style={{ color: rarityInfo.color }} className="font-semibold">
                {rarityInfo.label}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num text-slate-400">Float {showcaseItem.floatValue}</span>
            </p>
          </motion.div>

          {/* Center Large Tilted Weapon Showcase */}
          <motion.div
            initial={{ opacity: 0, scale: 0.86 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 220, damping: 20 }}
            className="relative z-10 w-full max-w-[680px] h-[240px] sm:h-[300px] md:h-[340px] flex items-center justify-center my-2"
          >
            <div
              className="pointer-events-none absolute w-[86%] h-[72%] rounded-full opacity-65 blur-2xl"
              style={{
                background: `radial-gradient(ellipse at 50% 50%, ${rarityInfo.color}77 0%, transparent 72%)`,
              }}
            />
            <div className="w-full h-full flex items-center justify-center bb-win-showcase-float">
              <WeaponArtwork
                imageUrl={showcaseItem.imageUrl}
                weapon={showcaseItem.weapon}
                skinName={showcaseItem.skinName}
                category={showcaseItem.category}
                rarity={showcaseItem.rarity}
                accentColor={showcaseItem.accentColor}
                secondaryColor={showcaseItem.secondaryColor}
                className="w-[88%] h-[88%] drop-shadow-[0_28px_42px_rgba(0,0,0,0.9)]"
              />
            </div>
          </motion.div>

          {/* Bottom Variant Selector Row + Flavor Text + CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.08 }}
            className="relative z-10 w-full max-w-[780px] flex flex-col items-center space-y-4"
          >
            <div className="flex flex-wrap items-center justify-center gap-2">
              {wearMultipliers.map((w) => {
                const isCurrent = showcaseItem.wear === w.wear;
                const approx = Math.round(
                  baseRefPrice * w.mult * (showcaseItem.statTrak ? 1.35 : 1)
                );
                return (
                  <div
                    key={w.wear}
                    className={`px-3 py-1.5 rounded-[3px] border text-[11px] font-mono-num flex items-center gap-1.5 transition-all ${
                      isCurrent
                        ? 'bg-gradient-to-b from-[#2b3834] to-[#1e2724] border-[#30b071] text-white shadow-[0_0_18px_rgba(48,176,113,0.35)]'
                        : 'bg-[#1a1d23]/80 border-white/[0.08] text-slate-400'
                    }`}
                  >
                    <span className="font-bold">{formatWearRu(w.wear)}</span>
                    <span className={isCurrent ? 'text-[#34d399] font-bold' : 'text-slate-300'}>
                      {(isCurrent ? showcaseItem.price : approx).toLocaleString('ru-RU')}
                    </span>
                    <BearCoinIcon className="w-3 h-3" />
                  </div>
                );
              })}
            </div>

            <p className="text-xs text-slate-300/90 text-center max-w-[560px] leading-relaxed">
              {getSkinFlavorText(showcaseItem.weapon, showcaseItem.rarity)}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleSellWon}
                className="bb-btn-emerald bb-cta-shine bb-tactile px-6 py-3 rounded-[3px] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer"
              >
                <span>ПРОДАТЬ ЗА {totalUnsoldValue.toLocaleString('ru-RU')}</span>
                <BearCoinIcon className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={handleOpenCase}
                className="bb-tactile px-5 py-3 rounded-[3px] bg-gradient-to-b from-[#313743] to-[#232730] hover:from-[#3a4150] hover:to-[#2b303b] border border-white/15 text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer shadow-[0_10px_24px_-8px_rgba(0,0,0,0.75)]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>ОТКРЫТЬ ЕЩЁ</span>
                <span className="font-mono-num text-[#34d399] inline-flex items-center gap-1">
                  {totalCost.toLocaleString('ru-RU')}
                  <BearCoinIcon className="w-3 h-3" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setWonItems([]);
                  setSoldInstanceIds(new Set());
                  setReels([]);
                  setPhase('preview');
                }}
                className="bb-tactile px-5 py-3 rounded-[3px] bg-[#1c2028]/92 hover:bg-[#282d38] border border-white/10 text-slate-200 text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                ВЕРНУТЬСЯ
              </button>
            </div>
          </motion.div>
        </div>
      );
    }

    const isAnimating = phase === 'shaking' || phase === 'spinning';
    const isMultiRow = phase === 'spinning' && reels.length >= 3;
    const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 640;
    const reelGeo = getReelGeometry(Math.max(1, reels.length), isMobileViewport);
    const rowSplits = getCaseReelRowSplit(Math.max(1, reels.length));
    const reelRows: CaseReelData[][] = [];
    {
      let rCursor = 0;
      for (const cnt of rowSplits) {
        reelRows.push(reels.slice(rCursor, rCursor + cnt));
        rCursor += cnt;
      }
    }

    return (
      <div className="p-4 md:p-6 pb-20 md:pb-8 max-w-[1080px] mx-auto space-y-5 relative z-10">
        {/* Header bar */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={handleBackToCatalog}
              aria-label="Вернуться к списку кейсов"
              className="bb-tactile w-10 h-10 rounded-[4px] bg-gradient-to-b from-[#2b303a] to-[#20242c] hover:from-[#363d49] hover:to-[#292e38] border border-white/12 flex items-center justify-center text-white cursor-pointer shadow-[0_8px_18px_-6px_rgba(0,0,0,0.75)]"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="font-display text-2xl font-bold tracking-wider text-white uppercase drop-shadow leading-none">
                ОТКРЫТЬ КОНТЕЙНЕР
              </h1>
              <p className="text-xs text-slate-300 flex items-center gap-1.5 mt-1.5">
                <span className="font-medium text-slate-200">{activeCase.name}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono-num text-[#34d399] font-bold">
                  {activeCase.price.toLocaleString('ru-RU')}
                  <BearCoinIcon className="w-3.5 h-3.5" />
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-400">{activeCase.drops.length} предметов</span>
              </p>
            </div>
          </div>
        </div>

        {/* Stage Area: Continuous 3D Stone Arena + Crate; Spinning -> Blurred 3D Backdrop + Multi-Reel Circular Scope Lenses */}
        <div
          className={`relative rounded-[4px] border border-white/[0.09] bg-gradient-to-b from-[#1f242d]/80 via-[#171b22]/88 to-[#12151b]/96 shadow-[0_30px_70px_-24px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.09)] overflow-hidden transition-all duration-500 ${
            isMultiRow ? 'min-h-[450px] md:min-h-[490px]' : 'min-h-[340px]'
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-50 transition-opacity duration-500"
            style={{
              background: `radial-gradient(ellipse 68% 58% at 50% 52%, ${
                phase === 'spinning' && spinRarityColor ? spinRarityColor : activeCase.emblemColor
              }38 0%, transparent 72%)`,
            }}
          />

          {/* Keep 3D Stone Arena & Metallic Crate live underneath during spinning (blurred in CS2 style) */}
          <div
            className={`transition-all duration-700 ${
              phase === 'spinning'
                ? 'opacity-55 scale-[1.06] blur-[5px] pointer-events-none'
                : 'opacity-100 scale-100'
            }`}
          >
            <ThreeCaseStage
              caseId={activeCase.id}
              caseName={activeCase.name}
              boxColor={activeCase.boxColor}
              emblemColor={activeCase.emblemColor}
              emblemLabel={activeCase.emblemLabel}
              phase={
                phase === 'spinning'
                  ? 'opened'
                  : phase === 'shaking'
                  ? 'opening'
                  : 'preview'
              }
              wonRarityColor={
                spinRarityColor || (bestWon ? RARITY_META[bestWon.rarity].color : undefined)
              }
            />
          </div>

          {phase === 'spinning' && (
            <div
              data-testid="cinema-roulette-stage"
              className="absolute inset-0 px-3 sm:px-5 py-4 flex flex-col items-center justify-center overflow-hidden z-20 bg-[#0d1016]/45"
            >
              {/* Dynamic Arena Spot-Light Layer pulsing with winning skin rarity color on deceleration */}
              {(() => {
                const beamColor = spinRarityColor || activeCase.emblemColor;
                const isLocking = spotlightStage === 'locking';
                const isLocked = spotlightStage === 'locked';
                return (
                  <div
                    data-testid="dynamic-rarity-spotlight"
                    data-spotlight-stage={spotlightStage}
                    data-rarity-color={beamColor}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 overflow-hidden z-10"
                  >
                    <div
                      className="absolute -top-12 left-1/2 w-[320px] h-[460px] -translate-x-1/2 origin-top transition-all duration-700"
                      style={{
                        background: `conic-gradient(from 162deg at 50% 0%, transparent 0deg, ${beamColor}${
                          isLocked ? '52' : isLocking ? '34' : '16'
                        } 18deg, transparent 36deg)`,
                        transform: `translateX(-50%) rotate(${isLocked ? '0deg' : isLocking ? '-3deg' : '-8deg'})`,
                      }}
                    />
                    <div
                      className="absolute -top-12 left-1/2 w-[320px] h-[460px] -translate-x-1/2 origin-top transition-all duration-700"
                      style={{
                        background: `conic-gradient(from 162deg at 50% 0%, transparent 0deg, ${beamColor}${
                          isLocked ? '52' : isLocking ? '34' : '16'
                        } 18deg, transparent 36deg)`,
                        transform: `translateX(-50%) rotate(${isLocked ? '0deg' : isLocking ? '3deg' : '8deg'})`,
                      }}
                    />

                    <div
                      className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-500 ${
                        isLocking || isLocked ? 'bb-spotlight-pulse' : ''
                      }`}
                      style={{
                        width: isLocked ? '420px' : isLocking ? '340px' : '250px',
                        height: isLocked ? '280px' : isLocking ? '230px' : '180px',
                        background: `radial-gradient(ellipse at 50% 50%, ${beamColor}${
                          isLocked ? '55' : isLocking ? '38' : '18'
                        } 0%, ${beamColor}12 54%, transparent 74%)`,
                      }}
                    />

                    <div
                      className="absolute top-0 left-1/2 -translate-x-1/2 h-[3px] transition-all duration-500"
                      style={{
                        width: isLocked ? '280px' : isLocking ? '190px' : '120px',
                        background: `linear-gradient(90deg, transparent, ${beamColor}, #ffffff, ${beamColor}, transparent)`,
                        boxShadow: `0 0 ${isLocked ? '28px' : '14px'} ${beamColor}`,
                      }}
                    />
                  </div>
                );
              })()}

              {/* Multi-Reel Scope Lens Matrix (x1, x2, x3 [2+1], x4 [2+2], x5 [3+2]) */}
              <div className="relative z-20 w-full flex flex-col items-center justify-center gap-4 md:gap-6">
                {reelRows.map((rowReels, rowIdx) => (
                  <div
                    key={`reel_row_${rowIdx}`}
                    className="flex items-center justify-center gap-3 md:gap-5 w-full"
                  >
                    {rowReels.map((reel) => {
                      const reelRarityColor = RARITY_META[reel.wonItem.rarity].color;
                      const isLocked = spotlightStage === 'locked';
                      const laneMaxW =
                        reels.length === 1
                          ? 'max-w-[780px]'
                          : reels.length <= 4
                          ? 'max-w-[440px]'
                          : 'max-w-[320px]';

                      return (
                        <div
                          key={`reel_lane_${reel.index}`}
                          data-testid={`case-reel-${reel.index}`}
                          className={`relative flex-1 min-w-0 ${laneMaxW} flex items-center justify-center`}
                          style={{ height: `${reelGeo.lensSize + 8}px` }}
                        >
                          {/* Feathered Horizontal Tape Strip */}
                          <div
                            ref={(el) => {
                              reelViewportRefs.current[reel.index] = el;
                            }}
                            className="relative w-full overflow-hidden bb-roulette-mask-lens flex items-center"
                            style={{ height: `${reelGeo.cardH + 16}px` }}
                          >
                            <div
                              ref={(el) => {
                                reelTrackRefs.current[reel.index] = el;
                              }}
                              className="flex items-center will-change-transform"
                              style={{ gap: `${reelGeo.gap}px` }}
                            >
                              {reel.strip.map((skin, sIdx) => {
                                const rarityInfo = RARITY_META[skin.rarity];
                                return (
                                  <div
                                    key={`${reel.index}_${skin.id}_${sIdx}`}
                                    className="bb-csgo-card shrink-0 rounded-[2px] p-2 flex flex-col items-center justify-center relative overflow-hidden"
                                    style={{
                                      width: `${reelGeo.cardW}px`,
                                      height: `${reelGeo.cardH}px`,
                                    }}
                                  >
                                    <div
                                      className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-40"
                                      style={{
                                        background: `radial-gradient(ellipse at 50% 100%, ${rarityInfo.color}88 0%, transparent 74%)`,
                                      }}
                                    />
                                    <div className="w-[88%] h-[82%] flex items-center justify-center relative z-10">
                                      <WeaponArtwork
                                        imageUrl={skin.imageUrl}
                                        weapon={skin.weapon}
                                        skinName={skin.skinName}
                                        category={skin.category}
                                        rarity={skin.rarity}
                                        accentColor={skin.accentColor}
                                        secondaryColor={skin.secondaryColor}
                                        className="w-full h-full drop-shadow-[0_6px_10px_rgba(0,0,0,0.55)]"
                                      />
                                    </div>
                                    <div
                                      className="absolute inset-x-0 bottom-0 h-[3.5px]"
                                      style={{
                                        backgroundColor: rarityInfo.color,
                                        boxShadow: `0 0 12px ${rarityInfo.color}`,
                                      }}
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* Circular CS2 Scope / Magnifier Ring + Crisp Yellow Vertical Selector Needle */}
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bb-scope-lens flex items-center justify-center transition-all duration-500 z-30"
                            style={{
                              width: `${reelGeo.lensSize}px`,
                              height: `${reelGeo.lensSize}px`,
                              borderColor: isLocked ? `${reelRarityColor}cc` : 'rgba(255,255,255,0.16)',
                              boxShadow: isLocked
                                ? `0 0 36px -4px ${reelRarityColor}88, inset 0 0 32px rgba(0,0,0,0.6), 0 18px 44px -10px rgba(0,0,0,0.88)`
                                : undefined,
                            }}
                          >
                            {/* Crisp Yellow Vertical Selector Line inside Circular Lens */}
                            <div
                              className="w-[2px] h-[74%] rounded-full"
                              style={{
                                background:
                                  'linear-gradient(180deg, rgba(253,224,71,0.15) 0%, #fde047 18%, #facc15 50%, #fde047 82%, rgba(253,224,71,0.15) 100%)',
                                boxShadow: '0 0 10px rgba(250, 204, 21, 0.9)',
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="p-3 rounded-[2px] bg-red-500/20 border border-red-500/45 text-xs text-red-200">
            {errorMsg}
          </div>
        )}

        {/* Action Bar */}
        <div className="bb-obsidian-4k rounded-[4px] p-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-24 shrink-0 hidden sm:block">
              <CaseArtwork3D
                boxColor={activeCase.boxColor}
                emblemColor={activeCase.emblemColor}
                emblemLabel={activeCase.emblemLabel}
                imageUrl={getCaseCardImage(
                  activeCase.id,
                  activeCase.boxColor,
                  activeCase.emblemColor,
                  activeCase.visualTheme
                )}
                size="sm"
              />
            </div>
            <div className="text-xs text-slate-300 space-y-1">
              <div className="font-medium text-slate-200">
                {isAnimating
                  ? 'Открываем контейнер BROWNBEAR — можно пропустить анимацию.'
                  : 'Чтобы открыть кейс и получить предмет, нажмите «Открыть».'}
              </div>
              <div className="inline-flex items-center gap-1.5 text-slate-400">
                <span>Баланс:</span>
                <span className="font-mono-num font-bold text-white">
                  {balance.toLocaleString('ru-RU')}
                </span>
                <BearCoinIcon className="w-3 h-3" />
              </div>
            </div>
          </div>

          {isAnimating ? (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleSkipAnimation}
                className="bb-btn-emerald bb-cta-shine bb-tactile px-5 py-2.5 rounded-[3px] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
              >
                <FastForward className="w-4 h-4" />
                <span>ПРОПУСТИТЬ</span>
              </button>
              <button
                type="button"
                onClick={handleBackToCatalog}
                className="bb-tactile px-4 py-2.5 rounded-[3px] bg-gradient-to-b from-[#313641] to-[#242830] hover:from-[#3c4250] hover:to-[#2d323d] border border-white/10 text-slate-200 text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                ВЕРНУТЬСЯ
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center bg-[#16181e] rounded-[3px] border border-white/[0.08] p-1 shadow-inner">
                {[1, 2, 3, 4, 5].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setOpenCount(cnt)}
                    className={`bb-tactile px-2.5 py-1 rounded-[2px] text-xs font-mono-num font-bold cursor-pointer ${
                      openCount === cnt
                        ? 'bg-gradient-to-b from-[#2ea066] to-[#228456] text-white shadow-[0_0_12px_rgba(46,160,102,0.45)]'
                        : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    x{cnt}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleOpenCase}
                className="bb-btn-emerald bb-cta-shine bb-tactile px-5 py-2.5 rounded-[3px] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <ShoppingCart className="w-4 h-4" />
                <span className="inline-flex items-center gap-1.5">
                  <span>Открыть · {totalCost.toLocaleString('ru-RU')}</span>
                  <BearCoinIcon className="w-3.5 h-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={handleBackToCatalog}
                className="bb-tactile px-4 py-2.5 rounded-[3px] bg-gradient-to-b from-[#313641] to-[#242830] hover:from-[#3c4250] hover:to-[#2d323d] border border-white/10 text-slate-200 text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                ВЕРНУТЬСЯ
              </button>
            </div>
          )}
        </div>

        {/* Case Contents Grid */}
        {phase === 'preview' && (
          <section className="space-y-3">
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-2">
              <h2 className="text-sm font-bold text-white tracking-wide">
                Содержимое контейнера
              </h2>
              <span className="text-xs text-slate-400 font-mono-num">
                {activeCase.drops.length} предметов
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {activeCase.drops.map((drop) => {
                const skin = skinsById.get(drop.skinId);
                if (!skin) return null;
                const chance = ((drop.weight / totalWeight) * 100).toFixed(2);
                const rarityInfo = RARITY_META[skin.rarity];
                const isHovered = hoveredSkinId === skin.id;

                return (
                  <div
                    key={skin.id}
                    onMouseEnter={() => setHoveredSkinId(skin.id)}
                    onMouseLeave={() => setHoveredSkinId(null)}
                    className="group bb-tile-3d rounded-[3px] p-2.5 flex flex-col justify-between cursor-default"
                    style={{
                      borderBottom: `3px solid ${rarityInfo.color}`,
                    }}
                  >
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-30 group-hover:opacity-55 transition-opacity duration-200"
                      style={{
                        background: `radial-gradient(ellipse at 50% 100%, ${rarityInfo.color}77 0%, transparent 72%)`,
                      }}
                    />
                    <div className="flex items-center justify-between gap-1 text-[10px] font-mono-num mb-1 relative z-10">
                      <span className="text-[#34d399] font-bold inline-flex items-center gap-0.5">
                        {skin.basePrice.toLocaleString('ru-RU')}
                        <BearCoinIcon className="w-2.5 h-2.5" />
                      </span>
                      <span className="text-slate-300 font-semibold">{chance}%</span>
                    </div>
                    <div className="h-20 flex items-center justify-center relative z-10">
                      <WeaponArtwork
                        imageUrl={skin.imageUrl}
                        weapon={skin.weapon}
                        skinName={skin.skinName}
                        category={skin.category}
                        rarity={skin.rarity}
                        accentColor={skin.accentColor}
                        secondaryColor={skin.secondaryColor}
                        className="w-full h-full group-hover:scale-105 transition-transform duration-200"
                      />
                      {isHovered && (
                        <div className="absolute inset-0 rounded-[2px] bg-[#12161d]/95 p-2 flex flex-col justify-center text-[10px] font-mono-num space-y-1.5 border border-white/12">
                          <div className="flex justify-between text-slate-300">
                            <span>Шанс:</span>
                            <span className="text-white font-bold">{chance}%</span>
                          </div>
                          <div className="flex justify-between text-slate-400">
                            <span>Цена:</span>
                            <span className="text-[#34d399] font-bold inline-flex items-center gap-0.5">
                              {skin.basePrice.toLocaleString('ru-RU')}
                              <BearCoinIcon className="w-2.5 h-2.5" />
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="mt-2 relative z-10">
                      <div className="text-[11px] text-slate-300 truncate">{skin.weapon}</div>
                      <div className="text-xs font-semibold text-white truncate">
                        {skin.skinName}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Bottom-Right Emerald Sell Confirmation Toast */}
        <AnimatePresence>
          {sellToast && (
            <motion.div
              data-testid="sell-toast"
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className="fixed bottom-16 md:bottom-5 right-5 z-50 rounded-[4px] bg-gradient-to-r from-[#172a22] to-[#1e352b] border border-[#30b071]/75 px-4 py-3 shadow-[0_18px_42px_rgba(0,0,0,0.85)] flex items-center gap-3"
            >
              <CheckCircle2 className="w-5 h-5 text-[#34d399] shrink-0" />
              <div className="text-xs">
                <div className="font-bold text-white">
                  {sellToast.count > 1 ? 'Предметы проданы' : 'Предмет продан'}
                </div>
                <div className="text-slate-300 inline-flex items-center gap-1">
                  <span>Зачислено на баланс:</span>
                  <span className="font-mono-num font-bold text-[#34d399]">
                    +{sellToast.amount.toLocaleString('ru-RU')}
                  </span>
                  <BearCoinIcon className="w-3 h-3" />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 pb-20 md:pb-8 max-w-[1080px] mx-auto space-y-6 relative z-10">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.07] pb-4">
        <div>
          <h1 className="font-display text-[28px] font-bold tracking-wider text-white uppercase leading-none drop-shadow-[0_4px_16px_rgba(0,0,0,0.7)]">
            КОНТЕЙНЕРЫ CS2
          </h1>
          <p className="text-xs text-slate-300/85 mt-1.5">
            Реалистичное 3D-открытие кейсов BrownBear с мгновенным зачислением скинов
          </p>
        </div>
        <div className="text-xs text-slate-400 font-mono-num">
          Найдено кейсов: <span className="text-white font-bold">{filteredCases.length}</span>
        </div>
      </header>

      {/* Filter Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 bb-obsidian-4k rounded-[4px] p-2.5">
        <div className="relative">
          <BearCoinIcon className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="number"
            min="0"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="От"
            aria-label="Минимальная цена кейса"
            className="w-full h-9 pl-8 pr-3 rounded-[3px] bb-input text-xs"
          />
        </div>
        <div className="relative">
          <BearCoinIcon className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="number"
            min="0"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="До"
            aria-label="Максимальная цена кейса"
            className="w-full h-9 pl-8 pr-3 rounded-[3px] bb-input text-xs"
          />
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск..."
            aria-label="Поиск кейса"
            className="w-full h-9 pl-8 pr-3 rounded-[3px] bb-input text-xs"
          />
        </div>
        <button
          type="button"
          onClick={() => setOnlyAffordable((v) => !v)}
          className={`bb-tactile h-9 px-3 rounded-[3px] border text-xs font-bold uppercase tracking-wider flex items-center justify-between cursor-pointer ${
            onlyAffordable
              ? 'bg-gradient-to-r from-[#26935d] to-[#2ea066] border-[#34d399]/70 text-white shadow-[0_6px_18px_-6px_rgba(46,160,102,0.65)]'
              : 'bg-[#17191f] border-white/[0.08] text-slate-300 hover:text-white hover:border-white/20'
          }`}
        >
          <span>Доступно</span>
          <span
            className={`w-7 h-4 rounded-full p-0.5 flex items-center transition-colors ${
              onlyAffordable ? 'bg-white/25 justify-end' : 'bg-white/10 justify-start'
            }`}
          >
            <span className="w-3 h-3 rounded-full bg-white shadow" />
          </span>
        </button>
      </div>

      {/* Grouped Case Collections */}
      {groupedCollections.length === 0 ? (
        <div className="bb-obsidian-4k rounded-[4px] p-10 text-center text-sm text-slate-400">
          Кейсы по вашему фильтру не найдены.
        </div>
      ) : (
        <div className="space-y-7">
          {groupedCollections.map(([collectionName, items]) => (
            <section key={collectionName} className="space-y-3.5">
              <div className="flex items-center gap-3">
                <h2 className="text-base font-bold text-white tracking-wide whitespace-nowrap">
                  Коллекция — {collectionName}
                </h2>
                <span className="text-xs text-slate-400 font-mono-num whitespace-nowrap">
                  {items.length} шт.
                </span>
                <div className="h-[1px] flex-1 bg-gradient-to-r from-white/15 to-transparent" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {items.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectCase(c.id)}
                    className="group bb-tile-3d rounded-[4px] p-3.5 text-left cursor-pointer"
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 w-36 h-24 rounded-full opacity-0 group-hover:opacity-45 blur-xl transition-opacity duration-300"
                      style={{ backgroundColor: c.emblemColor }}
                    />
                    <div className="relative z-10">
                      <CaseArtwork3D
                        boxColor={c.boxColor}
                        emblemColor={c.emblemColor}
                        emblemLabel={c.emblemLabel}
                        imageUrl={getCaseCardImage(c.id, c.boxColor, c.emblemColor, c.visualTheme)}
                        size="md"
                      />
                    </div>
                    <div className="relative z-10 mt-3 flex items-end justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate group-hover:text-white transition-colors">
                          {c.name}
                        </div>
                        <div className="font-mono-num text-xs font-bold text-[#34d399] mt-1 inline-flex items-center gap-1">
                          <span>{c.price.toLocaleString('ru-RU')}</span>
                          <BearCoinIcon className="w-3 h-3" />
                        </div>
                      </div>
                      <span className="w-7 h-7 rounded-[3px] bg-white/[0.06] border border-white/[0.08] flex items-center justify-center text-slate-400 group-hover:bg-[#26935d] group-hover:border-[#34d399]/60 group-hover:text-white transition-all shrink-0">
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* 5-Column Site Stats Bar */}
      {siteStats && (
        <div className="pt-4">
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { label: 'Зарегистрировано', val: siteStats.registeredUsers, icon: Users },
              { label: 'Открыто кейсов', val: siteStats.casesOpened, icon: PackageOpen },
              { label: 'Контрактов', val: siteStats.recolored, icon: ShieldCheck },
              { label: 'Апгрейдов', val: siteStats.upgradesDone, icon: Sparkles },
              { label: 'Игроков онлайн', val: siteStats.playersOnline, icon: Users },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="bb-obsidian-4k bb-tactile rounded-[4px] px-3.5 py-3 text-center hover:border-white/20"
                >
                  <div className="text-[11px] text-slate-400 truncate">{stat.label}</div>
                  <div className="mt-1.5 flex items-center justify-center gap-1.5 font-display text-lg font-bold text-white font-mono-num">
                    <Icon className="w-4 h-4 text-[#34d399]/80" />
                    <span>{stat.val.toLocaleString('ru-RU')}</span>
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      )}
    </div>
  );
}
