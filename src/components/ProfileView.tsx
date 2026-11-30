import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  ExternalLink,
  History,
  LogOut,
  PackageOpen,
  Plus,
  Shield,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { UserProfile, UserSettings } from '../types';
import { calculateLevelInfo, formatWearRu, RARITY_META } from '../lib/gameRules';
import type { ProfileTab } from '../lib/routes';
import { WeaponArtwork } from './WeaponArtwork';
import { useSoundEffects } from '../hooks/useSoundEffects';
import { BearCoinIcon, WeaponSilhouette } from './BrandAssets';

interface ProfileViewProps {
  user: UserProfile | null;
  activeTab?: ProfileTab;
  onTabChange?: (tab: ProfileTab) => void;
  onRequireAuth: () => void;
  onLogout: () => void;
  onSellItemsApi: (instanceIds: string[]) => Promise<void>;
  onUpdateSettingsApi: (patch: Partial<UserSettings>) => Promise<void>;
}

export function ProfileView({
  user,
  activeTab,
  onTabChange,
  onRequireAuth,
  onLogout,
  onSellItemsApi,
  onUpdateSettingsApi,
}: ProfileViewProps) {
  const [localTab, setLocalTab] = useState<ProfileTab>('inventory');
  const tab = activeTab ?? localTab;
  const setTab = (nextTab: ProfileTab) => {
    if (onTabChange) {
      onTabChange(nextTab);
    } else {
      setLocalTab(nextTab);
    }
  };
  const [settingsSubTab, setSettingsSubTab] = useState<'main' | 'faceit' | 'premier'>('main');
  const [onlyExpensive, setOnlyExpensive] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [bestPage, setBestPage] = useState(0);

  const [tradeUrl, setTradeUrl] = useState(user?.settings.tradeUrl ?? '');
  const [faceitNick, setFaceitNick] = useState(user?.settings.faceitNickname ?? '');
  const [premierAuth, setPremierAuth] = useState(user?.settings.premierAuthCode ?? '');
  const [premierMatch, setPremierMatch] = useState(user?.settings.premierMatchCode ?? '');

  useEffect(() => {
    if (!user) return;
    setTradeUrl(user.settings.tradeUrl ?? '');
    setFaceitNick(user.settings.faceitNickname ?? '');
    setPremierAuth(user.settings.premierAuthCode ?? '');
    setPremierMatch(user.settings.premierMatchCode ?? '');
  }, [
    user?.id,
    user?.settings.tradeUrl,
    user?.settings.faceitNickname,
    user?.settings.premierAuthCode,
    user?.settings.premierMatchCode,
  ]);

  const levelInfo = useMemo(() => calculateLevelInfo(user?.xp ?? 0), [user?.xp]);
  const { setSoundEnabledState, triggerSound } = useSoundEffects();

  if (!user) {
    return (
      <div className="p-4 md:p-8 max-w-2xl mx-auto mt-10 relative z-10">
        <div className="bb-stage-4k bb-grid-mesh rounded-[6px] p-8 md:p-10 text-center space-y-5 relative overflow-hidden">
          <div
            className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[380px] h-[220px] rounded-full blur-3xl opacity-30"
            style={{
              background: 'radial-gradient(circle, rgba(48, 176, 113, 0.55) 0%, transparent 72%)',
            }}
          />

          <div className="mx-auto w-16 h-16 rounded-[6px] bb-slot-3d flex items-center justify-center relative shadow-xl border border-emerald-400/25">
            <Shield className="w-8 h-8 text-[#34d399]" />
          </div>

          <div className="space-y-2 relative">
            <h1 className="font-display text-3xl font-bold text-white uppercase tracking-wider">
              Профиль Steam
            </h1>
            <p className="text-xs md:text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
              Авторизуйтесь через официальный Steam OpenID, чтобы открыть инвентарь, историю дропов,
              уровень профиля и настройки вывода скинов.
            </p>
          </div>

          <div className="pt-1 relative">
            <button
              type="button"
              onClick={onRequireAuth}
              className="bb-btn-emerald bb-cta-shine bb-tactile px-7 py-3 rounded-[4px] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Войти через Steam</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const totalInventoryValue = user.inventory.reduce((sum, item) => sum + item.price, 0);

  const displayedInventory = onlyExpensive
    ? [...user.inventory].sort((a, b) => b.price - a.price)
    : user.inventory;

  const selectedSellSum = user.inventory
    .filter((i) => selectedIds.includes(i.instanceId))
    .reduce((s, i) => s + i.price, 0);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSellSelected = async () => {
    const ids = selectedIds.length > 0 ? selectedIds : user.inventory.map((i) => i.instanceId);
    if (ids.length === 0) return;
    await onSellItemsApi(ids);
    setSelectedIds([]);
  };

  const saveSettingsPatch = async (patch: Partial<UserSettings>, msg = 'Настройки сохранены') => {
    setSaving(true);
    setSavedNotice(null);
    try {
      await onUpdateSettingsApi(patch);
      setSavedNotice(msg);
      setTimeout(() => setSavedNotice(null), 2500);
    } finally {
      setSaving(false);
    }
  };

  const sortedBest = [...user.inventory].sort((a, b) => b.price - a.price);
  const pageSize = 21;
  const maxPage = Math.max(0, Math.ceil(sortedBest.length / pageSize) - 1);
  const currentBestItems = sortedBest.slice(bestPage * pageSize, bestPage * pageSize + pageSize);

  return (
    <div className="p-4 md:p-6 pb-20 md:pb-8 max-w-[1160px] mx-auto space-y-5 relative z-10">
      {/* Top 4K Profile Navigation Header */}
      <div className="bb-obsidian-4k rounded-[4px] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-3">
          {(
            [
              { id: 'inventory', label: `Инвентарь (${user.inventory.length})` },
              { id: 'profile', label: 'Профиль' },
              { id: 'settings', label: 'Настройки' },
              { id: 'verification', label: 'Верификация' },
              { id: 'history', label: `История (${user.history.length})` },
            ] as const
          ).map((t) => {
            const isActive = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`relative px-3 py-2 text-xs sm:text-sm font-semibold rounded-[3px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive ? 'text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="profile-tab-indicator"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className="absolute inset-x-2 -bottom-0.5 h-[2px] rounded-full bg-gradient-to-r from-[#30b071] via-[#6ee7b7] to-[#30b071] shadow-[0_0_12px_rgba(48,176,113,0.8)]"
                  />
                )}
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="bb-tactile px-3.5 py-1.5 rounded-[3px] bg-white/[0.04] hover:bg-red-500/20 text-xs font-semibold text-slate-300 hover:text-red-200 flex items-center gap-1.5 cursor-pointer border border-white/[0.08] hover:border-red-500/35 whitespace-nowrap shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Выйти</span>
        </button>
      </div>

      {savedNotice && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3 rounded-[4px] bg-[#26935d]/20 border border-[#30b071]/50 text-xs font-semibold text-[#6ee7b7] flex items-center gap-2 shadow-[0_10px_24px_-12px_rgba(48,176,113,0.6)]"
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>{savedNotice}</span>
        </motion.div>
      )}

      {/* TAB: Inventory */}
      {tab === 'inventory' && (
        <section className="space-y-4">
          <div className="bb-obsidian-4k rounded-[4px] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-baseline gap-3">
              <h1 className="font-display text-[26px] font-bold tracking-wider text-white uppercase leading-none">
                ИНВЕНТАРЬ
              </h1>
              <span className="font-mono-num text-xs font-bold text-[#34d399] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] bg-[#161a21] border border-white/[0.07]">
                <span className="text-slate-400 font-normal">Стоимость:</span>
                <span>{totalInventoryValue.toLocaleString('ru-RU')}</span>
                <BearCoinIcon className="w-3 h-3" />
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyExpensive((v) => !v)}
                className={`bb-tactile px-3.5 py-2 rounded-[3px] border text-xs font-bold uppercase flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
                  onlyExpensive
                    ? 'bg-[#26935d] border-[#30b071] text-white shadow-[0_6px_18px_-6px_rgba(48,176,113,0.65)]'
                    : 'bg-[#1c2028] border-white/[0.08] text-slate-300 hover:border-white/20 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Дорогие</span>
              </button>
              <button
                type="button"
                onClick={handleSellSelected}
                disabled={user.inventory.length === 0}
                className="bb-btn-emerald bb-cta-shine bb-tactile px-4 py-2 rounded-[3px] disabled:opacity-45 text-white text-xs font-bold uppercase flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Coins className="w-3.5 h-3.5" />
                <span className="font-mono-num">
                  {selectedIds.length > 0
                    ? `Продать (${selectedSellSum.toLocaleString('ru-RU')})`
                    : 'Продать всё'}
                </span>
              </button>
            </div>
          </div>

          {displayedInventory.length === 0 ? (
            <div className="bb-stage-4k bb-grid-mesh rounded-[4px] p-12 text-center space-y-3">
              <div className="mx-auto w-12 h-12 rounded-[4px] bb-slot-3d flex items-center justify-center text-slate-500">
                <PackageOpen className="w-6 h-6" />
              </div>
              <p className="text-sm text-slate-300">
                Ваш инвентарь пуст. Откройте кейсы, улучшите скины в апгрейдере или соберите контракт!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {displayedInventory.map((item) => {
                const selected = selectedIds.includes(item.instanceId);
                const rarityColor = RARITY_META[item.rarity].color;
                return (
                  <button
                    key={item.instanceId}
                    type="button"
                    onClick={() => toggleSelect(item.instanceId)}
                    className={`bb-tile-3d rounded-[4px] p-3 text-left cursor-pointer group ${
                      selected
                        ? 'ring-2 ring-[#34d399] shadow-[0_14px_30px_-10px_rgba(52,211,153,0.55)]'
                        : ''
                    }`}
                    style={{ borderBottom: `3px solid ${rarityColor}` }}
                  >
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-30 group-hover:opacity-50 transition-opacity"
                      style={{
                        background: `radial-gradient(ellipse at 50% 100%, ${rarityColor}75 0%, transparent 74%)`,
                      }}
                    />

                    <div className="flex items-center justify-between gap-1 mb-1 relative z-10">
                      <div className="font-mono-num text-[11px] font-bold text-[#34d399] inline-flex items-center gap-1">
                        <span>{item.price.toLocaleString('ru-RU')}</span>
                        <BearCoinIcon className="w-3 h-3" />
                      </div>
                      {selected && (
                        <span className="w-4 h-4 rounded-full bg-[#30b071] text-white flex items-center justify-center shadow">
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </div>

                    <div className="h-20 mb-2 flex items-center justify-center relative z-10 transition-transform duration-200 group-hover:scale-105">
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
                    <div className="text-[11px] text-slate-400 truncate relative z-10">
                      {item.statTrak ? 'StatTrak™ ' : ''}
                      {item.weapon}
                    </div>
                    <div className="text-xs font-bold text-white truncate relative z-10">
                      {item.skinName} [{formatWearRu(item.wear)}]
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB: Profile (CT Operator Showcase + 7-Col Trophy Wall + 8 Stats) */}
      {tab === 'profile' && (
        <section className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Left CT Operator Showcase */}
            <div className="lg:col-span-4 bb-obsidian-4k bb-grid-mesh rounded-[4px] p-4 flex gap-3 items-stretch relative overflow-hidden">
              <div
                className="pointer-events-none absolute inset-0 opacity-45"
                style={{
                  background:
                    'radial-gradient(ellipse 68% 60% at 58% 42%, rgba(56, 189, 248, 0.2) 0%, transparent 72%)',
                }}
              />

              <div className="flex flex-col gap-2 w-12 shrink-0 z-10">
                <div
                  title={`Уровень ${levelInfo.level}`}
                  className="bb-slot-3d w-12 h-12 rounded-[4px] flex flex-col items-center justify-center text-[#f59e0b]"
                >
                  <Award className="w-4 h-4" />
                  <span className="text-[10px] font-mono-num font-bold text-white leading-none mt-0.5">
                    {levelInfo.level}
                  </span>
                </div>
                <div
                  title={levelInfo.title}
                  className="bb-slot-3d w-12 h-12 rounded-[4px] flex items-center justify-center text-[#34d399]"
                >
                  <ShieldCheck className="w-5 h-5" />
                </div>
              </div>

              <div className="flex-1 flex flex-col items-center justify-between text-center relative z-10">
                <div className="relative w-full h-[278px] flex items-center justify-center overflow-hidden rounded-[4px]">
                  <img
                    src="/src/assets/images/operator_ct_profile_1795779351766.jpg"
                    alt="Оперативник КТ"
                    className="h-full w-full object-cover object-top"
                    style={{
                      WebkitMaskImage:
                        'radial-gradient(ellipse 74% 86% at 50% 48%, #000 58%, transparent 100%)',
                      maskImage:
                        'radial-gradient(ellipse 74% 86% at 50% 48%, #000 58%, transparent 100%)',
                    }}
                  />
                </div>
                <div className="w-full mt-2 space-y-2">
                  <div>
                    <div className="text-base font-bold text-white truncate">{user.name}</div>
                    <div className="font-mono-num text-[11px] text-slate-400">
                      ID: {user.steamId}
                    </div>
                  </div>
                  <div className="space-y-1 text-left">
                    <div className="flex items-center justify-between text-[10px] font-mono-num">
                      <span className="text-slate-400">
                        УР. {levelInfo.level} · {levelInfo.title}
                      </span>
                      <span className="text-[#34d399] font-bold">{levelInfo.progressPct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-black/55 overflow-hidden border border-white/[0.06]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#26935d] via-[#34d399] to-[#6ee7b7] transition-all duration-300"
                        style={{ width: `${Math.max(4, levelInfo.progressPct)}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right 7-Column Best Items Trophy Grid */}
            <div className="lg:col-span-8 bb-obsidian-4k rounded-[4px] p-4 flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#34d399]" />
                  <span>ЛУЧШИЕ ПРЕДМЕТЫ</span>
                </h2>
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-[11px] text-slate-400">
                    {bestPage + 1} / {maxPage + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setBestPage((p) => Math.max(0, p - 1))}
                      disabled={bestPage === 0}
                      aria-label="Предыдущие предметы"
                      className="bb-tactile w-7 h-7 rounded-[3px] bg-[#252a33] hover:bg-[#313844] border border-white/[0.08] disabled:opacity-35 text-white flex items-center justify-center cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setBestPage((p) => Math.min(maxPage, p + 1))}
                      disabled={bestPage >= maxPage}
                      aria-label="Следующие предметы"
                      className="bb-tactile w-7 h-7 rounded-[3px] bg-[#252a33] hover:bg-[#313844] border border-white/[0.08] disabled:opacity-35 text-white flex items-center justify-center cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 gap-2 flex-1">
                {Array.from({ length: 21 }).map((_, idx) => {
                  const item = currentBestItems[idx];
                  if (item) {
                    const rarityColor = RARITY_META[item.rarity].color;
                    return (
                      <div
                        key={item.instanceId}
                        className="bb-tile-3d rounded-[3px] p-2 flex flex-col justify-between group"
                        style={{ borderBottom: `2px solid ${rarityColor}` }}
                      >
                        <div
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-25 group-hover:opacity-45 transition-opacity"
                          style={{
                            background: `radial-gradient(ellipse at 50% 100%, ${rarityColor}70 0%, transparent 72%)`,
                          }}
                        />
                        <div className="font-mono-num text-[10px] font-bold text-[#34d399] flex items-center justify-between gap-1 relative z-10">
                          <span className="truncate">{item.price.toLocaleString('ru-RU')}</span>
                          <BearCoinIcon className="w-2.5 h-2.5 shrink-0" />
                        </div>
                        <div className="h-12 my-1 flex items-center justify-center relative z-10 transition-transform duration-200 group-hover:scale-105">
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
                        <div className="relative z-10">
                          <div className="text-[9px] text-slate-300 truncate">{item.weapon}</div>
                          <div className="text-[10px] font-semibold text-white truncate">
                            {item.skinName} [{formatWearRu(item.wear)}]
                          </div>
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div
                      key={`empty_${idx}`}
                      className="bb-slot-3d rounded-[3px] p-2 flex flex-col items-center justify-center opacity-55 min-h-[96px]"
                    >
                      <WeaponSilhouette className="w-14 h-7 text-slate-600" />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 8-Stat 4K Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
            {[
              { label: 'Открыто кейсов', val: user.stats.casesOpened.toLocaleString('ru-RU') },
              { label: 'Контрактов', val: user.stats.contractsRun.toLocaleString('ru-RU') },
              { label: 'Улучшений', val: user.stats.upgradesWon.toLocaleString('ru-RU') },
              { label: 'Уровень', val: levelInfo.level },
              { label: 'Инвентарь', val: `${totalInventoryValue.toLocaleString('ru-RU')}` },
              { label: 'Ты бро', val: `${user.daysJoined} дн.` },
              { label: 'Выведено', val: user.stats.withdrawn.toLocaleString('ru-RU') },
              {
                label: 'Бонус апгр.',
                val: `+${levelInfo.upgradeLuckBonusPct.toFixed(1)}%`,
              },
            ].map((st) => (
              <div
                key={st.label}
                className="bb-obsidian-4k bb-tactile rounded-[4px] p-3 text-center hover:border-white/20"
              >
                <div className="text-[10px] uppercase tracking-wider text-slate-400 truncate">
                  {st.label}
                </div>
                <div className="font-mono-num text-base font-bold text-white mt-1 truncate">
                  {st.val}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB: Case & Action History */}
      {tab === 'history' && (
        <section className="bb-obsidian-4k rounded-[4px] overflow-hidden">
          {user.history.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <div className="mx-auto w-12 h-12 rounded-[4px] bb-slot-3d flex items-center justify-center text-slate-500">
                <History className="w-6 h-6" />
              </div>
              <p className="text-sm text-slate-300">
                История пока пуста. Откройте кейс, запустите апгрейд или соберите контракт!
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {user.history.map((h) => (
                <div
                  key={h.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-white/[0.025] transition-colors"
                >
                  <div>
                    <div className="font-bold text-white">{h.title}</div>
                    <div className="font-mono-num text-[11px] text-slate-400 mt-0.5">
                      {new Date(h.timestamp).toLocaleString('ru-RU')}
                    </div>
                  </div>
                  <div className="flex items-center gap-4 font-mono-num">
                    <span className="text-slate-400 inline-flex items-center gap-1">
                      <span>Расход: {h.spent.toLocaleString('ru-RU')}</span>
                      <BearCoinIcon className="w-3 h-3" />
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] ${
                        h.success
                          ? 'bg-[#26935d]/20 text-[#6ee7b7] font-bold border border-[#30b071]/35'
                          : 'bg-red-500/10 text-red-400 border border-red-500/20'
                      }`}
                    >
                      <span>Итог: {h.wonValue.toLocaleString('ru-RU')}</span>
                      <BearCoinIcon className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB: Settings */}
      {tab === 'settings' && (
        <section className="bb-obsidian-4k rounded-[4px] p-5 space-y-5">
          <div className="flex gap-4 border-b border-white/[0.07] pb-2">
            {(
              [
                { id: 'main', label: 'Настройки' },
                { id: 'faceit', label: 'Faceit' },
                { id: 'premier', label: 'Premier' },
              ] as const
            ).map((s) => {
              const active = settingsSubTab === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSettingsSubTab(s.id)}
                  className={`relative text-xs font-bold pb-2 px-1 cursor-pointer transition-colors ${
                    active ? 'text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="settings-subtab-indicator"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.65)]"
                    />
                  )}
                  {s.label}
                </button>
              );
            })}
          </div>

          {settingsSubTab === 'main' && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center pb-3 border-b border-white/[0.06]">
                <label className="font-semibold text-slate-300">Трейд-ссылка</label>
                <div className="md:col-span-2 flex flex-wrap sm:flex-nowrap gap-2">
                  <input
                    type="text"
                    value={tradeUrl}
                    onChange={(e) => setTradeUrl(e.target.value)}
                    placeholder="Введите трейд-ссылку"
                    className="flex-1 min-w-[200px] px-3 py-2 rounded-[3px] bb-input"
                  />
                  <a
                    href="https://steamcommunity.com/my/tradeoffers/privacy#trade_offer_access_url"
                    target="_blank"
                    rel="noreferrer"
                    className="bb-tactile px-3 py-2 rounded-[3px] bg-[#252a33] hover:bg-[#313742] border border-white/[0.08] text-slate-200 flex items-center gap-1 whitespace-nowrap font-semibold"
                  >
                    ГДЕ ПОЛУЧИТЬ? <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center pb-3 border-b border-white/[0.06]">
                <span className="font-semibold text-slate-300">Приватность профиля Steam</span>
                <div className="md:col-span-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => saveSettingsPatch({ steamPrivacy: 'private' })}
                    className={`bb-tactile py-2 rounded-[3px] border font-semibold cursor-pointer ${
                      user.settings.steamPrivacy === 'private'
                        ? 'bg-[#26935d] border-[#30b071] text-white shadow-[0_6px_18px_-6px_rgba(48,176,113,0.6)]'
                        : 'bg-[#171a21] border-white/[0.06] text-slate-400 hover:text-white'
                    }`}
                  >
                    Приватный
                  </button>
                  <button
                    type="button"
                    onClick={() => saveSettingsPatch({ steamPrivacy: 'public' })}
                    className={`bb-tactile py-2 rounded-[3px] border font-semibold cursor-pointer ${
                      user.settings.steamPrivacy === 'public'
                        ? 'bg-[#26935d] border-[#30b071] text-white shadow-[0_6px_18px_-6px_rgba(48,176,113,0.6)]'
                        : 'bg-[#171a21] border-white/[0.06] text-slate-400 hover:text-white'
                    }`}
                  >
                    Публичный
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center pb-3 border-b border-white/[0.06]">
                <span className="font-semibold text-slate-300">Стример мод</span>
                <div className="md:col-span-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => saveSettingsPatch({ streamerMode: true })}
                    className={`bb-tactile py-2 rounded-[3px] border font-semibold cursor-pointer ${
                      user.settings.streamerMode
                        ? 'bg-[#26935d] border-[#30b071] text-white shadow-[0_6px_18px_-6px_rgba(48,176,113,0.6)]'
                        : 'bg-[#171a21] border-white/[0.06] text-slate-400 hover:text-white'
                    }`}
                  >
                    Включён
                  </button>
                  <button
                    type="button"
                    onClick={() => saveSettingsPatch({ streamerMode: false })}
                    className={`bb-tactile py-2 rounded-[3px] border font-semibold cursor-pointer ${
                      !user.settings.streamerMode
                        ? 'bg-[#303642] border-white/20 text-white'
                        : 'bg-[#171a21] border-white/[0.06] text-slate-400 hover:text-white'
                    }`}
                  >
                    Выключен
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center pb-3 border-b border-white/[0.06]">
                <span className="font-semibold text-slate-300 flex items-center gap-2">
                  {user.settings.soundEnabled ? (
                    <Volume2 className="w-4 h-4 text-[#34d399]" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-slate-400" />
                  )}
                  <span>Звуковые эффекты</span>
                </span>
                <div className="md:col-span-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    aria-pressed={user.settings.soundEnabled}
                    onClick={() => {
                      setSoundEnabledState(true);
                      triggerSound('coin');
                      void saveSettingsPatch({ soundEnabled: true }, 'Звуковые эффекты включены');
                    }}
                    className={`bb-tactile py-2 rounded-[3px] border font-semibold cursor-pointer ${
                      user.settings.soundEnabled
                        ? 'bg-[#26935d] border-[#30b071] text-white shadow-[0_6px_18px_-6px_rgba(48,176,113,0.6)]'
                        : 'bg-[#171a21] border-white/[0.06] text-slate-400 hover:text-white'
                    }`}
                  >
                    Включены
                  </button>
                  <button
                    type="button"
                    aria-pressed={!user.settings.soundEnabled}
                    onClick={() => {
                      setSoundEnabledState(false);
                      void saveSettingsPatch({ soundEnabled: false }, 'Звуковые эффекты отключены');
                    }}
                    className={`bb-tactile py-2 rounded-[3px] border font-semibold cursor-pointer ${
                      !user.settings.soundEnabled
                        ? 'bg-[#303642] border-white/20 text-white'
                        : 'bg-[#171a21] border-white/[0.06] text-slate-400 hover:text-white'
                    }`}
                  >
                    Выключены
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => saveSettingsPatch({ tradeUrl })}
                className="bb-btn-emerald bb-cta-shine bb-tactile px-6 py-2.5 rounded-[3px] text-white font-bold uppercase cursor-pointer"
              >
                СОХРАНИТЬ
              </button>
            </div>
          )}

          {settingsSubTab === 'faceit' && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[
                  { step: 1, text: 'Авторизуйтесь в аккаунт Faceit и перейдите в профиль игрока.' },
                  { step: 2, text: 'Скопируйте ваш точный никнейм Faceit.' },
                  { step: 3, text: 'Введите никнейм ниже для учета матчей CS2.' },
                ].map((card) => (
                  <div key={card.step} className="bb-slot-3d p-3.5 rounded-[4px] space-y-1.5">
                    <div className="font-mono-num text-[#34d399] font-bold">Шаг {card.step}</div>
                    <p className="text-slate-300 leading-relaxed">{card.text}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={faceitNick}
                  onChange={(e) => setFaceitNick(e.target.value)}
                  placeholder="Ваш никнейм Faceit"
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-[3px] bb-input"
                />
                <button
                  type="button"
                  onClick={() => saveSettingsPatch({ faceitNickname: faceitNick }, 'Faceit привязан')}
                  className="bb-btn-emerald bb-cta-shine bb-tactile px-4 py-2 rounded-[3px] text-white font-bold cursor-pointer"
                >
                  Я вступил · Сохранить
                </button>
              </div>
            </div>
          )}

          {settingsSubTab === 'premier' && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[
                  { step: 1, text: 'Откройте help.steampowered.com → Игровая статистика CS2.' },
                  { step: 2, text: 'Скопируйте Authentication Code (XXXX-XXXXX-XXXX).' },
                  { step: 3, text: 'Вставьте код последнего матча для верификации Premier.' },
                ].map((card) => (
                  <div key={card.step} className="bb-slot-3d p-3.5 rounded-[4px] space-y-1.5">
                    <div className="font-mono-num text-[#34d399] font-bold">Шаг {card.step}</div>
                    <p className="text-slate-300 leading-relaxed">{card.text}</p>
                  </div>
                ))}
              </div>
              <input
                type="text"
                value={premierAuth}
                onChange={(e) => setPremierAuth(e.target.value)}
                placeholder="XXXX-XXXXX-XXXX"
                className="w-full px-3 py-2 rounded-[3px] bb-input font-mono-num"
              />
              <input
                type="text"
                value={premierMatch}
                onChange={(e) => setPremierMatch(e.target.value)}
                placeholder="CSGO-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX"
                className="w-full px-3 py-2 rounded-[3px] bb-input font-mono-num"
              />
              <button
                type="button"
                onClick={() =>
                  saveSettingsPatch(
                    { premierAuthCode: premierAuth, premierMatchCode: premierMatch },
                    'Коды Premier сохранены'
                  )
                }
                className="bb-btn-emerald bb-cta-shine bb-tactile px-5 py-2 rounded-[3px] text-white font-bold cursor-pointer"
              >
                СОХРАНИТЬ
              </button>
            </div>
          )}
        </section>
      )}

      {/* TAB: Verification */}
      {tab === 'verification' && (
        <section className="bb-obsidian-4k rounded-[4px] p-5 space-y-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#34d399]" />
              <span>Верификация</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Пройдите верификацию и получите доступ к бонусам и ограниченным функциям сайта
            </p>
          </div>
          {[1, 2, 3, 4].map((lvl) => {
            const passed = user.settings.verificationLevel >= lvl;
            return (
              <div
                key={lvl}
                className="bb-slot-3d p-3.5 rounded-[4px] flex items-center justify-between text-xs hover:border-white/15"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-6 h-6 rounded-[3px] flex items-center justify-center font-mono-num font-bold ${
                      passed
                        ? 'bg-[#26935d]/25 text-[#6ee7b7] border border-[#30b071]/40'
                        : 'bg-white/[0.04] text-slate-400 border border-white/[0.07]'
                    }`}
                  >
                    {lvl}
                  </span>
                  <span className="font-semibold text-white">Уровень {lvl}</span>
                </div>
                {passed ? (
                  <span className="text-[#34d399] font-bold inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    <span>Подтверждён</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      saveSettingsPatch(
                        { verificationLevel: lvl },
                        `Верификация уровня ${lvl} пройдена`
                      )
                    }
                    className="bb-tactile px-3 py-1.5 rounded-[3px] bg-[#252a33] hover:bg-[#26935d] border border-white/[0.08] hover:border-[#30b071] text-amber-300 hover:text-white font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Требуется верификация</span>
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
