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
import { RARITY_META, shouldTriggerConfettiForCaseDrop } from '../lib/gameRules';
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

const WIN_INDEX = 38;
const STRIP_LENGTH = 46;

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
  onNavigate,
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
  const [rouletteStrip, setRouletteStrip] = useState<SkinDefinition[]>([]);
  const [stripOffsetPx, setStripOffsetPx] = useState(0);
  const [miniOffsetPx, setMiniOffsetPx] = useState(0);
  const [wonItems, setWonItems] = useState<InventoryItem[]>([]);
  const [activeRevealIdx, setActiveRevealIdx] = useState(0);
  const [hoveredSkinId, setHoveredSkinId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sellToast, setSellToast] = useState<{ amount: number; count: number } | null>(null);
  const [spotlightStage, setSpotlightStage] = useState<'idle' | 'sweep' | 'locking' | 'locked'>(
    'idle'
  );
  const [spinRarityColor, setSpinRarityColor] = useState<string | null>(null);

  const timersRef = useRef<number[]>([]);
  const pendingItemsRef = useRef<InventoryItem[]>([]);
  const reelContainerRef = useRef<HTMLDivElement | null>(null);
  const miniContainerRef = useRef<HTMLDivElement | null>(null);

  const clearAllTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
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
    setRouletteStrip([]);
    setStripOffsetPx(0);
    setMiniOffsetPx(0);
    setWonItems([]);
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

  const handleOpenCase = async () => {
    if (!activeCase || phase === 'shaking' || phase === 'spinning') return;
    clearAllTimers();
    setErrorMsg(null);
    setWonItems([]);
    setActiveRevealIdx(0);

    try {
      const items = await onOpenCasesApi(activeCase.id, openCount);
      if (items.length === 0) return;

      pendingItemsRef.current = items;

      const casePool = activeCase.drops
        .map((d) => skinsById.get(d.skinId))
        .filter((s): s is SkinDefinition => Boolean(s));
      const bestDrop = [...items].sort((a, b) => b.price - a.price)[0];
      const winSkin = skinsById.get(bestDrop.skinId) ?? casePool[0];

      const strip: SkinDefinition[] = [];
      for (let i = 0; i < STRIP_LENGTH; i++) {
        if (i === WIN_INDEX) {
          strip.push(winSkin);
        } else {
          strip.push(casePool[Math.floor(Math.random() * casePool.length)]);
        }
      }

      setRouletteStrip(strip);
      setStripOffsetPx(0);
      setMiniOffsetPx(0);
      setSpinRarityColor(RARITY_META[winSkin.rarity].color);
      setSpotlightStage('idle');
      setPhase('shaking');
      triggerSound('case_open');

      const spinStartTimer = window.setTimeout(() => {
        setPhase('spinning');
        setSpotlightStage('sweep');

        // Escalate dynamic rarity spotlight intensity as roulette decelerates onto WIN_INDEX
        const lockWarnTimer = window.setTimeout(() => setSpotlightStage('locking'), 1450);
        const lockFinalTimer = window.setTimeout(() => setSpotlightStage('locked'), 2450);
        timersRef.current.push(lockWarnTimer, lockFinalTimer);

        const tickIntervals = [
          90, 170, 260, 360, 480, 620, 790, 990, 1230, 1520, 1860, 2240, 2680,
        ];
        tickIntervals.forEach((ms, idx) => {
          const t = window.setTimeout(
            () => triggerSound('case_tick', { pitch: 600 + idx * 20 }),
            ms
          );
          timersRef.current.push(t);
        });

        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const isMobile = window.innerWidth < 640;
            const cardW = isMobile ? 136 : 164;
            const gap = 12;
            const step = cardW + gap;
            const containerW = reelContainerRef.current?.clientWidth || (isMobile ? 340 : 920);
            const jitter = Math.random() * 44 - 22;
            const targetPx = Math.max(0, WIN_INDEX * step + cardW / 2 - containerW / 2 + jitter);
            setStripOffsetPx(targetPx);

            const miniCardW = 88;
            const miniGap = 8;
            const miniStep = miniCardW + miniGap;
            const miniW = miniContainerRef.current?.clientWidth || 472;
            const miniTarget = Math.max(0, WIN_INDEX * miniStep + miniCardW / 2 - miniW / 2);
            setMiniOffsetPx(miniTarget);
          });
        });

        const revealTimer = window.setTimeout(() => {
          finalizeReveal(pendingItemsRef.current);
        }, 3250);
        timersRef.current.push(revealTimer);
      }, 850);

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

  const handleSellWon = async () => {
    if (wonItems.length === 0) return;
    const total = Math.round(wonItems.reduce((s, i) => s + i.price, 0) * 100) / 100;
    const count = wonItems.length;
    await onSellItemsApi(wonItems.map((i) => i.instanceId));
    setWonItems([]);
    setRouletteStrip([]);
    setPhase('preview');
    setSellToast({ amount: total, count });
    const toastTimer = window.setTimeout(() => {
      setSellToast(null);
    }, 3600);
    timersRef.current.push(toastTimer);
  };

  const handleBackToCatalog = () => {
    clearAllTimers();
    pendingItemsRef.current = [];
    setWonItems([]);
    setRouletteStrip([]);
    setPhase('preview');
    onSelectCase(null);
  };

  if (activeCase) {
    const totalCost = activeCase.price * openCount;
    const totalWeight = activeCase.drops.reduce((s, d) => s + d.weight, 0);
    const bestWon = [...wonItems].sort((a, b) => b.price - a.price)[0];
    const showcaseItem = wonItems[activeRevealIdx] ?? bestWon ?? null;
    const totalWonValue = wonItems.reduce((s, i) => s + i.price, 0);

    // Phase 4: Full-Viewport 4K Win Reveal (matches Video 1 00:39-00:43 & 01:00-01:01)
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
                CS2 ARSENAL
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
              <span className="text-slate-300">[{showcaseItem.wear}]</span>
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

          {/* Bottom Variant / Multi-Drop Selector Row + Flavor Text + CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.08 }}
            className="relative z-10 w-full max-w-[780px] flex flex-col items-center space-y-4"
          >
            {wonItems.length > 1 ? (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {wonItems.map((item, idx) => {
                  const selected = idx === activeRevealIdx;
                  const itemColor = RARITY_META[item.rarity].color;
                  return (
                    <button
                      key={item.instanceId}
                      type="button"
                      onClick={() => setActiveRevealIdx(idx)}
                      className={`bb-tile-3d px-3 py-2 rounded-[3px] flex items-center gap-2.5 cursor-pointer ${
                        selected ? 'ring-1 ring-white/80 bg-white/10' : 'opacity-75 hover:opacity-100'
                      }`}
                      style={{ borderBottom: `2.5px solid ${itemColor}` }}
                    >
                      <div className="w-12 h-8 shrink-0 relative z-10">
                        <WeaponArtwork
                          imageUrl={item.imageUrl}
                          weapon={item.weapon}
                          skinName={item.skinName}
                          category={item.category}
                          rarity={item.rarity}
                          accentColor={item.accentColor}
                          secondaryColor={item.secondaryColor}
                        />
                      </div>
                      <div className="text-left text-[11px] relative z-10">
                        <div className="font-bold text-white truncate max-w-[130px]">
                          {item.skinName} [{item.wear}]
                        </div>
                        <div className="font-mono-num text-[#34d399] font-bold inline-flex items-center gap-1">
                          <span>{item.price.toLocaleString('ru-RU')}</span>
                          <BearCoinIcon className="w-3 h-3" />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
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
                      <span className="font-bold">{w.wear}</span>
                      <span className={isCurrent ? 'text-[#34d399] font-bold' : 'text-slate-300'}>
                        {(isCurrent ? showcaseItem.price : approx).toLocaleString('ru-RU')}
                      </span>
                      <BearCoinIcon className="w-3 h-3" />
                    </div>
                  );
                })}
              </div>
            )}

            <p className="text-xs text-slate-300/90 text-center max-w-[560px] leading-relaxed">
              {getSkinFlavorText(showcaseItem.weapon, showcaseItem.rarity)}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleSellWon}
                className="bb-btn-emerald bb-cta-shine bb-tactile px-6 py-3 rounded-[3px] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer"
              >
                <span>ПРОДАТЬ ЗА {totalWonValue.toLocaleString('ru-RU')}</span>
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
                  setRouletteStrip([]);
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

        {/* Stage Area: Continuous 3D Stone Arena + Crate; Phase 3 -> Cinema Roulette + Dynamic Rarity Spotlight */}
        <div className="relative rounded-[4px] border border-white/[0.09] bg-gradient-to-b from-[#1f242d]/80 via-[#171b22]/88 to-[#12151b]/96 shadow-[0_30px_70px_-24px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.09)] overflow-hidden min-h-[340px]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-50 transition-opacity duration-500"
            style={{
              background: `radial-gradient(ellipse 68% 58% at 50% 52%, ${
                phase === 'spinning' && spinRarityColor ? spinRarityColor : activeCase.emblemColor
              }38 0%, transparent 72%)`,
            }}
          />

          {/* Keep 3D Stone Arena & Metallic Crate live underneath during spinning (CASER reference) */}
          <div
            className={`transition-all duration-700 ${
              phase === 'spinning' ? 'opacity-45 scale-[1.06] pointer-events-none' : 'opacity-100 scale-100'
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
              className="absolute inset-0 py-5 md:py-7 flex flex-col items-center justify-center overflow-hidden z-20 bg-[#101319]/55"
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
                    {/* Left & Right Angled Studio Floodlight Cones converging on winning slot */}
                    <div
                      className="absolute -top-12 left-1/2 w-[280px] h-[420px] -translate-x-1/2 origin-top transition-all duration-700"
                      style={{
                        background: `conic-gradient(from 162deg at 50% 0%, transparent 0deg, ${beamColor}${
                          isLocked ? '55' : isLocking ? '38' : '1a'
                        } 18deg, transparent 36deg)`,
                        transform: `translateX(-50%) rotate(${isLocked ? '0deg' : isLocking ? '-3deg' : '-8deg'})`,
                      }}
                    />
                    <div
                      className="absolute -top-12 left-1/2 w-[280px] h-[420px] -translate-x-1/2 origin-top transition-all duration-700"
                      style={{
                        background: `conic-gradient(from 162deg at 50% 0%, transparent 0deg, ${beamColor}${
                          isLocked ? '55' : isLocking ? '38' : '1a'
                        } 18deg, transparent 36deg)`,
                        transform: `translateX(-50%) rotate(${isLocked ? '0deg' : isLocking ? '3deg' : '8deg'})`,
                      }}
                    />

                    {/* Central Pulsing Rarity Core Halo around Target Needle */}
                    <div
                      className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-500 ${
                        isLocking || isLocked ? 'bb-spotlight-pulse' : ''
                      }`}
                      style={{
                        width: isLocked ? '360px' : isLocking ? '300px' : '220px',
                        height: isLocked ? '250px' : isLocking ? '210px' : '160px',
                        background: `radial-gradient(ellipse at 50% 50%, ${beamColor}${
                          isLocked ? '66' : isLocking ? '44' : '1e'
                        } 0%, ${beamColor}14 52%, transparent 74%)`,
                      }}
                    />

                    {/* Overhead Spotlight Lens Flare Bar */}
                    <div
                      className="absolute top-0 left-1/2 -translate-x-1/2 h-[3px] transition-all duration-500"
                      style={{
                        width: isLocked ? '260px' : isLocking ? '180px' : '110px',
                        background: `linear-gradient(90deg, transparent, ${beamColor}, #ffffff, ${beamColor}, transparent)`,
                        boxShadow: `0 0 ${isLocked ? '28px' : '14px'} ${beamColor}`,
                      }}
                    />
                  </div>
                );
              })()}

              {/* Concentric Circular Radar Target Rings */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center z-10"
              >
                <div className="bb-radar-ring w-[210px] h-[210px] absolute" />
                <div className="bb-radar-ring w-[350px] h-[350px] absolute opacity-85" />
                <div className="bb-radar-ring w-[500px] h-[500px] absolute opacity-55" />
                <div className="w-[1px] h-[340px] bg-gradient-to-b from-transparent via-white/15 to-transparent absolute" />
              </div>

              {/* Main Floating Feathered Horizontal Roulette Strip */}
              <div
                ref={reelContainerRef}
                className="relative w-full overflow-hidden bb-roulette-mask py-4 z-20"
              >
                {/* Center Vertical Selector Pointer */}
                <div className="pointer-events-none absolute top-1 bottom-1 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center justify-between">
                  <div
                    className="w-0 h-0 border-l-[7px] border-r-[7px] border-t-[9px] border-l-transparent border-r-transparent transition-colors duration-500"
                    style={{
                      borderTopColor:
                        spotlightStage === 'locked' && spinRarityColor ? spinRarityColor : '#f59e0b',
                    }}
                  />
                  <div
                    className="w-[2px] flex-1 transition-all duration-500"
                    style={{
                      background:
                        spotlightStage === 'locked' && spinRarityColor
                          ? `linear-gradient(180deg, ${spinRarityColor}, #ffffff, ${spinRarityColor})`
                          : 'linear-gradient(180deg, #f59e0b, rgba(245,158,11,0.8), #f59e0b)',
                      boxShadow: `0 0 14px ${
                        spotlightStage === 'locked' && spinRarityColor ? spinRarityColor : '#f59e0b'
                      }`,
                    }}
                  />
                  <div
                    className="w-0 h-0 border-l-[7px] border-r-[7px] border-b-[9px] border-l-transparent border-r-transparent transition-colors duration-500"
                    style={{
                      borderBottomColor:
                        spotlightStage === 'locked' && spinRarityColor ? spinRarityColor : '#f59e0b',
                    }}
                  />
                </div>

                <div
                  className="flex items-center gap-3 transition-transform ease-[cubic-bezier(0.08,0.88,0.18,1)]"
                  style={{
                    transform: `translateX(-${stripOffsetPx}px)`,
                    transitionDuration: '3150ms',
                  }}
                >
                  {rouletteStrip.map((skin, idx) => {
                    const rarityInfo = RARITY_META[skin.rarity];
                    return (
                      <div
                        key={`${skin.id}_${idx}`}
                        className="bb-cinema-card w-[136px] h-[136px] sm:w-[164px] sm:h-[164px] shrink-0 rounded-[2px] p-3 flex flex-col justify-between relative overflow-hidden"
                      >
                        <div
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-35"
                          style={{
                            background: `radial-gradient(ellipse at 50% 100%, ${rarityInfo.color}66 0%, transparent 72%)`,
                          }}
                        />
                        <div className="flex-1 flex items-center justify-center relative z-10">
                          <WeaponArtwork
                            imageUrl={skin.imageUrl}
                            weapon={skin.weapon}
                            skinName={skin.skinName}
                            category={skin.category}
                            rarity={skin.rarity}
                            accentColor={skin.accentColor}
                            secondaryColor={skin.secondaryColor}
                            className="w-full h-full max-h-[96px]"
                          />
                        </div>
                        <div className="relative z-10 text-left pt-1">
                          <div className="text-[10px] text-slate-300 truncate">{skin.weapon}</div>
                          <div className="text-xs font-bold text-white truncate">
                            {skin.skinName}
                          </div>
                        </div>
                        <div
                          className="absolute inset-x-0 bottom-0 h-[2px]"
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

              {/* Synced 5-Card Mini Zoom Strip Directly Underneath */}
              <div
                ref={miniContainerRef}
                className="relative w-full max-w-[472px] overflow-hidden bb-mini-strip-mask mt-3 z-20"
              >
                <div
                  className="flex items-center gap-2 transition-transform ease-[cubic-bezier(0.08,0.88,0.18,1)]"
                  style={{
                    transform: `translateX(-${miniOffsetPx}px)`,
                    transitionDuration: '3150ms',
                  }}
                >
                  {rouletteStrip.map((skin, idx) => {
                    const rarityInfo = RARITY_META[skin.rarity];
                    return (
                      <div
                        key={`mini_${skin.id}_${idx}`}
                        className="w-[88px] h-[64px] shrink-0 rounded-[2px] bg-[#1c2028]/90 border border-white/[0.08] p-1.5 flex items-center justify-center relative overflow-hidden"
                        style={{ borderBottom: `2px solid ${rarityInfo.color}` }}
                      >
                        <WeaponArtwork
                          imageUrl={skin.imageUrl}
                          weapon={skin.weapon}
                          skinName={skin.skinName}
                          category={skin.category}
                          rarity={skin.rarity}
                          accentColor={skin.accentColor}
                          secondaryColor={skin.secondaryColor}
                          className="w-full h-full"
                        />
                      </div>
                    );
                  })}
                </div>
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
