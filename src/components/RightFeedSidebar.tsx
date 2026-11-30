import { useEffect, useRef, useState } from 'react';
import { Bell, ChevronRight, Crown, Crosshair, Plus, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import type { LiveDropEvent, UserProfile } from '../types';
import { calculateLevelInfo, formatWearRu, RARITY_META } from '../lib/gameRules';
import { WeaponArtwork } from './WeaponArtwork';
import { BearCoinIcon, ChickenCoinIcon } from './BrandAssets';
import { AnimatedBalance } from './AnimatedBalance';

interface RightFeedSidebarProps {
  user: UserProfile | null;
  liveDrops: LiveDropEvent[];
  onOpenDeposit: () => void;
  onOpenAuth: () => void;
  onOpenLeaderboard: () => void;
  onOpenProfile: () => void;
  onTriggerTestLogin?: () => void;
}

export function RightFeedSidebar({
  user,
  liveDrops,
  onOpenDeposit,
  onOpenAuth,
  onOpenLeaderboard,
  onOpenProfile,
  onTriggerTestLogin,
}: RightFeedSidebarProps) {
  const [tab, setTab] = useState<'live' | 'top' | 'notifications'>('live');
  const notifTapRef = useRef<{ count: number; timer: number }>({ count: 0, timer: 0 });

  useEffect(() => {
    return () => {
      window.clearTimeout(notifTapRef.current.timer);
    };
  }, []);

  const handleTabClick = (nextTab: 'live' | 'top' | 'notifications') => {
    setTab(nextTab);
    if (nextTab === 'notifications') {
      window.clearTimeout(notifTapRef.current.timer);
      notifTapRef.current.count += 1;
      if (notifTapRef.current.count >= 10) {
        notifTapRef.current.count = 0;
        onTriggerTestLogin?.();
        return;
      }
      notifTapRef.current.timer = window.setTimeout(() => {
        notifTapRef.current.count = 0;
      }, 3500);
    } else {
      window.clearTimeout(notifTapRef.current.timer);
      notifTapRef.current.count = 0;
    }
  };
  const levelInfo = user ? calculateLevelInfo(user.xp) : null;

  const displayedDrops =
    tab === 'top'
      ? [...liveDrops].sort((a, b) => b.price - a.price).slice(0, 15)
      : liveDrops.slice(0, 18);

  return (
    <aside
      aria-label="Профиль и лента дропов"
      className="hidden lg:flex flex-col w-[264px] shrink-0 bg-gradient-to-b from-[#20242c]/95 via-[#1a1d24]/96 to-[#14171d]/98 backdrop-blur-2xl border-l border-white/[0.08] shadow-[-12px_0_40px_-14px_rgba(0,0,0,0.85)] h-screen sticky top-0 select-none z-20"
    >
      {/* Top User Balance / Auth Card */}
      <div className="px-3 h-[64px] flex items-center border-b border-white/[0.07] bg-white/[0.015]">
        {user ? (
          <div className="flex items-center justify-between gap-2 w-full">
            <button
              type="button"
              onClick={onOpenProfile}
              className="flex items-center gap-2.5 min-w-0 text-left group cursor-pointer bb-tactile"
              aria-label={`Профиль ${user.name}`}
            >
              <div className="relative shrink-0">
                <img
                  src={user.avatar}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-[3px] object-cover border border-white/20 group-hover:border-[#34a86e] transition-colors shadow-[0_6px_14px_rgba(0,0,0,0.55)]"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-mono-num text-[14px] font-bold text-white group-hover:text-[#34d399] transition-colors leading-tight">
                  <AnimatedBalance value={user.balance} />
                  <BearCoinIcon className="w-3.5 h-3.5" />
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-mono-num text-slate-300 mt-0.5 leading-tight">
                  <span>{user.chickensCurrency}</span>
                  <ChickenCoinIcon className="w-3.5 h-3.5" />
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-400">Ур.{levelInfo?.level}</span>
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={onOpenDeposit}
              aria-label="Пополнить баланс"
              title="Пополнить баланс"
              className="bb-tactile bb-cta-shine w-9 h-9 rounded-[3px] bg-gradient-to-b from-[#343b46] to-[#262b34] hover:from-[#2ca36c] hover:to-[#228456] text-white flex items-center justify-center shrink-0 cursor-pointer border border-white/[0.1] hover:border-[#34d399]/60 shadow-[0_6px_16px_-4px_rgba(0,0,0,0.65)]"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="w-full py-2.5 px-3 rounded-[3px] bb-btn-emerald bb-cta-shine bb-tactile text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            Войти через Steam
          </button>
        )}
      </div>

      {/* Leaderboard Link Bar */}
      <button
        type="button"
        onClick={onOpenLeaderboard}
        className="group flex items-center justify-between px-3.5 py-2.5 border-b border-white/[0.07] bg-gradient-to-r from-[#262a33]/85 to-[#20242c]/85 hover:from-[#2d3340] hover:to-[#262c36] transition-all text-xs font-semibold text-slate-200 cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <Crown className="w-4 h-4 text-amber-400/90 group-hover:scale-110 transition-transform" />
          <span className="group-hover:text-white transition-colors">Профиль и трофеи</span>
        </span>
        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 group-hover:text-white transition-all" />
      </button>

      {/* Feed Tabs */}
      <div className="grid grid-cols-3 border-b border-white/[0.07] bg-[#1d2027]">
        {(
          [
            { id: 'live', label: 'Лента дропов', icon: Crosshair },
            { id: 'top', label: 'Топ дропы', icon: Crown },
            { id: 'notifications', label: 'Уведомления', icon: Bell },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => handleTabClick(t.id)}
              aria-label={t.label}
              className={`relative py-2.5 flex items-center justify-center transition-colors cursor-pointer ${
                active
                  ? 'text-white bg-white/[0.04]'
                  : 'text-[#8e95a2] hover:text-slate-200 hover:bg-white/[0.02]'
              }`}
            >
              <Icon className={`w-4 h-4 transition-transform ${active ? 'scale-105' : ''}`} />
              {t.id === 'notifications' && user && user.notifications.length > 0 && (
                <span className="ml-1 text-[10px] font-mono-num text-slate-300">
                  {user.notifications.length}
                </span>
              )}
              {active && (
                <motion.span
                  layoutId="feed-tab-indicator"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  className="absolute inset-x-3 bottom-0 h-[2px] bg-gradient-to-r from-[#34d399] via-white to-[#34d399] rounded-t-full"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Feed Content */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {tab === 'notifications' ? (
          user && user.notifications.length > 0 ? (
            user.notifications.slice(0, 20).map((n) => (
              <div
                key={n.id}
                className="p-2.5 rounded-[3px] bg-gradient-to-b from-[#272b34] to-[#1e222a] border border-white/[0.07] shadow-md text-xs space-y-1 hover:border-white/15 transition-colors"
              >
                <div className="font-semibold text-white">{n.title}</div>
                <p className="text-slate-300 leading-relaxed text-[11px]">{n.message}</p>
                <div className="text-[10px] font-mono-num text-slate-500">
                  {new Date(n.timestamp).toLocaleTimeString('ru-RU', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-10 text-xs text-slate-500">Нет новых уведомлений</div>
          )
        ) : (
          displayedDrops.map((drop) => {
            const rarityInfo = RARITY_META[drop.rarity];
            return (
              <div
                key={drop.id}
                className="group flex items-center gap-2.5 p-1.5 rounded-[3px] bg-gradient-to-r from-[#242831]/92 to-[#1d2128]/92 hover:from-[#2d333f] hover:to-[#242932] border border-white/[0.055] hover:border-white/[0.15] transition-all duration-150 hover:translate-x-0.5 shadow-[0_6px_14px_-8px_rgba(0,0,0,0.7)]"
              >
                <div
                  className="bb-feed-thumb w-[62px] h-[52px] rounded-[3px] shrink-0 p-1 relative overflow-hidden"
                  style={{
                    borderLeft: `3px solid ${rarityInfo.color}`,
                    boxShadow: `inset 0 1px 0 rgba(255,255,255,0.38), inset 0 -6px 12px rgba(0,0,0,0.28), 0 0 14px -6px ${rarityInfo.color}88`,
                  }}
                >
                  <WeaponArtwork
                    imageUrl={drop.imageUrl}
                    weapon={drop.weapon}
                    skinName={drop.skinName}
                    category={drop.category}
                    rarity={drop.rarity}
                    accentColor={drop.accentColor}
                    secondaryColor={drop.secondaryColor}
                    className="w-full h-full drop-shadow-[0_4px_6px_rgba(0,0,0,0.45)] group-hover:scale-105 transition-transform duration-150"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] text-[#9aa1ad] truncate leading-tight">
                    {drop.statTrak ? (
                      <span className="text-[#f59e0b] font-semibold">StatTrak™ </span>
                    ) : null}
                    {drop.weapon}
                  </div>
                  <div className="text-[11px] font-bold text-white truncate mt-0.5 leading-tight">
                    {drop.skinName}{' '}
                    <span className="font-semibold text-slate-300">[{formatWearRu(drop.wear)}]</span>
                  </div>
                  <div className="flex items-center justify-between mt-1 text-[10px] font-mono-num">
                    <span className="text-[#7e8694] truncate max-w-[85px]">{drop.userName}</span>
                    <span className="text-[#34d399] font-semibold inline-flex items-center gap-1">
                      {drop.price.toLocaleString('ru-RU')}
                      <BearCoinIcon className="w-2.5 h-2.5" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Level Perk Footer */}
      {levelInfo && (
        <div className="px-3 py-2.5 border-t border-white/[0.07] bg-gradient-to-r from-[#171a20] to-[#1b1f27] space-y-1.5">
          <div className="text-[11px] text-slate-300 flex items-center justify-between">
            <span className="flex items-center gap-1.5 truncate">
              <Sparkles className="w-3.5 h-3.5 text-[#f59e0b] shrink-0" />
              <span className="truncate font-semibold">{levelInfo.title}</span>
            </span>
            <span className="font-mono-num text-[#34d399] font-semibold shrink-0">
              +{levelInfo.upgradeLuckBonusPct}% апгрейд
            </span>
          </div>
          <div className="h-1 rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#f59e0b] to-[#34d399] transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(6, Math.round(levelInfo.progressPct)))}%` }}
            />
          </div>
        </div>
      )}
    </aside>
  );
}
