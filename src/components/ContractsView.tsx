import { useMemo, useState } from 'react';
import { Info, Search, Sparkles, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { InventoryItem, RarityTier } from '../types';
import { formatWearRu, RARITY_META } from '../lib/gameRules';
import { WeaponArtwork } from './WeaponArtwork';
import { BearCoinIcon, WeaponSilhouette } from './BrandAssets';
import { useSoundEffects } from '../hooks/useSoundEffects';

interface ContractsViewProps {
  isAuthenticated: boolean;
  inventory: InventoryItem[];
  onExecuteContractApi: (
    instanceIds: string[],
    mode: 'normal' | 'native' | 'covert'
  ) => Promise<{ resultItem: InventoryItem; totalInput: number }>;
  onRequireAuth: () => void;
}

const MODE_META: Record<
  'normal' | 'native' | 'covert',
  { label: string; rangeLabel: string; accent: string }
> = {
  normal: { label: 'Обычный', rangeLabel: 'x0.3 – x10', accent: '#34d399' },
  native: { label: 'Нативный', rangeLabel: 'x0.4 – x6', accent: '#38bdf8' },
  covert: { label: 'Тайный', rangeLabel: 'x0.5 – x12', accent: '#f87171' },
};

export function ContractsView({
  isAuthenticated,
  inventory,
  onExecuteContractApi,
  onRequireAuth,
}: ContractsViewProps) {
  const { triggerSound } = useSoundEffects();
  const [mode, setMode] = useState<'normal' | 'native' | 'covert'>('normal');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [rarityFilter, setRarityFilter] = useState<RarityTier | 'all'>('all');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{ item: InventoryItem; totalInput: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedItems = useMemo(
    () => inventory.filter((i) => selectedIds.includes(i.instanceId)),
    [inventory, selectedIds]
  );

  const totalValue = useMemo(
    () => Math.round(selectedItems.reduce((s, i) => s + i.price, 0) * 100) / 100,
    [selectedItems]
  );

  const minRange = Math.round(totalValue * (mode === 'covert' ? 0.5 : mode === 'native' ? 0.4 : 0.3));
  const maxRange = Math.round(totalValue * (mode === 'covert' ? 12 : mode === 'native' ? 6 : 10));

  const filteredInventory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((item) => {
      if (rarityFilter !== 'all' && item.rarity !== rarityFilter) return false;
      if (q && !`${item.weapon} ${item.skinName}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [inventory, search, rarityFilter]);

  const toggleItem = (id: string) => {
    setResult(null);
    setErrorMsg(null);
    triggerSound('pick_up');
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 10) return prev;
      return [...prev, id];
    });
  };

  const handleRun = async () => {
    if (selectedIds.length < 3 || running) return;
    setRunning(true);
    setErrorMsg(null);
    try {
      const res = await onExecuteContractApi(selectedIds, mode);
      setResult({ item: res.resultItem, totalInput: res.totalInput });
      setSelectedIds([]);
      triggerSound('case_win', {
        isRare: res.resultItem.rarity === 'gold' || res.resultItem.rarity === 'covert',
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ошибка выполнения контракта');
    } finally {
      setRunning(false);
    }
  };

  const activeModeMeta = MODE_META[mode];
  const chargePct = Math.min(100, Math.round((selectedItems.length / 10) * 100));

  return (
    <div className="p-4 md:p-6 pb-20 md:pb-8 max-w-[1120px] mx-auto space-y-5 relative z-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[28px] font-bold tracking-wider text-white uppercase leading-none drop-shadow-[0_4px_16px_rgba(0,0,0,0.75)]">
            КОНТРАКТ ОБМЕНА
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Синтез 3–10 скинов в новый предмет с диапазоном {activeModeMeta.rangeLabel}
          </p>
        </div>

        <div className="flex bg-[#16181e] border border-white/[0.08] rounded-[4px] p-1 shadow-inner">
          {(['normal', 'native', 'covert'] as const).map((m) => {
            const active = mode === m;
            const meta = MODE_META[m];
            return (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`relative px-4 py-1.5 rounded-[3px] text-xs font-semibold transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-[#8e95a2] hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="contract-mode-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-[3px] bg-gradient-to-b from-[#393f4b] to-[#292d36] border border-white/12 shadow-md"
                  />
                )}
                <span className="relative z-10">{meta.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <div
        className="bb-obsidian-4k rounded-[4px] px-4 py-3 flex items-center gap-3 text-xs text-slate-300"
        style={{
          boxShadow: `0 20px 44px -20px rgba(0,0,0,0.9), inset 0 1px 0 ${activeModeMeta.accent}33`,
        }}
      >
        <Info className="w-4 h-4 shrink-0" style={{ color: activeModeMeta.accent }} />
        <span>
          <strong className="text-white uppercase">{activeModeMeta.label} режим:</strong>{' '}
          Обмениваете от 3 до 10 предметов на случайный предмет в диапазоне{' '}
          <span className="font-mono-num font-bold text-white">{activeModeMeta.rangeLabel}</span> от
          суммы.
        </span>
      </div>

      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 280, damping: 24 }}
            className="relative overflow-hidden rounded-[4px] bg-gradient-to-r from-[#172822]/95 via-[#1f322a]/95 to-[#18222a]/95 backdrop-blur-xl border border-[#34d399]/55 p-4 flex flex-wrap items-center justify-between gap-4 shadow-[0_24px_56px_-18px_rgba(0,0,0,0.92)]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-10 inset-y-0 w-64 opacity-35 blur-2xl"
              style={{
                background: `radial-gradient(circle, ${RARITY_META[result.item.rarity].color}88 0%, transparent 72%)`,
              }}
            />
            <div className="flex items-center gap-4 relative z-10">
              <div className="w-24 h-16 shrink-0 drop-shadow-[0_12px_18px_rgba(0,0,0,0.7)]">
                <WeaponArtwork
                  imageUrl={result.item.imageUrl}
                  weapon={result.item.weapon}
                  skinName={result.item.skinName}
                  category={result.item.category}
                  rarity={result.item.rarity}
                  accentColor={result.item.accentColor}
                  secondaryColor={result.item.secondaryColor}
                />
              </div>
              <div className="space-y-0.5">
                <div className="text-xs text-[#6ee7b7] font-bold uppercase tracking-wider">
                  Контракт выполнен
                </div>
                <div className="text-base font-bold text-white">
                  {result.item.weapon} | {result.item.skinName}{' '}
                  <span className="text-slate-300">[{formatWearRu(result.item.wear)}]</span>
                </div>
                <div className="font-mono-num text-xs text-slate-300 flex flex-wrap items-center gap-1.5">
                  <span>Вложено: {result.totalInput.toLocaleString('ru-RU')}</span>
                  <BearCoinIcon className="w-3 h-3" />
                  <span>→ Получено:</span>
                  <span className="text-[#34d399] font-bold inline-flex items-center gap-1">
                    {result.item.price.toLocaleString('ru-RU')}
                    <BearCoinIcon className="w-3 h-3" />
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setResult(null)}
              className="bb-tactile relative z-10 px-4 py-2 rounded-[3px] bg-white/[0.08] hover:bg-white/[0.15] border border-white/12 text-xs font-semibold text-white cursor-pointer"
            >
              Закрыть
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Inventory Selection */}
      <section className="bb-obsidian-4k rounded-[4px] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-white tracking-wide">Мои предметы</h2>
            <p className="text-xs text-slate-400">Выберите от 3 до 10 скинов для синтеза</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Поиск..."
                aria-label="Поиск скинов для контракта"
                className="h-9 pl-8 pr-3 rounded-[3px] bb-input text-xs"
              />
            </div>
            <select
              value={rarityFilter}
              onChange={(e) => setRarityFilter(e.target.value as RarityTier | 'all')}
              aria-label="Фильтр редкости"
              className="h-9 px-3 rounded-[3px] bb-input text-xs cursor-pointer"
            >
              <option value="all">Редкость</option>
              <option value="milspec">Армейское</option>
              <option value="restricted">Запрещённое</option>
              <option value="classified">Засекреченное</option>
              <option value="covert">Тайное</option>
              <option value="gold">Ножи и перчатки</option>
            </select>
          </div>
        </div>

        {!isAuthenticated ? (
          <div className="py-12 text-center space-y-3">
            <p className="text-xs text-slate-300">
              Войдите в аккаунт, чтобы увидеть свой инвентарь и создавать контракты обмена.
            </p>
            <button
              type="button"
              onClick={onRequireAuth}
              className="bb-btn-emerald bb-cta-shine bb-tactile px-5 py-2.5 rounded-[3px] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Войти в аккаунт
            </button>
          </div>
        ) : filteredInventory.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            Ничего не найдено. У вас нет предметов или попробуйте изменить фильтры.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5 max-h-[268px] overflow-y-auto pr-1 pt-0.5">
            {filteredInventory.map((item) => {
              const selected = selectedIds.includes(item.instanceId);
              const rarityColor = RARITY_META[item.rarity].color;
              return (
                <button
                  key={item.instanceId}
                  type="button"
                  onClick={() => toggleItem(item.instanceId)}
                  className={`group bb-tile-3d p-2.5 rounded-[3px] text-left cursor-pointer ${
                    selected
                      ? 'ring-1 ring-[#34d399] shadow-[0_0_20px_-4px_rgba(52,211,153,0.45)]'
                      : ''
                  }`}
                  style={{ borderBottom: `2.5px solid ${rarityColor}` }}
                >
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-30 group-hover:opacity-55 transition-opacity"
                    style={{
                      background: `radial-gradient(ellipse at 50% 100%, ${rarityColor}70 0%, transparent 72%)`,
                    }}
                  />
                  <div className="font-mono-num text-[10px] text-slate-200 font-bold mb-1 inline-flex items-center gap-1 relative z-10">
                    <span>{item.price.toLocaleString('ru-RU')}</span>
                    <BearCoinIcon className="w-2.5 h-2.5" />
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
        )}
      </section>

      {/* Bottom 10-slot Synthesis Forge Tray */}
      <section
        className={`bb-stage-4k bb-grid-mesh rounded-[4px] p-4 space-y-4 relative overflow-hidden transition-shadow duration-300 ${
          running ? 'ring-1 ring-[#34d399]/60 shadow-[0_0_38px_-10px_rgba(52,211,153,0.55)]' : ''
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 relative z-10">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <div className="font-mono-num text-sm font-bold text-white">
                {selectedItems.length} из 10 выбрано{' '}
                <span className="text-xs font-normal text-slate-400">(Мин. 3 предмета)</span>
              </div>
              {selectedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="bb-tactile inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-white/[0.06] hover:bg-red-500/20 text-[11px] text-slate-300 hover:text-red-200 border border-white/[0.08] cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Очистить</span>
                </button>
              )}
            </div>
            {totalValue > 0 && (
              <div className="text-xs text-slate-300 font-mono-num flex flex-wrap items-center gap-1.5">
                <span>Сумма: {totalValue.toLocaleString('ru-RU')}</span>
                <BearCoinIcon className="w-3 h-3" />
                <span aria-hidden="true">·</span>
                <span>
                  Возможный дроп:{' '}
                  <strong className="text-[#34d399]">
                    {minRange.toLocaleString('ru-RU')} – {maxRange.toLocaleString('ru-RU')}
                  </strong>
                </span>
                <BearCoinIcon className="w-3 h-3" />
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleRun}
            disabled={selectedItems.length < 3 || running}
            className="bb-btn-emerald bb-cta-shine bb-tactile px-6 py-2.5 rounded-[3px] disabled:opacity-45 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className={`w-4 h-4 ${running ? 'animate-spin' : ''}`} />
            <span>{running ? 'Создание...' : 'Создать контракт'}</span>
          </button>
        </div>

        {/* Synthesis Energy Conduit + Charge Meter */}
        <div className="relative z-10 space-y-1.5">
          {selectedItems.length >= 3 && (
            <div className="relative h-2 flex items-center overflow-hidden rounded-full bg-black/40 border border-white/[0.06]">
              <div
                aria-hidden="true"
                className="bb-conduit-flow w-full h-[2px]"
                style={{
                  backgroundImage: `repeating-linear-gradient(90deg, transparent 0px, transparent 10px, ${activeModeMeta.accent} 10px, #34d399 22px, transparent 22px, transparent 36px)`,
                }}
              />
            </div>
          )}
          <div className="h-1.5 rounded-full bg-[#13161c] border border-white/[0.06] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${chargePct}%`,
                background: `linear-gradient(90deg, ${activeModeMeta.accent}, #34d399)`,
                boxShadow: chargePct > 0 ? `0 0 12px ${activeModeMeta.accent}99` : 'none',
              }}
            />
          </div>
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-[3px] bg-red-500/15 border border-red-500/40 text-xs text-red-200 relative z-10">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-5 md:grid-cols-10 gap-2.5 relative z-10">
          {Array.from({ length: 10 }).map((_, idx) => {
            const item = selectedItems[idx];
            const rarityColor = item ? RARITY_META[item.rarity].color : undefined;
            return (
              <div
                key={idx}
                className="bb-slot-3d h-22 rounded-[3px] flex flex-col items-center justify-center p-1.5 relative overflow-hidden transition-all duration-200"
                style={
                  rarityColor
                    ? {
                        borderBottom: `2.5px solid ${rarityColor}`,
                        boxShadow: `inset 0 4px 20px rgba(0,0,0,0.7), 0 0 18px -8px ${rarityColor}88`,
                      }
                    : undefined
                }
              >
                <span className="pointer-events-none absolute top-1 left-1.5 font-mono-num text-[9px] text-white/25">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                {item ? (
                  <motion.div
                    key={item.instanceId}
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                    className="w-full h-full flex flex-col items-center justify-center relative z-10"
                  >
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-35"
                      style={{
                        background: `radial-gradient(ellipse at 50% 100%, ${rarityColor}77 0%, transparent 72%)`,
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => toggleItem(item.instanceId)}
                      aria-label={`Убрать ${item.skinName}`}
                      className="bb-tactile absolute top-0.5 right-0.5 p-0.5 rounded-[2px] text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer z-20"
                    >
                      <X className="w-3 h-3" />
                    </button>
                    <div className="w-full h-11 relative z-10">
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
                    <div className="font-mono-num text-[10px] text-[#34d399] font-bold relative z-10">
                      {item.price.toLocaleString('ru-RU')}
                    </div>
                  </motion.div>
                ) : (
                  <WeaponSilhouette className="w-16 h-8 opacity-65" />
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
