import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import type {
  AppView,
  CaseDefinition,
  ChatMessage,
  DuelRoom,
  InventoryItem,
  LeaderboardEntry,
  LiveDropEvent,
  SiteStats,
  SkinDefinition,
  UserProfile,
  UserSettings,
} from './types';
import { calculateLevelInfo } from './lib/gameRules';
import { buildAppPath, parseAppRoute, type ProfileTab } from './lib/routes';
import { LeftSidebar } from './components/LeftSidebar';
import { RightFeedSidebar } from './components/RightFeedSidebar';
import { HomeHub } from './components/HomeHub';
import { CasesView } from './components/CasesView';
import { UpgraderView } from './components/UpgraderView';
import { ContractsView } from './components/ContractsView';
import { ProfileView } from './components/ProfileView';
import { PaymentModal } from './components/PaymentModal';
import { AuthModal } from './components/AuthModal';
import { QuickSettingsModal } from './components/QuickSettingsModal';

import { ConfettiCelebration, type ConfettiBurst } from './components/ConfettiCelebration';
import { SoundEffectsProvider } from './hooks/useSoundEffects';
import { setSoundEnabled, setSoundVolume } from './utils/sound';
import { BearCoinIcon, BrownBearLogo, WarehouseBackdrop } from './components/BrandAssets';
import { AnimatedBalance } from './components/AnimatedBalance';

const AUTH_TOKEN_STORAGE_KEY = 'bb_auth_token';
const USER_SNAPSHOT_STORAGE_KEY = 'bb_user_snapshot';

