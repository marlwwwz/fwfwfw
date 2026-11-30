import { useState } from 'react';
import {
  ArrowUpRight,
  ChevronRight,
  Gift,
  PackageOpen,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { AppView, CaseDefinition, SiteStats, UserProfile } from '../types';
import { BearCoinIcon, CaseArtwork3D } from './BrandAssets';
import { getCaseCardImage } from '../data/caseAssets';

interface HomeHubProps {
  user: UserProfile | null;
  cases: CaseDefinition[];
  siteStats: SiteStats;
  onNavigate: (view: AppView) => void;
  onOpenCase: (caseId: string) => void;
  onClaimMonthly: () => Promise<void>;
  onOpenRewardsTab: (
    tab: 'daily' | 'quests' | 'levels' | 'achievements' | 'referrals' | 'leaderboard'
  ) => void;
}

export function HomeHub({
  user,
  cases,
  siteStats,
  onNavigate,
  onOpenCase,
  onClaimMonthly,
  onOpenRewardsTab,
}: HomeHubProps) {
  const [caseTab, setCaseTab] = useState<'new' | 'popular'>('new');
  const [claimingMonthly, setClaimingMonthly] = useState(false);

  const displayedCases =
    caseTab === 'new'
      ? cases.filter((c) => c.tag === 'new' || c.tag === 'vip').slice(0, 4)
      : cases.filter((c) => c.tag === 'popular' || c.tag === 'vip').slice(0, 4);

  const monthlyCurrent = user ? user.monthlyProgress : 0;
  const monthlyPct = Math.min(100, Math.round((monthlyCurrent / 5000) * 100));
  const weeklyPct = Math.min(100, ((user?.weeklyXp ?? 0) / 2000) * 100);
  const canClaimMonthly = Boolean(user && !user.monthlyClaimed && monthlyCurrent >= 5000);

  const handleMonthlyClick = async () => {
    if (!canClaimMonthly || claimingMonthly) return;
    setClaimingMonthly(true);
    try {
      await onClaimMonthly();
    } finally {
      setClaimingMonthly(false);
    }
  };

  return (
    <div className="relative min-h-full pb-20 md:pb-6 flex flex-col justify-between">
      {/* Main Hangar Layout: Left Floating 4K Stack + Right Open Hangar / 3D Chicken Pallet */}
      <div className="relative px-4 md:px-6 pt-4 md:pt-5 flex-1 flex flex-col justify-between">
        {/* Left Floating 4K Card Stack */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-[545px] space-y-3 relative z-10"
        >
          {/* 1. Referral Farm 4K Full-Width Panoramic Banner */}
          <button
            type="button"
            onClick={() => onOpenRewardsTab('referrals')}
            className="bb-tile-3d bb-cta-shine w-full relative overflow-hidden rounded-[4px] border border-amber-400/25 text-left group cursor-pointer shadow-[0_18px_40px_-14px_rgba(0,0,0,0.88),0_0_28px_-12px_rgba(245,158,11,0.35)] bg-[#5a3316]"
          >
            <img
              src="/assets/aistudio/image_a284a95d.png"
              alt="Реферальная ферма"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-left group-hover:scale-[1.03] transition-transform duration-500 ease-out"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(56,30,12,0.35) 26%, rgba(52,27,10,0.72) 55%, rgba(44,22,8,0.85) 100%)',
              }}
            />
            <div className="relative z-10 min-h-[82px] pl-36 sm:pl-40 pr-4 py-2.5 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-[15px] font-bold tracking-wider text-white uppercase leading-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)]">
                    РЕФЕРАЛЬНАЯ ФЕРМА
                  </h2>
                  <span className="px-1.5 py-0.5 rounded-[2px] bg-amber-400/20 border border-amber-300/35 text-[9px] font-bold uppercase tracking-wider text-amber-200">
                    BONUS
                  </span>
                </div>
                <p className="text-[11px] text-amber-50/95 mt-1 leading-snug drop-shadow-[0_1px_4px_rgba(0,0,0,0.75)]">
                  Приглашай друзей. Выращивай куриц. Обменивай свою стаю на скины.
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-amber-200/90 group-hover:text-white group-hover:translate-x-1 transition-all shrink-0" />
            </div>
          </button>

          {/* 2. Operation Spring Spectrum 4K Prismatic Card */}
          <div className="bb-obsidian-4k bb-grid-mesh rounded-[4px] overflow-hidden relative group hover:border-sky-300/25 transition-colors">
            <div
              className="pointer-events-none absolute -left-10 top-4 w-44 h-36 rounded-full blur-2xl opacity-35 group-hover:opacity-60 transition-opacity"
              style={{
                background:
                  'radial-gradient(circle, rgba(56,189,248,0.55) 0%, rgba(16,185,129,0.28) 55%, transparent 75%)',
              }}
            />
            <div className="flex items-center justify-between pl-4 pr-0 border-b border-white/[0.07] bg-black/20 relative z-10">
              <div className="py-2 text-[13px] font-bold tracking-wide text-white uppercase font-display flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>
                  ОПЕРАЦИЯ{' '}
                  <span className="font-sans normal-case font-semibold text-sky-200">
                    Spring Spectrum
                  </span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => onOpenRewardsTab('quests')}
                className="bb-cta-shine bb-tactile px-4 py-2 bg-gradient-to-b from-[#93e0ff] to-[#38bdf8] hover:brightness-110 text-[#0b1522] text-[11px] font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer shadow-[-4px_0_20px_-4px_rgba(56,189,248,0.5)]"
              >
                ПОЛУЧИТЬ ПРОПУСК
              </button>
            </div>
            <div className="px-4 py-2 flex items-center gap-3.5 relative z-10">
              <div className="w-[68px] h-[58px] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform duration-300">
                <img
                  src="/assets/aistudio/image_11484ae8.png"
                  alt="Spring Spectrum"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain drop-shadow-[0_4px_14px_rgba(125,211,252,0.5)]"
                />
              </div>
              <p className="text-[12px] text-slate-200/95 leading-snug">
                Выполняйте квесты, повышайте уровень и открывайте привилегии апгрейдера
              </p>
            </div>
          </div>

          {/* 3. Weekly Rewards 4K Obsidian-Violet Striped Card */}
          <button
            type="button"
            onClick={() => onOpenRewardsTab('daily')}
            className="bb-tile-3d bb-cta-shine w-full text-left rounded-[4px] px-4 py-3.5 cursor-pointer group border border-fuchsia-400/25 shadow-[0_18px_38px_-14px_rgba(0,0,0,0.88),0_0_28px_-12px_rgba(192,38,211,0.38)]"
            style={{
              background:
                'repeating-linear-gradient(-52deg, rgba(255,255,255,0.045) 0px, rgba(255,255,255,0.045) 18px, transparent 18px, transparent 38px), radial-gradient(90% 80% at 88% 12%, rgba(217,70,239,0.22) 0%, transparent 60%), linear-gradient(110deg, #4b156b 0%, #651f8c 55%, #371050 100%)',
            }}
          >
            <div
              className="pointer-events-none absolute -right-12 -top-10 w-44 h-36 rounded-full blur-2xl opacity-35 group-hover:opacity-55 transition-opacity"
              style={{
                background: 'radial-gradient(circle, rgba(232,121,249,0.5) 0%, transparent 72%)',
              }}
            />
            <div className="flex items-center justify-between relative z-10">
              <div>
                <h3 className="text-[16px] font-bold text-white leading-tight drop-shadow">
                  Недельные награды
                </h3>
                <p className="text-[11px] text-purple-100/85 mt-1">
                  Получите бесплатные награды выполняя задания каждый день.
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-white/90 group-hover:translate-x-1 transition-transform shrink-0" />
            </div>
            <div className="mt-3.5 flex items-center gap-3 relative z-10">
              <span className="font-mono-num text-[13px] font-bold text-white whitespace-nowrap px-2 py-0.5 rounded-[2px] bg-black/35 border border-white/10">
                {user ? user.weeklyXp : 0} XP
              </span>
              <div className="flex-1 h-2 rounded-full bg-black/50 border border-white/10 overflow-hidden p-[1px]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-purple-300 via-fuchsia-300 to-white transition-all duration-300 shadow-[0_0_10px_rgba(240,171,252,0.8)]"
                  style={{ width: `${Math.max(weeklyPct, 2)}%` }}
                />
              </div>
              <div className="w-7 h-7 rounded-[3px] bg-black/30 border border-white/15 flex items-center justify-center shrink-0">
                <Gift className="w-3.5 h-3.5 text-fuchsia-200" />
              </div>
            </div>
          </button>

          {/* 4. Monthly Container 4K Vault Card */}
          <div className="bb-obsidian-4k bb-grid-mesh rounded-[4px] px-4 py-3.5 relative overflow-hidden group hover:border-amber-400/25 transition-colors">
            <div
              className="pointer-events-none absolute -right-8 bottom-0 w-44 h-28 rounded-full blur-2xl opacity-25 group-hover:opacity-45 transition-opacity"
              style={{
                background: 'radial-gradient(circle, rgba(245,158,11,0.5) 0%, transparent 72%)',
              }}
            />
            <div className="flex items-start justify-between gap-2 relative z-10">
              <div>
                <h3 className="text-[16px] font-bold text-white leading-tight flex items-center gap-2">
                  <span>Ежемесячный контейнер!</span>
                </h3>
                <p className="text-[11px] text-slate-300 mt-1 leading-snug max-w-[400px]">
                  Выполняйте задания или открывайте кейсы и получите в подарок ежемесячный
                  контейнер BrownBear!
                </p>
              </div>
              {canClaimMonthly ? (
                <button
                  type="button"
                  onClick={handleMonthlyClick}
                  disabled={claimingMonthly}
                  className="bb-btn-emerald bb-cta-shine bb-tactile px-3.5 py-1.5 rounded-[3px] text-white text-[11px] font-bold cursor-pointer shrink-0"
                >
                  {claimingMonthly ? 'Открытие...' : 'Забрать'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenRewardsTab('quests')}
                  aria-label="Перейти к заданиям месяца"
                  className="bb-tactile w-7 h-7 rounded-[3px] bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] flex items-center justify-center text-slate-300 hover:text-white cursor-pointer shrink-0"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="mt-3 flex items-center gap-4 relative z-10">
              <div className="flex-1">
                <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1.5">
                  <span>Текущий прогресс:</span>
                  <span className="font-mono-num font-bold text-white inline-flex items-center gap-1">
                    {monthlyCurrent.toLocaleString('ru-RU')} <BearCoinIcon className="w-3 h-3" /> / 5
                    000 <BearCoinIcon className="w-3 h-3" />
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#101318] border border-white/[0.07] overflow-hidden p-[1px]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#0284c7] via-[#38bdf8] to-[#7dd3fc] transition-all duration-300 shadow-[0_0_10px_rgba(56,189,248,0.65)]"
                    style={{ width: `${Math.max(monthlyPct, 2)}%` }}
                  />
                </div>
              </div>
              <div className="bb-tile-3d w-16 h-12 rounded-[4px] overflow-hidden border-b-2 border-amber-400 shrink-0">
                <img
                  src="/src/assets/images/case_monthly_gold_1795779350560.jpg"
                  alt="Ежемесячный контейнер"
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                />
              </div>
            </div>
          </div>

          {/* 5. 4K Cases Showcase Row */}
          <section className="bb-obsidian-4k rounded-[4px] p-3.5">
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-2 mb-3">
              <div className="flex items-center gap-4">
                {(
                  [
                    { id: 'new', label: 'Новые' },
                    { id: 'popular', label: 'Популярные' },
                  ] as const
                ).map((t) => {
                  const active = caseTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setCaseTab(t.id)}
                      className={`relative text-xs font-semibold pb-2 transition-colors cursor-pointer ${
                        active ? 'text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="home-cases-tab-indicator"
                          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                          className="absolute inset-x-0 -bottom-[9px] h-[2px] rounded-full bg-gradient-to-r from-[#30b071] via-[#6ee7b7] to-[#30b071] shadow-[0_0_10px_rgba(48,176,113,0.85)]"
                        />
                      )}
                      {t.label}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => onNavigate('cases')}
                className="bb-tactile px-2.5 py-1 rounded-[3px] bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] text-[11px] font-semibold text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Посмотреть все</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {displayedCases.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onOpenCase(c.id)}
                  className="group bb-tile-3d rounded-[4px] p-2 text-left cursor-pointer"
                >
                  <CaseArtwork3D
                    boxColor={c.boxColor}
                    emblemColor={c.emblemColor}
                    emblemLabel={c.emblemLabel}
                    imageUrl={getCaseCardImage(c.id, c.boxColor, c.emblemColor, c.visualTheme)}
                    size="sm"
                  />
                  <div className="text-[11px] font-semibold text-white truncate mt-2 relative z-10">
                    {c.name}
                  </div>
                  <div className="font-mono-num text-[11px] font-bold text-[#34d399] mt-0.5 inline-flex items-center gap-1 relative z-10">
                    <span>{c.price.toLocaleString('ru-RU')}</span>
                    <BearCoinIcon className="w-3 h-3" />
                  </div>
                </button>
              ))}
            </div>
          </section>
        </motion.div>

        {/* Bottom 6-Column 4K Hangar Telemetry Bar */}
        <div className="mt-6 relative z-10">
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {[
              { label: 'Зарегистрировано', val: siteStats.registeredUsers, icon: Users },
              { label: 'Открыто кейсов', val: siteStats.casesOpened, icon: PackageOpen },
              { label: 'Скинов выбито', val: siteStats.matchesPlayed, icon: Trophy },
              { label: 'Контрактов', val: siteStats.recolored, icon: ShieldCheck },
              { label: 'Апгрейдов', val: siteStats.upgradesDone, icon: Sparkles },
              {
                label: 'Игроков онлайн',
                val: siteStats.playersOnline,
                icon: Users,
                live: true,
              },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="bb-obsidian-4k bb-tactile rounded-[4px] px-3 py-2.5 text-center hover:border-white/20 group relative overflow-hidden"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-3 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent"
                  />
                  <div className="text-[11px] text-slate-400 truncate">
                    {stat.label}
                  </div>
                  <div className="mt-1.5 flex items-center justify-center gap-2 font-display text-lg font-bold text-white font-mono-num">
                    <span
                      className={`w-6 h-6 rounded-[3px] bb-slot-3d flex items-center justify-center transition-colors ${
                        stat.live
                          ? 'text-[#34d399] border border-[#34d399]/35'
                          : 'text-slate-400 group-hover:text-[#34d399]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <span>{stat.val.toLocaleString('ru-RU')}</span>
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
}
