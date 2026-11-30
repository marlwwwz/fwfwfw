import { useEffect, useRef, useState } from 'react';
import { Crown, Plus, Swords, Users } from 'lucide-react';
import type { CaseDefinition, DuelRoom, UserProfile } from '../types';
import { RARITY_META } from '../lib/gameRules';
import { WeaponArtwork } from './WeaponArtwork';
import { useSoundEffects } from '../hooks/useSoundEffects';
import { BearCoinIcon } from './BrandAssets';

interface DuelsViewProps {
  user: UserProfile | null;
  cases: CaseDefinition[];
  duels: DuelRoom[];
  onCreateDuelApi: (caseIds: string[], mode: '1v1' | '2v2') => Promise<DuelRoom>;
  onJoinDuelApi: (duelId: string) => Promise<DuelRoom>;
  onStartBotDuelApi: (duelId: string) => Promise<DuelRoom>;
  onRequireAuth: () => void;
}

export function DuelsView({
  user,
  cases,
  duels,
  onCreateDuelApi,
  onJoinDuelApi,
  onStartBotDuelApi,
  onRequireAuth,
}: DuelsViewProps) {
  const { triggerSound } = useSoundEffects();
  const [selectedCaseIds, setSelectedCaseIds] = useState<string[]>([
    cases[0]?.id ?? 'dead_hand_repack',
  ]);
  const [mode, setMode] = useState<'1v1' | '2v2'>('1v1');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const seenFinishedDuelsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (seenFinishedDuelsRef.current === null) {
      seenFinishedDuelsRef.current = new Set(
        duels.filter((d) => d.status === 'finished').map((d) => d.id)
      );
      return;
    }
    for (const room of duels) {
      if (room.status === 'finished' && !seenFinishedDuelsRef.current.has(room.id)) {
        seenFinishedDuelsRef.current.add(room.id);
        if (user && room.winnerId === user.id) {
          triggerSound('duel_win');
        }
      }
    }
  }, [duels, user, triggerSound]);

  const selectedCost = selectedCaseIds.reduce((sum, id) => {
    const c = cases.find((x) => x.id === id);
    return sum + (c ? c.price : 0);
  }, 0);

  const addCaseToDuel = (id: string) => {
    if (selectedCaseIds.length >= 5) return;
    setSelectedCaseIds((prev) => [...prev, id]);
  };

  const removeCaseAt = (idx: number) => {
    if (selectedCaseIds.length <= 1) return;
    setSelectedCaseIds((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCreate = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      await onCreateDuelApi(selectedCaseIds, mode);
      setShowCreate(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ошибка создания дуэли');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (duelId: string) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      await onJoinDuelApi(duelId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ошибка входа в дуэль');
    } finally {
      setBusy(false);
    }
  };

  const handleStartWithOpponent = async (duelId: string) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      await onStartBotDuelApi(duelId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ошибка запуска дуэли');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-4 md:p-6 pb-20 md:pb-8 max-w-[1080px] mx-auto space-y-5 relative z-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] font-bold tracking-wider text-white uppercase leading-none">
            PVP-ДУЭЛИ НА КЕЙСАХ
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Синхронизированные сражения через WebSocket · Победитель забирает весь банк скинов
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="bb-btn-emerald bb-cta-shine px-4 py-2.5 rounded-[2px] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{showCreate ? 'Скрыть конструктор' : 'Создать дуэль'}</span>
        </button>
      </header>

      {errorMsg && (
        <div className="p-3 rounded-[2px] bg-red-500/15 border border-red-500/40 text-xs text-red-200">
          {errorMsg}
        </div>
      )}

      {showCreate && (
        <section className="bb-glass-panel rounded-[2px] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-300">Формат:</span>
              {(['1v1', '2v2'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`px-3 py-1.5 rounded-[2px] text-xs font-bold cursor-pointer ${
                    mode === m ? 'bg-[#26935d] text-white' : 'bg-[#191b20] text-slate-400'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <div className="font-mono-num text-sm font-bold text-white flex items-center gap-1.5">
              <span>Вход:</span>
              <span className="text-[#34a86e]">{selectedCost.toLocaleString('ru-RU')}</span>
              <BearCoinIcon className="w-3.5 h-3.5" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs text-slate-400">
              Выбранные раунды ({selectedCaseIds.length}/5) — нажмите, чтобы убрать:
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedCaseIds.map((id, idx) => {
                const c = cases.find((x) => x.id === id);
                if (!c) return null;
                return (
                  <button
                    key={`${id}_${idx}`}
                    type="button"
                    onClick={() => removeCaseAt(idx)}
                    className="px-3 py-1.5 rounded-[2px] bg-[#2c3038] border border-[#30b071]/60 text-xs text-white cursor-pointer"
                  >
                    #{idx + 1} {c.name} ({c.price})
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs text-slate-400">Добавить кейс в дуэль:</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {cases.slice(0, 8).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => addCaseToDuel(c.id)}
                  className="bb-skin-tile p-2.5 rounded-[2px] text-left cursor-pointer"
                >
                  <div className="text-xs font-semibold text-white truncate">{c.name}</div>
                  <div className="font-mono-num text-[11px] text-[#34a86e] inline-flex items-center gap-1 mt-0.5">
                    <span>+ {c.price.toLocaleString('ru-RU')}</span>
                    <BearCoinIcon className="w-2.5 h-2.5" />
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleCreate}
              disabled={busy}
              className="bb-btn-emerald px-5 py-2.5 rounded-[2px] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              {busy ? 'Создаём...' : `Создать комнату · ${selectedCost.toLocaleString('ru-RU')}`}
            </button>
          </div>
        </section>
      )}

      {/* Duels List */}
      <div className="space-y-3">
        {duels.length === 0 ? (
          <div className="bb-glass-panel rounded-[2px] p-10 text-center text-sm text-slate-400">
            Активных дуэлей пока нет. Создайте первую комнату!
          </div>
        ) : (
          duels.map((room) => {
            const maxPlayers = room.mode === '2v2' ? 4 : 2;
            const isParticipant = user ? room.participants.some((p) => p.id === user.id) : false;

            return (
              <article
                key={room.id}
                className="bb-glass-panel rounded-[2px] p-4 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-[2px] bg-[#191b20] border border-white/10 flex items-center justify-center text-[#f59e0b]">
                      <Swords className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 text-sm font-bold text-white">
                        <span>Дуэль {room.mode}</span>
                        <span className="text-xs font-normal text-slate-400">
                          · {room.caseIds.length} раунд(ов)
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-2">
                        <Users className="w-3.5 h-3.5" />
                        <span>
                          Игроки: {room.participants.length} / {maxPlayers}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Статус:{' '}
                          {room.status === 'waiting'
                            ? 'Ожидание соперника'
                            : room.status === 'active'
                            ? `Раунд ${room.currentRound}/${room.caseIds.length}`
                            : 'Завершена'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="text-right mr-2">
                      <div className="text-[11px] text-slate-400">Ставка</div>
                      <div className="font-mono-num text-sm font-bold text-[#34a86e] inline-flex items-center gap-1">
                        <span>{room.totalCost.toLocaleString('ru-RU')}</span>
                        <BearCoinIcon className="w-3.5 h-3.5" />
                      </div>
                    </div>

                    {room.status === 'waiting' && !isParticipant && (
                      <button
                        type="button"
                        onClick={() => handleJoin(room.id)}
                        disabled={busy}
                        className="bb-btn-emerald px-4 py-2 rounded-[2px] text-white text-xs font-bold cursor-pointer"
                      >
                        Вступить
                      </button>
                    )}

                    {room.status === 'waiting' && isParticipant && (
                      <button
                        type="button"
                        onClick={() => handleStartWithOpponent(room.id)}
                        disabled={busy}
                        className="px-4 py-2 rounded-[2px] bg-[#f59e0b] hover:bg-[#d97706] text-slate-950 text-xs font-bold cursor-pointer"
                      >
                        Быстрый старт (PvP)
                      </button>
                    )}
                  </div>
                </div>

                {/* Participants & Pulled Skins */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {room.participants.map((p) => {
                    const isWinner = room.status === 'finished' && room.winnerId === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`rounded-[2px] p-3 border ${
                          isWinner
                            ? 'bg-[#1a2621] border-[#30b071]/60'
                            : 'bg-[#191b20] border-white/[0.06]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <img
                              src={p.avatar}
                              alt={p.name}
                              referrerPolicy="no-referrer"
                              className="w-7 h-7 rounded-[2px] object-cover"
                            />
                            <div>
                              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                                <span>{p.name}</span>
                                {isWinner && <Crown className="w-3.5 h-3.5 text-[#f59e0b]" />}
                              </div>
                              <div className="text-[10px] text-slate-400">Уровень {p.level}</div>
                            </div>
                          </div>
                          <div className="font-mono-num text-sm font-bold text-[#34a86e] inline-flex items-center gap-1">
                            <span>{p.totalValue.toLocaleString('ru-RU')}</span>
                            <BearCoinIcon className="w-3.5 h-3.5" />
                          </div>
                        </div>

                        {p.pulledItems.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {p.pulledItems.map((item) => (
                              <div
                                key={item.instanceId}
                                className="flex items-center gap-1.5 px-2 py-1 rounded-[2px] bg-[#242830] border border-white/10 text-[10px]"
                                style={{ borderBottom: `2px solid ${RARITY_META[item.rarity].color}` }}
                              >
                                <div className="w-6 h-5">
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
                                <span className="text-slate-200 truncate max-w-[90px]">
                                  {item.skinName}
                                </span>
                                <span className="font-mono-num text-[#34a86e]">
                                  {item.price.toLocaleString('ru-RU')}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