export default function App() {
  const initialRoute = parseAppRoute(
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [activeView, setActiveView] = useState<AppView>(initialRoute.view);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(initialRoute.selectedCaseId);
  const [profileTab, setProfileTab] = useState<ProfileTab>(initialRoute.profileTab);

  const navigateTo = useCallback(
    (
      view: AppView,
      opts?: { caseId?: string | null; profileTab?: ProfileTab; replace?: boolean }
    ) => {
      const nextCaseId =
        view === 'cases'
          ? opts && 'caseId' in opts
            ? (opts.caseId ?? null)
            : null
          : null;
      const nextProfileTab: ProfileTab =
        view === 'profile' ? opts?.profileTab ?? 'inventory' : 'inventory';

      setActiveView(view);
      setSelectedCaseId(nextCaseId);
      if (view === 'profile') {
        setProfileTab(nextProfileTab);
      }

      if (typeof window !== 'undefined') {
        const nextPath = buildAppPath({
          view,
          selectedCaseId: nextCaseId,
          profileTab: nextProfileTab,
        });
        if (window.location.pathname !== nextPath) {
          if (opts?.replace) {
            window.history.replaceState({}, '', nextPath);
          } else {
            window.history.pushState({}, '', nextPath);
          }
        }
      }
    },
    []
  );

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseAppRoute(window.location.pathname);
      setActiveView(parsed.view);
      setSelectedCaseId(parsed.selectedCaseId);
      setProfileTab(parsed.profileTab);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [skins, setSkins] = useState<SkinDefinition[]>([]);
  const [cases, setCases] = useState<CaseDefinition[]>([]);
  const [liveDrops, setLiveDrops] = useState<LiveDropEvent[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [duels, setDuels] = useState<DuelRoom[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [siteStats, setSiteStats] = useState<SiteStats>({
    registeredUsers: 18420,
    casesOpened: 142815,
    matchesPlayed: 19430,
    recolored: 8412,
    upgradesDone: 63940,
    playersOnline: 1,
  });

  const [loading, setLoading] = useState(true);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [quickSettingsOpen, setQuickSettingsOpen] = useState(false);
  const [celebrationBurst, setCelebrationBurst] = useState<ConfettiBurst | null>(null);
  const [testAccountToast, setTestAccountToast] = useState(false);

  const triggerCelebration = useCallback((accentColor: string, epic = false) => {
    setCelebrationBurst({
      id: Date.now() + Math.floor(Math.random() * 1000),
      accentColor,
      intensity: epic ? 'epic' : 'standard',
    });
  }, []);

  const wsRef = useRef<WebSocket | null>(null);
  const tokenRef = useRef<string | null>(null);
  tokenRef.current = token;
  const pendingWsTestLoginRef = useRef<
    Map<string, (res: { token: string; user: UserProfile }) => void>
  >(new Map());

  const apiFetch = useCallback(
    async <T,>(url: string, options: RequestInit = {}, overrideToken?: string): Promise<T> => {
      const authToken = overrideToken ?? tokenRef.current;
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(options.headers as Record<string, string> | undefined),
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
        const savedSnapshot = window.localStorage.getItem(USER_SNAPSHOT_STORAGE_KEY);
        if (savedSnapshot) {
          if (savedSnapshot.length <= 6500) {
            headers['X-BB-Snapshot'] = savedSnapshot;
          } else {
            window.localStorage.removeItem(USER_SNAPSHOT_STORAGE_KEY);
          }
        }
      }
      const resp = await fetch(url, {
        credentials: 'same-origin',
        ...options,
        headers,
      });
      const nextSnapshot = resp.headers.get('x-bb-snapshot');
      if (nextSnapshot) {
        window.localStorage.setItem(USER_SNAPSHOT_STORAGE_KEY, nextSnapshot);
      }
      const rawText = await resp.text();
      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json') && rawText.trimStart().startsWith('<')) {
        throw new Error(`Сервер API недоступен или вернул HTML вместо JSON (HTTP ${resp.status})`);
      }
      let json: (T & { error?: string }) | null = null;
      try {
        json = JSON.parse(rawText) as T & { error?: string };
      } catch {
        throw new Error(`Некорректный ответ сервера (HTTP ${resp.status})`);
      }
      if (!resp.ok) {
        throw new Error(json?.error || `Ошибка запроса к серверу (${resp.status})`);
      }
      return json;
    },
    []
  );

  // Initial bootstrap: restore stored session or Steam OpenID ticket (NO automatic demo login)
  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const params = new URLSearchParams(window.location.search);
        const ticket = params.get('steam_ticket');
        const steamError = params.get('steam_error');
        if (steamError) {
          window.history.replaceState({}, '', window.location.pathname);
        }

        let activeToken: string | null = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
        if (ticket) {
          window.history.replaceState({}, '', window.location.pathname);
          try {
            const exchanged = await apiFetch<{ token: string; user: UserProfile }>(
              '/api/auth/exchange-ticket',
              { method: 'POST', body: JSON.stringify({ ticket }) }
            );
            activeToken = exchanged.token;
            window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, exchanged.token);
            if (!cancelled) {
              setToken(exchanged.token);
              setUser(exchanged.user);
            }
          } catch (ticketErr) {
            console.warn('Steam ticket exchange failed:', ticketErr);
          }
        }

        const boot = await apiFetch<{
          user: UserProfile | null;
          skins: SkinDefinition[];
          cases: CaseDefinition[];
          liveDrops: LiveDropEvent[];
          chatMessages: ChatMessage[];
          duels: DuelRoom[];
          leaderboard: LeaderboardEntry[];
          siteStats: SiteStats;
        }>('/api/bootstrap', {}, activeToken ?? undefined);

        if (cancelled) return;
        if (boot.user && activeToken) {
          setToken(activeToken);
          setUser(boot.user);
          setSoundEnabled(boot.user.settings.soundEnabled ?? true);
          setSoundVolume(boot.user.settings.soundVolume);
        } else {
          window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
          setToken(null);
          setUser(null);
        }
        setSkins(boot.skins);
        setCases(boot.cases);
        setLiveDrops(boot.liveDrops);
        setChatMessages(boot.chatMessages);
        setDuels(boot.duels);
        setLeaderboard(boot.leaderboard);
        setSiteStats(boot.siteStats);
      } catch (err) {
        console.error('Bootstrap error:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, [apiFetch]);

  // Real-time WebSocket connection with automatic fallback to HTTP polling on serverless hosts (Netlify)
  useEffect(() => {
    let closedByEffect = false;
    let reconnectTimer = 0;
    let pollTimer = 0;
    let consecutiveFailures = 0;

    function startLivePolling() {
      if (closedByEffect || pollTimer) return;
      pollTimer = window.setInterval(() => {
        if (closedByEffect) return;
        void apiFetch<{
          liveDrops: LiveDropEvent[];
          chatMessages: ChatMessage[];
          duels: DuelRoom[];
          leaderboard: LeaderboardEntry[];
          siteStats: SiteStats;
        }>('/api/live')
          .then((live) => {
            if (closedByEffect) return;
            setLiveDrops(live.liveDrops);
            setChatMessages(live.chatMessages);
            setDuels(live.duels);
            setLeaderboard(live.leaderboard);
            setSiteStats(live.siteStats);
          })
          .catch(() => {});
      }, 10000);
    }

    function connectWs() {
      if (closedByEffect) return;
      let opened = false;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        opened = true;
        consecutiveFailures = 0;
        if (tokenRef.current) {
          ws.send(JSON.stringify({ type: 'auth', token: tokenRef.current }));
        }
      };

      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(String(event.data)) as { type: string; payload: unknown };
          if (parsed.type === 'drop:new') {
            const drop = parsed.payload as LiveDropEvent;
            setLiveDrops((prev) => {
              if (prev.some((d) => d.id === drop.id)) return prev;
              return [drop, ...prev].slice(0, 30);
            });
          } else if (parsed.type === 'chat:message') {
            const msg = parsed.payload as ChatMessage;
            setChatMessages((prev) => {
              if (prev.some((m) => m.id === msg.id)) return prev;
              return [...prev, msg].slice(-60);
            });
          } else if (parsed.type === 'duel:update') {
            const room = parsed.payload as DuelRoom;
            setDuels((prev) => {
              const exists = prev.some((d) => d.id === room.id);
              const next = exists
                ? prev.map((d) => (d.id === room.id ? room : d))
                : [room, ...prev];
              return next.slice(0, 20);
            });
            if (room.status === 'finished' && tokenRef.current) {
              void apiFetch<{ user: UserProfile | null; leaderboard: LeaderboardEntry[] }>(
                '/api/bootstrap'
              )
                .then((b) => {
                  if (b.user) setUser(b.user);
                  setLeaderboard(b.leaderboard);
                })
                .catch(() => {});
            }
          } else if (parsed.type === 'stats:update') {
            setSiteStats(parsed.payload as SiteStats);
          } else if (parsed.type === 'auth:test-login:result') {
            const payload = parsed.payload as {
              requestId?: string;
              token: string;
              user: UserProfile;
            };
            if (payload.requestId) {
              const resolver = pendingWsTestLoginRef.current.get(payload.requestId);
              if (resolver) {
                pendingWsTestLoginRef.current.delete(payload.requestId);
                resolver({ token: payload.token, user: payload.user });
              }
            }
          }
        } catch {
          // Ignore invalid WS messages
        }
      };

      ws.onclose = () => {
        if (closedByEffect) return;
        if (!opened) {
          consecutiveFailures += 1;
        }
        if (consecutiveFailures >= 2) {
          wsRef.current = null;
          startLivePolling();
          return;
        }
        reconnectTimer = window.setTimeout(connectWs, 2500);
      };
    }

    connectWs();
    return () => {
      closedByEffect = true;
      window.clearTimeout(reconnectTimer);
      window.clearInterval(pollTimer);
      wsRef.current?.close();
    };
  }, [apiFetch]);

  // Re-authenticate WS when token changes
  useEffect(() => {
    if (token && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'auth', token }));
    }
  }, [token]);

  const applyAuthSession = useCallback((res: { token: string; user: UserProfile }) => {
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, res.token);
    setToken(res.token);
    setUser(res.user);
    setSoundEnabled(res.user.settings.soundEnabled ?? true);
    setSoundVolume(res.user.settings.soundVolume);
  }, []);

  const testLoginInFlightRef = useRef(false);
  const testToastTimerRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      window.clearTimeout(testToastTimerRef.current);
    };
  }, []);

  // Hidden developer/QA trigger: 10 clicks on the right-panel notifications bell signs into sandbox test account
  const handleTestLogin = useCallback(async () => {
    if (testLoginInFlightRef.current) return;
    testLoginInFlightRef.current = true;

    const tryWsTestLogin = (): Promise<{ token: string; user: UserProfile } | null> => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        return Promise.resolve(null);
      }
      const requestId = `tl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      return new Promise((resolve) => {
        const timeout = window.setTimeout(() => {
          pendingWsTestLoginRef.current.delete(requestId);
          resolve(null);
        }, 4000);
        pendingWsTestLoginRef.current.set(requestId, (session) => {
          window.clearTimeout(timeout);
          resolve(session);
        });
        try {
          ws.send(JSON.stringify({ type: 'auth:test-login', requestId }));
        } catch {
          window.clearTimeout(timeout);
          pendingWsTestLoginRef.current.delete(requestId);
          resolve(null);
        }
      });
    };

    try {
      let res: { token: string; user: UserProfile } | null = null;
      try {
        res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/test-login', {
          method: 'POST',
        });
      } catch (firstErr) {
        const wsSession = await tryWsTestLogin();
        if (wsSession) {
          res = wsSession;
        } else {
          await new Promise((r) => window.setTimeout(r, 900));
          try {
            res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/test-login', {
              method: 'POST',
            });
          } catch {
            throw firstErr;
          }
        }
      }
      applyAuthSession(res);
      setAuthOpen(false);
      setTestAccountToast(true);
      window.clearTimeout(testToastTimerRef.current);
      testToastTimerRef.current = window.setTimeout(() => setTestAccountToast(false), 3200);
    } catch (err) {
      console.error('Test login trigger failed:', err);
    } finally {
      testLoginInFlightRef.current = false;
    }
  }, [apiFetch, applyAuthSession]);

  const handleLogout = async () => {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(USER_SNAPSHOT_STORAGE_KEY);
    if (token) {
      await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    }
    setToken(null);
    setUser(null);
  };

  const handleDeposit = async (params: {
    amount: number;
    methodId: string;
    methodLabel: string;
    methodBonusPct: number;
    currency: string;
    promoCode: string;
  }) => {
    const res = await apiFetch<{ user: UserProfile }>('/api/payments/deposit', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    setUser(res.user);
  };

  const handleOpenCases = async (caseId: string, count: number): Promise<InventoryItem[]> => {
    if (!user) {
      setAuthOpen(true);
      return [];
    }
    const res = await apiFetch<{
      user: UserProfile;
      wonItems: InventoryItem[];
      leaderboard: LeaderboardEntry[];
    }>('/api/cases/open', {
      method: 'POST',
      body: JSON.stringify({ caseId, count }),
    });
    setUser(res.user);
    setLeaderboard(res.leaderboard);
    return res.wonItems;
  };

  const handleSellItems = async (instanceIds: string[]) => {
    const res = await apiFetch<{ user: UserProfile }>('/api/inventory/sell', {
      method: 'POST',
      body: JSON.stringify({ instanceIds }),
    });
    setUser(res.user);
  };

  const handleSpinUpgrade = async (params: {
    sourceInstanceId: string | null;
    balanceStake: number;
    targetSkinId?: string;
    mode?: 'classic' | 'mystic';
  }) => {
    if (!user) {
      setAuthOpen(true);
      throw new Error('Требуется авторизация');
    }
    const res = await apiFetch<{
      user: UserProfile;
      mode?: 'classic' | 'mystic';
      chancePct: number;
      won: boolean;
      winningSectorEndDeg: number;
      landedDeg: number;
      wonItem: InventoryItem | null;
      leaderboard: LeaderboardEntry[];
    }>('/api/upgrader/spin', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    setUser(res.user);
    setLeaderboard(res.leaderboard);
    return res;
  };

  const handleExecuteContract = async (
    instanceIds: string[],
    mode: 'normal' | 'native' | 'covert'
  ) => {
    const res = await apiFetch<{
      user: UserProfile;
      resultItem: InventoryItem;
      totalInput: number;
    }>('/api/contracts/execute', {
      method: 'POST',
      body: JSON.stringify({ instanceIds, mode }),
    });
    setUser(res.user);
    return { resultItem: res.resultItem, totalInput: res.totalInput };
  };

  const handleClaimDaily = async () => {
    const res = await apiFetch<{ user: UserProfile; reward: number; streak: number }>(
      '/api/rewards/daily',
      { method: 'POST' }
    );
    setUser(res.user);
    return { reward: res.reward, streak: res.streak };
  };

  const handleClaimQuest = async (questId: string) => {
    const res = await apiFetch<{ user: UserProfile }>('/api/rewards/quest-claim', {
      method: 'POST',
      body: JSON.stringify({ questId }),
    });
    setUser(res.user);
  };

  const handleClaimMonthly = async () => {
    const res = await apiFetch<{ user: UserProfile }>('/api/rewards/monthly-claim', {
      method: 'POST',
    });
    setUser(res.user);
  };

  const handleApplyReferral = async (code: string) => {
    const res = await apiFetch<{ user: UserProfile; bonusCoins: number }>('/api/referrals/apply', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
    setUser(res.user);
    return res.bonusCoins;
  };

  const handleHarvestChickens = async () => {
    const res = await apiFetch<{ user: UserProfile }>('/api/referrals/harvest', {
      method: 'POST',
    });
    setUser(res.user);
  };

  const handleShareAchievement = async (achievementId: string) => {
    const res = await apiFetch<{ user: UserProfile; bonusCoins: number }>(
      '/api/achievements/share',
      {
        method: 'POST',
        body: JSON.stringify({ achievementId }),
      }
    );
    setUser(res.user);
    return res.bonusCoins;
  };

  const handleCreateDuel = async (caseIds: string[], mode: '1v1' | '2v2') => {
    const res = await apiFetch<{ user: UserProfile; room: DuelRoom }>('/api/duels/create', {
      method: 'POST',
      body: JSON.stringify({ caseIds, mode }),
    });
    setUser(res.user);
    setDuels((prev) => [res.room, ...prev.filter((d) => d.id !== res.room.id)].slice(0, 20));
    return res.room;
  };

  const handleJoinDuel = async (duelId: string) => {
    const res = await apiFetch<{ user: UserProfile; room: DuelRoom }>('/api/duels/join', {
      method: 'POST',
      body: JSON.stringify({ duelId }),
    });
    setUser(res.user);
    setDuels((prev) =>
      prev.some((d) => d.id === res.room.id)
        ? prev.map((d) => (d.id === res.room.id ? res.room : d))
        : [res.room, ...prev]
    );
    return res.room;
  };

  const handleStartBotDuel = async (duelId: string) => {
    const res = await apiFetch<{ user?: UserProfile; room: DuelRoom }>('/api/duels/start-bot', {
      method: 'POST',
      body: JSON.stringify({ duelId }),
    });
    if (res.user) setUser(res.user);
    setDuels((prev) =>
      prev.some((d) => d.id === res.room.id)
        ? prev.map((d) => (d.id === res.room.id ? res.room : d))
        : [res.room, ...prev]
    );
    return res.room;
  };

  const handleUpdateSettings = async (patch: Partial<UserSettings>) => {
    const res = await apiFetch<{ user: UserProfile }>('/api/profile/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setUser(res.user);
  };

  const handleSendChat = (text: string, shareItemId?: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'chat:send', text, shareItemId }));
      return;
    }
    void apiFetch<{ message: ChatMessage }>('/api/chat/send', {
      method: 'POST',
      body: JSON.stringify({ text, shareItemId }),
    })
      .then((res) => {
        setChatMessages((prev) => {
          if (prev.some((m) => m.id === res.message.id)) return prev;
          return [...prev, res.message].slice(-60);
        });
      })
      .catch(() => {});
  };

  const levelInfo = calculateLevelInfo(user?.xp ?? 0);

  return (
    <SoundEffectsProvider
      initialEnabled={user?.settings.soundEnabled ?? true}
      initialVolume={user?.settings.soundVolume ?? 0.65}
    >
    <div className="min-h-screen flex flex-col md:flex-row bg-[#181c22] text-[#eef2f6] relative">
      {/* 4K Warehouse Hangar Depth-of-Field Backdrop */}
      <WarehouseBackdrop
        blurred={activeView !== 'home' && !(activeView === 'cases' && selectedCaseId !== null)}
        showChicken={activeView === 'home'}
      />

      {/* Left Navigation Rail */}
      <LeftSidebar
        activeView={activeView}
        profileTab={profileTab}
        onNavigate={(v) => navigateTo(v)}
        onNavigateProfileTab={(tab) => navigateTo('profile', { profileTab: tab })}
        onOpenSettings={() => setQuickSettingsOpen(true)}
      />

      {/* Mobile Compact Header (<15% vh) */}
      <header className="md:hidden sticky top-0 z-30 h-12 px-3 bg-gradient-to-b from-[#1e232c]/95 to-[#161920]/95 backdrop-blur-md border-b border-white/10 flex items-center justify-between shadow-lg">
        <button
          type="button"
          onClick={() => navigateTo('home')}
          aria-label="BROWNBEAR Главная"
          className="bb-tactile cursor-pointer"
        >
          <BrownBearLogo compact />
        </button>

        {user ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigateTo('profile', { profileTab: 'inventory' })}
              className="bb-tactile font-mono-num text-xs font-bold text-white px-2.5 py-1 rounded-[3px] bg-[#252c37] border border-white/[0.08] inline-flex items-center gap-1 cursor-pointer"
            >
              <AnimatedBalance value={user.balance} />
              <BearCoinIcon className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => setPaymentOpen(true)}
              aria-label="Пополнить баланс"
              className="bb-btn-emerald bb-tactile w-8 h-8 rounded-[3px] text-white flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            className="bb-btn-emerald bb-cta-shine bb-tactile px-3.5 py-1.5 rounded-[3px] text-white text-xs font-bold cursor-pointer"
          >
            Войти
          </button>
        )}
      </header>

      {/* Center Main Viewport */}
      <main className="flex-1 min-w-0 overflow-y-auto relative z-10">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-300">
            Загрузка BROWNBEAR и синхронизация цен Steam...
          </div>
        ) : (
          <>
            {activeView === 'home' && (
              <HomeHub
                user={user}
                cases={cases}
                siteStats={siteStats}
                onNavigate={(v) => navigateTo(v)}
                onOpenCase={(caseId) => navigateTo('cases', { caseId })}
                onClaimMonthly={handleClaimMonthly}
                onOpenRewardsTab={() => navigateTo('profile', { profileTab: 'profile' })}
              />
            )}

            {activeView === 'cases' && (
              <CasesView
                cases={cases}
                skins={skins}
                balance={user?.balance ?? 0}
                selectedCaseId={selectedCaseId}
                siteStats={siteStats}
                onNavigate={(v) => navigateTo(v)}
                onSelectCase={(caseId) => navigateTo('cases', { caseId })}
                onOpenCasesApi={handleOpenCases}
                onSellItemsApi={handleSellItems}
                onCelebrate={triggerCelebration}
              />
            )}

            {activeView === 'upgrader' && (
              <UpgraderView
                isAuthenticated={Boolean(user)}
                inventory={user?.inventory ?? []}
                skins={skins}
                balance={user?.balance ?? 0}
                levelLuckBonusPct={levelInfo.upgradeLuckBonusPct}
                onSpinUpgradeApi={handleSpinUpgrade}
                onCelebrate={triggerCelebration}
                onRequireAuth={() => setAuthOpen(true)}
              />
            )}

            {activeView === 'contracts' && (
              <ContractsView
                isAuthenticated={Boolean(user)}
                inventory={user?.inventory ?? []}
                onExecuteContractApi={handleExecuteContract}
                onRequireAuth={() => setAuthOpen(true)}
              />
            )}



            {activeView === 'profile' && (
              <ProfileView
                user={user}
                activeTab={profileTab}
                onTabChange={(tab) => navigateTo('profile', { profileTab: tab })}
                onRequireAuth={() => setAuthOpen(true)}
                onLogout={handleLogout}
                onSellItemsApi={handleSellItems}
                onUpdateSettingsApi={handleUpdateSettings}
              />
            )}
          </>
        )}
      </main>

      {/* Right Live Drops & Profile Sidebar */}
      <RightFeedSidebar
        user={user}
        liveDrops={liveDrops}
        onOpenDeposit={() => {
          if (!user) setAuthOpen(true);
          else setPaymentOpen(true);
        }}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenLeaderboard={() => navigateTo('profile', { profileTab: 'profile' })}
        onOpenProfile={() => navigateTo('profile', { profileTab: 'inventory' })}
        onTriggerTestLogin={() => void handleTestLogin()}
      />



      {/* Modals */}
      <PaymentModal
        open={paymentOpen}
        payments={user?.payments ?? []}
        onClose={() => setPaymentOpen(false)}
        onDepositApi={handleDeposit}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSteamAuthenticated={applyAuthSession}
      />

      <QuickSettingsModal
        open={quickSettingsOpen}
        language={user?.settings.language ?? 'RU'}
        soundEnabled={user?.settings.soundEnabled ?? true}
        volume={user?.settings.soundVolume ?? 0.65}
        onClose={() => setQuickSettingsOpen(false)}
        onSave={async (language, soundEnabled, soundVolume) => {
          if (user) {
            await handleUpdateSettings({ language, soundEnabled, soundVolume });
          }
        }}
      />

      <ConfettiCelebration
        burst={celebrationBurst}
        onComplete={() => setCelebrationBurst(null)}
      />

      {testAccountToast && (
        <div
          role="status"
          data-testid="test-login-toast"
          className="fixed bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-[4px] bg-[#162821] border border-[#34d399]/60 text-xs font-semibold text-[#d1fae5] shadow-[0_14px_34px_rgba(0,0,0,0.85)]"
        >
          Тестовый аккаунт активирован · BROWNBEAR Tester
        </div>
      )}
    </div>
    </SoundEffectsProvider>
  );
}
