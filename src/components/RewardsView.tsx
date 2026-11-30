import { useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Crown,
  Gift,
  Share2,
  Shield,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import type { AchievementItem, LeaderboardEntry, UserProfile } from '../types';
import { calculateLevelInfo, LEVEL_TITLES } from '../lib/gameRules';
import { playCoinSound, playWinFanfare } from '../utils/sound';
import { BearCoinIcon } from './BrandAssets';

export type RewardsTabId =
  | 'daily'
  | 'quests'
  | 'levels'
  | 'achievements'
  | 'referrals'
  | 'leaderboard';

interface RewardsViewProps {
  user: UserProfile | null;
  leaderboard: LeaderboardEntry[];
  activeTab: RewardsTabId;
  onChangeTab: (tab: RewardsTabId) => void;
  onClaimDailyApi: () => Promise<{ reward: number; streak: number }>;
  onClaimQuestApi: (questId: string) => Promise<void>;
  onApplyReferralApi: (code: string) => Promise<number>;
  onHarvestChickensApi: () => Promise<void>;
  onShareAchievementApi: (achievementId: string) => Promise<number>;
  onRequireAuth: () => void;
}

export function RewardsView({
  user,
  leaderboard,
  activeTab,
  onChangeTab,
  onClaimDailyApi,
  onClaimQuestApi,
  onApplyReferralApi,
  onHarvestChickensApi,
  onShareAchievementApi,
  onRequireAuth,
}: RewardsViewProps) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [refInput, setRefInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [shareModalAch, setShareModalAch] = useState<AchievementItem | null>(null);

  const levelInfo = user ? calculateLevelInfo(user.xp) : calculateLevelInfo(0);

  const handleDaily = async () => {
    if (!user) return onRequireAuth();
    setErrorMsg(null);
    setFeedback(null);
    try {
      const res = await onClaimDailyApi();
      playCoinSound();
      setFeedback(`Ежедневный бонус получен! День ${res.streak}: +${res.reward} Bear Coins.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ошибка получения бонуса');
    }
  };

  const handleClaimQuest = async (questId: string) => {
    if (!user) return onRequireAuth();
    setErrorMsg(null);
    setFeedback(null);
    try {
      await onClaimQuestApi(questId);
      playWinFanfare(false);
      setFeedback('Награда за квест начислена!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ошибка получения награды');
    }
  };

  const handleApplyRef = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return onRequireAuth();
    setErrorMsg(null);
    setFeedback(null);
    try {
      const bonus = await onApplyReferralApi(refInput);
      playCoinSound();
      setFeedback(`Реферальный код активирован! Начислено +${bonus} Bear Coins и +2 курицы.`);
      setRefInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Не удалось применить код');
    }
  };

  const handleHarvest = async () => {
    if (!user) return onRequireAuth();
    setErrorMsg(null);
    setFeedback(null);
    try {
      await onHarvestChickensApi();
      playWinFanfare(true);
      setFeedback('Стая обменена! Новый скин добавлен в ваш инвентарь.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Недостаточно куриц для обмена');
    }
  };

  const handleSharePlatform = async (
    ach: AchievementItem,
    platform: 'telegram' | 'vk' | 'x' | 'copy'
  ) => {
    if (!user) return onRequireAuth();
    const shareText = `Я получил достижение «${ach.title}» в BrownBear CS2! Мой уровень: ${levelInfo.level}`;
    const url = window.location.origin;

    if (platform === 'telegram') {
      window.open(
        `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(shareText)}`,
        '_blank',
        'noopener'
      );
    } else if (platform === 'vk') {
      window.open(
        `https://vk.com/share.php?url=${encodeURIComponent(url)}&title=${encodeURIComponent(shareText)}`,
        '_blank',
        'noopener'
      );
    } else if (platform === 'x') {
      window.open(
        `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(url)}`,
        '_blank',
        'noopener'
      );
    } else {
      await navigator.clipboard?.writeText(`${shareText} · ${url}`).catch(() => {});
    }

    const bonus = await onShareAchievementApi(ach.id);
    setShareModalAch(null);
    if (bonus > 0) {
      playCoinSound();
      setFeedback(`Поздравляем! За публикацию достижения начислено +${bonus} Bear Coins.`);
    } else {
      setFeedback('Достижение успешно подготовлено для публикации!');
    }
  };

  return (
    <div className="p-4 md:p-6 pb-20 md:pb-8 max-w-[1080px] mx-auto space-y-5 relative z-10">
      <header>
        <h1 className="font-display text-[26px] font-bold tracking-wider text-white uppercase leading-none">
          БОНУСЫ, КВЕСТЫ И РЕЙТИНГ
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Ежедневные награды, прогрессия уровней, достижения, реферальная ферма и гонка лидеров
        </p>
      </header>

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap gap-1.5 bb-glass-panel rounded-[2px] p-1.5">
        {(
          [
            { id: 'daily', label: 'Ежедневный бонус', icon: Gift },
            { id: 'quests', label: 'Квесты', icon: Target },
            { id: 'levels', label: 'Уровни и привилегии', icon: Shield },
            { id: 'achievements', label: 'Достижения', icon: Award },
            { id: 'referrals', label: 'Реферальная ферма', icon: Users },
            { id: 'leaderboard', label: 'Гонка лидеров', icon: Crown },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setFeedback(null);
                setErrorMsg(null);
                onChangeTab(t.id);
              }}
              className={`px-3.5 py-2 rounded-[2px] text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                active ? 'bg-[#26935d] text-white' : 'text-slate-300 hover:bg-white/[0.05]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div className="p-3 rounded-[2px] bg-[#26935d]/20 border border-[#30b071]/50 text-xs text-[#6ee7b7]">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-[2px] bg-red-500/15 border border-red-500/40 text-xs text-red-200">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: Daily Bonus */}
      {activeTab === 'daily' && (
        <section className="bb-glass-panel rounded-[2px] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-white">7-дневная серия ежедневных бонусов</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Ваш множитель уровня:{' '}
                <strong className="text-[#f59e0b]">x{levelInfo.dailyMultiplier}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={handleDaily}
              className="bb-btn-emerald bb-cta-shine px-5 py-2.5 rounded-[2px] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Забрать ежедневный бонус
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => {
              const reward = Math.round((150 + day * 75) * levelInfo.dailyMultiplier);
              const claimed = (user?.dailyStreak ?? 0) >= day;
              return (
                <div
                  key={day}
                  className={`rounded-[2px] p-3 border text-center space-y-1.5 ${
                    claimed
                      ? 'bg-[#1a2621] border-[#30b071]/55'
                      : 'bg-[#191b20] border-white/[0.06]'
                  }`}
                >
                  <div className="text-[11px] text-slate-400">День {day}</div>
                  <div className="font-mono-num text-sm font-bold text-[#34a86e] inline-flex items-center justify-center gap-1">
                    <span>+{reward}</span>
                    <BearCoinIcon className="w-3 h-3" />
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {claimed ? 'Получено' : 'Доступно'}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 2: Quests */}
      {activeTab === 'quests' && (
        <section className="space-y-3">
          {(user?.quests ?? []).map((q) => {
            const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
            const ready = q.progress >= q.target && !q.claimed;
            return (
              <div
                key={q.id}
                className="bb-glass-panel rounded-[2px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white">{q.title}</h3>
                    <span className="font-mono-num text-xs text-slate-300">
                      {q.progress} / {q.target}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{q.description}</p>
                  <div className="h-2 rounded-[1px] bg-[#15171c] overflow-hidden">
                    <div
                      className="h-full bg-[#26935d] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right font-mono-num text-xs">
                    <div className="text-[#34a86e] font-bold inline-flex items-center gap-1">
                      <span>+{q.rewardCoins}</span>
                      <BearCoinIcon className="w-3 h-3" />
                    </div>
                    <div className="text-slate-400">+{q.rewardXp} XP</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleClaimQuest(q.id)}
                    disabled={!ready}
                    className={`px-4 py-2 rounded-[2px] text-xs font-bold cursor-pointer ${
                      q.claimed
                        ? 'bg-[#191b20] text-slate-500'
                        : ready
                        ? 'bb-btn-emerald text-white'
                        : 'bg-[#2c3038] text-slate-400 opacity-60'
                    }`}
                  >
                    {q.claimed ? 'Забрано' : ready ? 'Забрать' : 'В процессе'}
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* TAB 3: Levels & Privileges */}
      {activeTab === 'levels' && (
        <section className="space-y-4">
          <div className="bb-glass-panel rounded-[2px] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs text-slate-400">Ваш текущий ранг</div>
                <div className="font-display text-2xl font-bold text-white uppercase">
                  Уровень {levelInfo.level} · {levelInfo.title}
                </div>
              </div>
              <div className="font-mono-num text-xs text-slate-300">
                {levelInfo.xpIntoLevel} / {levelInfo.xpForNextLevel} XP до следующего уровня
              </div>
            </div>
            <div className="h-2.5 rounded-[1px] bg-[#15171c] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#26935d] to-[#38bdf8]"
                style={{ width: `${levelInfo.progressPct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {LEVEL_TITLES.map((tier) => {
              const unlocked = levelInfo.level >= tier.minLevel;
              return (
                <div
                  key={tier.title}
                  className={`rounded-[2px] p-4 border ${
                    unlocked
                      ? 'bg-[#1a2621]/90 border-[#30b071]/50'
                      : 'bb-glass-panel'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-sm text-white">{tier.title}</span>
                    <span className="font-mono-num text-xs text-slate-300">
                      От {tier.minLevel} ур. · {unlocked ? 'Активно' : 'Закрыто'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-300 font-mono-num">
                    <div>+{tier.luck}% шанс апгрейда</div>
                    <div>x{tier.dailyMult} дневной бонус</div>
                    <div>{tier.cashback}% кэшбэк апгрейда</div>
                    <div>-{tier.duelDiscount}% вход в дуэли</div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 4: Achievements */}
      {activeTab === 'achievements' && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(user?.achievements ?? []).map((ach) => (
            <div
              key={ach.id}
              className={`rounded-[2px] p-4 border flex flex-col justify-between gap-3 ${
                ach.unlocked
                  ? 'bg-[#1a2621]/85 border-[#30b071]/50'
                  : 'bb-glass-panel'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4" style={{ color: ach.badgeColor }} />
                    <h3 className="text-sm font-bold text-white">{ach.title}</h3>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">{ach.description}</p>
                </div>
                <span className="font-mono-num text-xs text-[#f59e0b] whitespace-nowrap">
                  +{ach.rewardXp} XP
                </span>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                <span className="font-mono-num text-xs text-slate-300">
                  Прогресс: {ach.progress} / {ach.target}
                </span>
                {ach.unlocked ? (
                  <button
                    type="button"
                    onClick={() => setShareModalAch(ach)}
                    className="bb-btn-emerald px-3 py-1.5 rounded-[2px] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>{ach.shared ? 'Поделиться снова' : 'Поделиться (+100)'}</span>
                  </button>
                ) : (
                  <span className="text-xs text-slate-500">Заблокировано</span>
                )}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* TAB 5: Referral Farm */}
      {activeTab === 'referrals' && (
        <section className="bb-glass-panel rounded-[2px] p-5 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/[0.06] pb-4">
            <div>
              <h2 className="font-display text-xl font-bold text-white uppercase">
                Реферальная ферма BrownBear
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                Приглашайте друзей по коду, выращивайте куриц и обменивайте каждые 3 курицы на
                случайный скин CS2.
              </p>
            </div>
            <div className="flex items-center gap-2 bg-[#191b20] border border-white/10 rounded-[2px] px-3 py-2">
              <span className="font-mono-num text-sm font-bold text-[#f59e0b]">
                {user?.referral.code ?? 'BRO-DEMO'}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(user?.referral.code ?? 'BRO-DEMO').catch(() => {});
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                aria-label="Скопировать реферальный код"
                className="p-1.5 rounded-[2px] bg-[#2c3038] hover:bg-[#383d47] text-white cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-[#34a86e]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-[2px] bg-[#191b20] border border-white/[0.06] p-4">
              <div className="text-xs text-slate-400">Куриц на ферме</div>
              <div className="font-mono-num text-2xl font-bold text-[#f59e0b] mt-1">
                {user?.referral.chickens ?? 0}
              </div>
            </div>
            <div className="rounded-[2px] bg-[#191b20] border border-white/[0.06] p-4">
              <div className="text-xs text-slate-400">Приглашено друзей</div>
              <div className="font-mono-num text-2xl font-bold text-white mt-1">
                {user?.referral.invitedCount ?? 0}
              </div>
            </div>
            <div className="rounded-[2px] bg-[#191b20] border border-white/[0.06] p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-400">Обмен стаи</div>
                <div className="text-xs text-slate-300 mt-1">3 курицы → 1 скин</div>
              </div>
              <button
                type="button"
                onClick={handleHarvest}
                className="bb-btn-emerald px-3.5 py-2 rounded-[2px] text-white text-xs font-bold cursor-pointer"
              >
                Обменять
              </button>
            </div>
          </div>

          <form onSubmit={handleApplyRef} className="flex flex-wrap items-center gap-2 pt-2">
            <input
              type="text"
              value={refInput}
              onChange={(e) => setRefInput(e.target.value)}
              placeholder="Введите чужой реферальный код (например BRO-77777)"
              aria-label="Ввести реферальный код"
              className="flex-1 min-w-[220px] px-3 py-2.5 rounded-[2px] bb-input text-xs"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-[2px] bg-[#2c3038] hover:bg-[#26935d] text-white text-xs font-bold cursor-pointer transition-colors"
            >
              Активировать (+250 Bear Coins)
            </button>
          </form>
        </section>
      )}

      {/* TAB 6: Leaderboard */}
      {activeTab === 'leaderboard' && (
        <section className="bb-glass-panel rounded-[2px] overflow-hidden">
          <div className="p-4 border-b border-white/[0.06] flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#f59e0b]" />
              <span>Гонка лидеров сезона</span>
            </h2>
            <span className="text-xs text-slate-400 inline-flex items-center gap-1">
              <span>Призовой фонд: 57 500</span>
              <BearCoinIcon className="w-3 h-3" />
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#191b20] text-slate-400 border-b border-white/[0.06]">
                <tr>
                  <th className="py-3 px-4">#</th>
                  <th className="py-3 px-4">Игрок</th>
                  <th className="py-3 px-4 text-right">Уровень</th>
                  <th className="py-3 px-4 text-right">Кейсов</th>
                  <th className="py-3 px-4">Лучший дроп</th>
                  <th className="py-3 px-4 text-right">Оборот</th>
                  <th className="py-3 px-4 text-right">Приз</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {leaderboard.map((row) => (
                  <tr key={row.userId} className="hover:bg-white/[0.03]">
                    <td className="py-3 px-4 font-mono-num font-bold text-white">{row.rank}</td>
                    <td className="py-3 px-4 font-semibold text-white">{row.name}</td>
                    <td className="py-3 px-4 text-right font-mono-num text-slate-300">{row.level}</td>
                    <td className="py-3 px-4 text-right font-mono-num text-slate-300">
                      {row.casesOpened}
                    </td>
                    <td className="py-3 px-4 text-slate-300 truncate max-w-[180px]">
                      {row.bestDropName}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-white">
                      {row.totalVolume.toLocaleString('ru-RU')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-bold text-[#34a86e]">
                      {row.prizeCoins.toLocaleString('ru-RU')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Social Share Modal */}
      {shareModalAch && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-[4px] bg-[#1e2128] border border-white/15 p-5 space-y-4">
            <h3 className="text-base font-bold text-white">Поделиться достижением</h3>
            <div className="p-3.5 rounded-[2px] bg-[#17191e] border border-white/10">
              <div className="text-sm font-bold text-white">{shareModalAch.title}</div>
              <div className="text-xs text-slate-400 mt-1">{shareModalAch.description}</div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSharePlatform(shareModalAch, 'telegram')}
                className="py-2.5 rounded-[2px] bg-[#0088cc] text-white text-xs font-bold cursor-pointer"
              >
                Telegram
              </button>
              <button
                type="button"
                onClick={() => handleSharePlatform(shareModalAch, 'vk')}
                className="py-2.5 rounded-[2px] bg-[#0077ff] text-white text-xs font-bold cursor-pointer"
              >
                ВКонтакте
              </button>
              <button
                type="button"
                onClick={() => handleSharePlatform(shareModalAch, 'x')}
                className="py-2.5 rounded-[2px] bg-[#111827] border border-white/15 text-white text-xs font-bold cursor-pointer"
              >
                X / Twitter
              </button>
              <button
                type="button"
                onClick={() => handleSharePlatform(shareModalAch, 'copy')}
                className="bb-btn-emerald py-2.5 rounded-[2px] text-white text-xs font-bold cursor-pointer"
              >
                Копировать текст
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShareModalAch(null)}
              className="w-full py-2 rounded-[2px] bg-[#2c3038] text-xs text-slate-300 cursor-pointer"
            >
              Отмена
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
