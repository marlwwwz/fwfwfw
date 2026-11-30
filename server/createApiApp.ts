import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import express from 'express';
import {
  CASES_CATALOG,
  INITIAL_ACHIEVEMENTS,
  INITIAL_QUESTS,
} from '../src/data/skinsData.ts';
import {
  applyQuestEvent,
  calculateContractResult,
  calculateLevelInfo,
  calculateUpgradeChance,
  computeDepositTotals,
  createInventoryItem,
  evaluateHourlyDepositLimit,
  resolveMysticUpgrade,
  resolveUpgradeRoll,
  rollCaseItem,
  syncAchievements,
} from '../src/lib/gameRules.ts';
import type {
  ChatMessage,
  DuelRoom,
  InventoryItem,
  LeaderboardEntry,
  LiveDropEvent,
  PaymentRecord,
  SiteStats,
  UserProfile,
} from '../src/types/index.ts';
import {
  fetchSteamMarketPrice,
  fetchSteamPlayerSummary,
  getCachedSkins,
  syncSteamSkinsCatalog,
} from './steamService.ts';

const isServerlessRuntime = Boolean(
  process.env.NETLIFY ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.LAMBDA_TASK_ROOT
);

const ACCOUNTS_STORE_PATH = isServerlessRuntime
  ? '/tmp/brownbear-accounts-store.json'
  : path.resolve(process.cwd(), 'server', '.accounts-store.json');

const SOUND_SLOTS = [
  'case_open',
  'case_tick',
  'case_win_good',
  'case_win_legendary',
  'case_win_bad',
  'ui_click',
  'duel_win',
  'coin',
  'pick_up',
  'upgrade_start',
] as const;
const SOUND_EXTS = ['mp3', 'wav', 'ogg', 'webm', 'm4a'] as const;

const FALLBACK_SOUND_MANIFEST: Record<string, string> = {
  pick_up: '/sounds/pick-up.mp3',
  upgrade_start: '/sounds/slot-result2.mp3',
  case_open: '/sounds/open-box.mp3',
  case_win_good: '/sounds/start-round-awolnation.mp3',
  case_win_legendary: '/sounds/start-round-awolnation.mp3',
  duel_win: '/sounds/start-round-awolnation.mp3',
};

function getHmacSecret(): string {
  return (
    process.env.SESSION_SECRET?.trim() ||
    process.env.STEAM_API_KEY?.trim() ||
    'brownbear_stateless_hmac_secret_v1'
  );
}

function signHmacPayload(prefix: string, payloadObj: unknown): string {
  const b64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getHmacSecret()).update(`${prefix}.${b64}`).digest('hex');
  return `${prefix}.${b64}.${sig}`;
}

function verifyHmacPayload<T>(token: string, expectedPrefix: string): T | null {
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== expectedPrefix) return null;
  const [, b64, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getHmacSecret())
    .update(`${expectedPrefix}.${b64}`)
    .digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(b64, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

interface AuthTokenClaims {
  uid: string;
  steamId: string;
  name: string;
  avatar: string;
  iat: number;
}

interface SteamTicketClaims {
  steamId: string;
  name: string;
  avatar: string;
  exp: number;
}

function createAuthToken(user: UserProfile): string {
  const claims: AuthTokenClaims = {
    uid: user.id,
    steamId: user.steamId,
    name: user.name,
    avatar: user.avatar,
    iat: Date.now(),
  };
  return signHmacPayload('bb1', claims);
}

function createSteamTicket(steamId: string, name: string, avatar: string): string {
  const claims: SteamTicketClaims = {
    steamId,
    name,
    avatar,
    exp: Date.now() + 10 * 60 * 1000,
  };
  return signHmacPayload('bbt1', claims);
}

function signCompressedSnapshot(compact: UserProfile): string {
  const compressed = zlib.deflateRawSync(Buffer.from(JSON.stringify(compact), 'utf8'));
  const b64 = compressed.toString('base64url');
  const sig = crypto.createHmac('sha256', getHmacSecret()).update(`bbs2.${b64}`).digest('hex');
  return `bbs2.${b64}.${sig}`;
}

function signUserSnapshot(user: UserProfile): string {
  const limits: Array<[number, number, number, number]> = [
    [120, 40, 30, 20],
    [60, 20, 15, 10],
    [25, 10, 10, 5],
    [8, 4, 4, 3],
    [0, 0, 0, 0],
  ];
  for (const [invMax, histMax, payMax, notifMax] of limits) {
    const compact: UserProfile = {
      ...user,
      inventory: user.inventory.slice(0, invMax),
      history: user.history.slice(0, histMax),
      payments: user.payments.slice(0, payMax),
      notifications: user.notifications.slice(0, notifMax),
    };
    const token = signCompressedSnapshot(compact);
    if (token.length <= 6000) return token;
  }
  return signCompressedSnapshot({
    ...user,
    inventory: [],
    history: [],
    payments: [],
    notifications: [],
  });
}

function verifyUserSnapshot(token: string): UserProfile | null {
  if (token.startsWith('bbs2.')) {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [, b64, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', getHmacSecret())
      .update(`bbs2.${b64}`)
      .digest('hex');
    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    try {
      const jsonStr = zlib.inflateRawSync(Buffer.from(b64, 'base64url')).toString('utf8');
      return JSON.parse(jsonStr) as UserProfile;
    } catch {
      return null;
    }
  }
  return verifyHmacPayload<UserProfile>(token, 'bbs1');
}

interface PendingSteamAuth {
  status: 'pending' | 'complete' | 'error';
  token?: string;
  user?: UserProfile;
  error?: string;
  createdAt: number;
}

export interface ApiRuntime {
  app: express.Express;
  usersById: Map<string, UserProfile>;
  sessions: Map<string, string>;
  chatMessages: ChatMessage[];
  siteStats: SiteStats;
  setBroadcaster: (fn: (type: string, payload: unknown) => void) => void;
  verifyTokenUserId: (token: string) => string | null;
  issueTestLoginSession: () => { token: string; user: UserProfile };
}

export async function createApiRuntime(): Promise<ApiRuntime> {
  if (isServerlessRuntime) {
    await syncSteamSkinsCatalog();
  } else {
    void syncSteamSkinsCatalog().catch(() => {});
  }

  const usersById = new Map<string, UserProfile>();
  const sessions = new Map<string, string>();
  const pendingSteamAuth = new Map<string, PendingSteamAuth>();
  const liveDrops: LiveDropEvent[] = [];
  const chatMessages: ChatMessage[] = [];
  const duelRooms = new Map<string, DuelRoom>();

  let broadcastWs: (type: string, payload: unknown) => void = () => {};

  const siteStats: SiteStats = {
    registeredUsers: 18420,
    casesOpened: 142815,
    matchesPlayed: 19430,
    recolored: 8412,
    upgradesDone: 63940,
    playersOnline: 1,
  };

  const leaderboardBase: LeaderboardEntry[] = [
    {
      rank: 1,
      userId: 'bot_leader_1',
      name: 'KizaruCS2',
      avatar: '/src/assets/images/operator_ct_profile_1795779351766.jpg',
      level: 46,
      casesOpened: 412,
      totalVolume: 384500,
      bestDropName: 'Karambit | Волны Чёрная жемчужина',
      bestDropValue: 125000,
      prizeCoins: 25000,
    },
    {
      rank: 2,
      userId: 'bot_leader_2',
      name: 'S1mpleVibe',
      avatar: '/src/assets/images/operator_ct_profile_1795779351766.jpg',
      level: 38,
      casesOpened: 289,
      totalVolume: 241900,
      bestDropName: 'AWP | История о драконе',
      bestDropValue: 58000,
      prizeCoins: 15000,
    },
    {
      rank: 3,
      userId: 'bot_leader_3',
      name: 'Valkyrie',
      avatar: '/src/assets/images/operator_ct_profile_1795779351766.jpg',
      level: 31,
      casesOpened: 196,
      totalVolume: 175200,
      bestDropName: 'Sport Gloves | Порок',
      bestDropValue: 64500,
      prizeCoins: 10000,
    },
    {
      rank: 4,
      userId: 'bot_leader_4',
      name: 'ShadowStep',
      avatar: '/src/assets/images/operator_ct_profile_1795779351766.jpg',
      level: 24,
      casesOpened: 134,
      totalVolume: 112400,
      bestDropName: 'AK-47 | Дикий лотос',
      bestDropValue: 47157,
      prizeCoins: 5000,
    },
  ];

  function saveAccountsStore() {
    try {
      fs.mkdirSync(path.dirname(ACCOUNTS_STORE_PATH), { recursive: true });
      const payload = {
        users: Array.from(usersById.values()),
        sessions: Array.from(sessions.entries()).slice(-200),
      };
      fs.writeFileSync(ACCOUNTS_STORE_PATH, JSON.stringify(payload, null, 2), 'utf8');
    } catch {
      // Ignore read-only filesystem errors
    }
  }

  function loadAccountsStore() {
    try {
      if (!fs.existsSync(ACCOUNTS_STORE_PATH)) return;
      const raw = fs.readFileSync(ACCOUNTS_STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as {
        users?: UserProfile[];
        sessions?: Array<[string, string]>;
      };
      if (Array.isArray(parsed.users)) {
        for (const u of parsed.users) {
          if (u?.id) usersById.set(u.id, u);
        }
      }
      if (Array.isArray(parsed.sessions)) {
        for (const [tok, uid] of parsed.sessions) {
          if (tok && uid && usersById.has(uid)) {
            sessions.set(tok, uid);
          }
        }
      }
    } catch {
      // Ignore parse errors
    }
  }

  function createDefaultUser(
    steamId: string,
    name: string,
    avatar: string,
    authMode: 'steam' | 'demo'
  ): UserProfile {
    const now = Date.now();
    return {
      id: `usr_${steamId}`,
      steamId,
      name,
      avatar,
      authMode,
      balance: 1500,
      chickensCurrency: 3,
      xp: 450,
      daysJoined: 1,
      stats: {
        casesOpened: 0,
        contractsRun: 0,
        recolored: 0,
        duelsPlayed: 0,
        matchesPlayed: 0,
        withdrawn: 0,
        upgradesAttempted: 0,
        upgradesWon: 0,
      },
      dailyStreak: 0,
      lastDailyClaimAt: 0,
      monthlyProgress: 1250,
      monthlyClaimed: false,
      weeklyXp: 450,
      inventory: [],
      history: [],
      payments: [],
      notifications: [
        {
          id: `notif_${now}`,
          title: 'Добро пожаловать в BrownBear',
          message: 'Начислен стартовый баланс 1 500 Bear Coins.',
          timestamp: now,
        },
      ],
      quests: INITIAL_QUESTS.map((q) => ({ ...q })),
      achievements: INITIAL_ACHIEVEMENTS.map((a) => ({ ...a })),
      referral: {
        code: `BRO-${steamId.slice(-5)}`,
        invitedCount: 2,
        chickens: 3,
        eggs: 2,
        totalEarnedCoins: 450,
        appliedRefCode: null,
      },
      settings: {
        tradeUrl: '',
        steamPrivacy: 'public',
        allowTournamentInvites: true,
        allowBattleInvites: true,
        streamerMode: false,
        language: 'RU',
        soundEnabled: true,
        soundVolume: 0.65,
        faceitNickname: '',
        premierAuthCode: '',
        premierMatchCode: '',
        verificationLevel: 1,
      },
    };
  }

  function seedInitialActivity() {
    const { skins } = getCachedSkins();
    const sampleSkinIds = [
      'm9_forest_ddpat',
      'specialist_gloves_big_swell',
      'karambit_marble_fade',
      'bowie_gamma_doppler',
      'gut_doppler',
      'shadow_daggers_fade',
      'sport_gloves_vice',
      'xm1014_monster_mashup',
      'awp_atheris',
      'm4a1s_emphorosaur',
    ];
    const sampleNames = ['Akimok2007', 'DanteCS', 'GhostKnife', 'NikoTap', 'FrostByte'];
    const now = Date.now();

    sampleSkinIds.forEach((skinId, idx) => {
      const skin = skins.find((s) => s.id === skinId) ?? skins[idx % skins.length];
      const item = createInventoryItem(skin, 'case');
      liveDrops.push({
        id: `seed_drop_${idx}`,
        userName: sampleNames[idx % sampleNames.length],
        userAvatar: '/src/assets/images/operator_ct_profile_1795779351766.jpg',
        skinId: skin.id,
        weapon: skin.weapon,
        skinName: skin.skinName,
        wear: item.wear,
        statTrak: item.statTrak,
        rarity: skin.rarity,
        price: item.price,
        imageUrl: skin.imageUrl,
        accentColor: skin.accentColor,
        secondaryColor: skin.secondaryColor,
        category: skin.category,
        source: idx % 3 === 0 ? 'upgrade' : 'case',
        timestamp: now - idx * 45000,
      });
    });

    chatMessages.push(
      {
        id: 'chat_seed_1',
        userId: 'bot_leader_1',
        userName: 'KizaruCS2',
        userAvatar: '/src/assets/images/operator_ct_profile_1795779351766.jpg',
        userLevel: 46,
        text: 'Выбил только что Karambit | Мраморный градиент в Сапфир тир 1, всем удачи!',
        sharedDrop: {
          weapon: 'Karambit',
          skinName: 'Мраморный градиент',
          price: 78500,
          rarity: 'gold',
        },
        timestamp: now - 180000,
      },
      {
        id: 'chat_seed_2',
        userId: 'bot_leader_3',
        userName: 'Valkyrie',
        userAvatar: '/src/assets/images/operator_ct_profile_1795779351766.jpg',
        userLevel: 31,
        text: 'Кто пойдёт в PvP-дуэль 1v1 на Набор Анубис?',
        timestamp: now - 90000,
      }
    );

    const demoDuel: DuelRoom = {
      id: 'duel_seed_1',
      caseIds: ['anubis_repack', 'dead_hand_repack'],
      totalCost: 450,
      mode: '1v1',
      status: 'waiting',
      currentRound: 0,
      participants: [
        {
          id: 'bot_leader_3',
          name: 'Valkyrie',
          avatar: '/src/assets/images/operator_ct_profile_1795779351766.jpg',
          level: 31,
          isBot: true,
          totalValue: 0,
          pulledItems: [],
        },
      ],
      createdAt: now - 60000,
    };
    duelRooms.set(demoDuel.id, demoDuel);
  }

  function pushLiveDrop(drop: LiveDropEvent) {
    liveDrops.unshift(drop);
    if (liveDrops.length > 40) liveDrops.length = 40;
    broadcastWs('drop:new', drop);
  }

  function buildLeaderboard(currentUser?: UserProfile): LeaderboardEntry[] {
    const list = [...leaderboardBase];
    if (currentUser) {
      const levelInfo = calculateLevelInfo(currentUser.xp);
      const bestItem = [...currentUser.inventory].sort((a, b) => b.price - a.price)[0];
      const volume =
        currentUser.history.reduce((sum, h) => sum + h.spent, 0) +
        currentUser.stats.casesOpened * 150;
      list.push({
        rank: 0,
        userId: currentUser.id,
        name: currentUser.name,
        avatar: currentUser.avatar,
        level: levelInfo.level,
        casesOpened: currentUser.stats.casesOpened,
        totalVolume: Math.round(volume),
        bestDropName: bestItem ? `${bestItem.weapon} | ${bestItem.skinName}` : '—',
        bestDropValue: bestItem ? bestItem.price : 0,
        prizeCoins: 2500,
      });
    }
    return list
      .sort((a, b) => b.totalVolume - a.totalVolume)
      .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
  }

  function verifyTokenUserId(token: string): string | null {
    const legacyUid = sessions.get(token);
    if (legacyUid) return legacyUid;
    const claims = verifyHmacPayload<AuthTokenClaims>(token, 'bb1');
    return claims?.uid ?? null;
  }

  function getAuthenticatedUser(req: express.Request): UserProfile | null {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.slice(7).trim();

    const legacyUid = sessions.get(token);
    if (legacyUid && usersById.has(legacyUid)) {
      return usersById.get(legacyUid) ?? null;
    }

    const claims = verifyHmacPayload<AuthTokenClaims>(token, 'bb1');
    if (!claims?.uid) return null;

    let user = usersById.get(claims.uid);
    if (!user) {
      // Serverless cold-start recovery: check HMAC-signed snapshot header first
      const snapshotHeader = req.headers['x-bb-snapshot'];
      if (typeof snapshotHeader === 'string' && snapshotHeader.length > 0) {
        const restored = verifyUserSnapshot(snapshotHeader);
        if (restored && restored.id === claims.uid) {
          user = restored;
          usersById.set(user.id, user);
          sessions.set(token, user.id);
        }
      }
      if (!user) {
        user = createDefaultUser(claims.steamId, claims.name, claims.avatar, 'steam');
        usersById.set(user.id, user);
        sessions.set(token, user.id);
      }
    }
    return user;
  }

  function sendUserSnapshotHeader(res: express.Response, user: UserProfile | null | undefined) {
    if (user) {
      res.setHeader('X-BB-Snapshot', signUserSnapshot(user));
    }
  }

  function refreshUserAchievementsAndXp(user: UserProfile, addedXp: number) {
    user.xp += addedXp;
    user.weeklyXp += addedXp;
    const { updated, newlyUnlocked } = syncAchievements(user.achievements, {
      casesOpened: user.stats.casesOpened,
      upgradesWon: user.stats.upgradesWon,
      duelsPlayed: user.stats.duelsPlayed,
      inventoryCount: user.inventory.length,
      contractsRun: user.stats.contractsRun,
    });
    user.achievements = updated;
    for (const ach of newlyUnlocked) {
      user.xp += ach.rewardXp;
      user.notifications.unshift({
        id: `notif_ach_${ach.id}_${Date.now()}`,
        title: `Достижение: ${ach.title}`,
        message: `Получено +${ach.rewardXp} XP. Поделитесь достижением в соцсетях!`,
        timestamp: Date.now(),
      });
    }
  }

  async function runDuelMatch(room: DuelRoom, fastSync = false) {
    room.status = 'active';
    room.currentRound = 0;
    if (!fastSync) broadcastWs('duel:update', room);

    const { skins } = getCachedSkins();
    const skinsById = new Map(skins.map((s) => [s.id, s]));

    for (let r = 0; r < room.caseIds.length; r++) {
      const caseDef = CASES_CATALOG.find((c) => c.id === room.caseIds[r]) ?? CASES_CATALOG[0];
      room.currentRound = r + 1;

      for (const p of room.participants) {
        const rolled = rollCaseItem(caseDef, skinsById, Math.random(), 'duel');
        p.pulledItems.push(rolled);
        p.totalValue = Math.round((p.totalValue + rolled.price) * 100) / 100;
      }

      if (!fastSync) {
        broadcastWs('duel:update', room);
        await new Promise((resolve) => setTimeout(resolve, 900));
      }
    }

    const sorted = [...room.participants].sort((a, b) => b.totalValue - a.totalValue);
    const winner = sorted[0];
    room.winnerId = winner.id;
    room.status = 'finished';

    const allPotItems: InventoryItem[] = room.participants.flatMap((p) => p.pulledItems);
    const totalPotValue = Math.round(allPotItems.reduce((s, i) => s + i.price, 0) * 100) / 100;

    const winnerUser = usersById.get(winner.id);
    if (winnerUser) {
      winnerUser.inventory.unshift(...allPotItems);
      winnerUser.history.unshift({
        id: `hist_duel_${room.id}`,
        type: 'duel',
        title: `PvP-дуэль (${room.mode}) — Победа`,
        spent: room.totalCost,
        wonValue: totalPotValue,
        success: true,
        itemsWon: allPotItems,
        timestamp: Date.now(),
      });
      const best = [...allPotItems].sort((a, b) => b.price - a.price)[0];
      if (best) {
        pushLiveDrop({
          id: `drop_duel_${Date.now()}`,
          userName: winnerUser.name,
          userAvatar: winnerUser.avatar,
          skinId: best.skinId,
          weapon: best.weapon,
          skinName: best.skinName,
          wear: best.wear,
          statTrak: best.statTrak,
          rarity: best.rarity,
          price: best.price,
          imageUrl: best.imageUrl,
          accentColor: best.accentColor,
          secondaryColor: best.secondaryColor,
          category: best.category,
          source: 'duel',
          timestamp: Date.now(),
        });
      }
    }

    for (const p of room.participants) {
      if (p.id === winner.id) continue;
      const loserUser = usersById.get(p.id);
      if (loserUser) {
        loserUser.history.unshift({
          id: `hist_duel_${room.id}_${p.id}`,
          type: 'duel',
          title: `PvP-дуэль (${room.mode}) — Поражение`,
          spent: room.totalCost,
          wonValue: 0,
          success: false,
          itemsWon: [],
          timestamp: Date.now(),
        });
      }
    }

    siteStats.matchesPlayed += 1;
    saveAccountsStore();
    broadcastWs('duel:update', room);
    broadcastWs('stats:update', siteStats);
  }

  loadAccountsStore();
  seedInitialActivity();

  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Normalize Netlify Function path prefix if invoked directly via /.netlify/functions/api/*
  app.use((req, _res, next) => {
    if (req.url.startsWith('/.netlify/functions/api')) {
      const rest = req.url.slice('/.netlify/functions/api'.length);
      req.url = `/api${rest.startsWith('/') || rest.startsWith('?') || rest === '' ? rest : `/${rest}`}`;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, serverless: isServerlessRuntime, time: Date.now() });
  });

  // Discover user-provided custom sound files in /public/sounds/ without triggering 404s
  app.get('/api/sounds/manifest', (_req, res) => {
    const candidateDirs = [
      path.resolve(process.cwd(), 'public', 'sounds'),
      path.resolve(process.cwd(), 'dist', 'sounds'),
    ];
    const soundsDir = candidateDirs.find((d) => fs.existsSync(d));
    const files: Record<string, string> = {};
    const customFileNames: Record<string, string[]> = {
      pick_up: ['pick-up.mp3', 'pick_up.mp3'],
      upgrade_start: ['slot-result2.mp3', 'slot_result2.mp3'],
      case_open: ['open-box.mp3', 'open_box.mp3', 'case_open.mp3'],
      case_win_good: ['start-round-awolnation.mp3', 'start_round_awolnation.mp3', 'case_win_good.mp3'],
      case_win_legendary: ['start-round-awolnation.mp3', 'start_round_awolnation.mp3', 'case_win_legendary.mp3'],
      duel_win: ['start-round-awolnation.mp3', 'start_round_awolnation.mp3', 'duel_win.mp3'],
    };

    if (soundsDir) {
      for (const slot of SOUND_SLOTS) {
        const candidates = customFileNames[slot] || [`${slot}.mp3`, `${slot}.wav`, `${slot}.ogg`];
        for (const filename of candidates) {
          if (fs.existsSync(path.join(soundsDir, filename))) {
            files[slot] = `/sounds/${filename}`;
            break;
          }
        }
        if (!files[slot]) {
          for (const ext of SOUND_EXTS) {
            const filename = `${slot}.${ext}`;
            if (fs.existsSync(path.join(soundsDir, filename))) {
              files[slot] = `/sounds/${filename}`;
              break;
            }
          }
        }
      }
    } else {
      Object.assign(files, FALLBACK_SOUND_MANIFEST);
    }

    res.json({ files });
  });

  // Discover user-provided 3D chicken model in /public/models/ without triggering 404s
  app.get('/api/models/chicken', (_req, res) => {
    const candidateDirs = [
      path.resolve(process.cwd(), 'public', 'models'),
      path.resolve(process.cwd(), 'dist', 'models'),
    ];
    const modelsDir = candidateDirs.find((d) => fs.existsSync(d));
    let url: string | null = null;

    if (modelsDir) {
      const preferred = [
        'CHICKEN.glb',
        'chicken.glb',
        'CHICKEN.gltf',
        'chicken.gltf',
        'cs2_chicken.glb',
        'cs2_chicken.gltf',
      ];
      for (const name of preferred) {
        if (fs.existsSync(path.join(modelsDir, name))) {
          url = `/models/${name}`;
          break;
        }
      }
      if (!url) {
        try {
          const entries = fs.readdirSync(modelsDir);
          const match = entries.find((f) => /\.(glb|gltf)$/i.test(f));
          if (match) {
            url = `/models/${match}`;
          }
        } catch {
          // ignore read error
        }
      }
    }

    res.json({ url });
  });

  app.get('/api/bootstrap', (req, res) => {
    const user = getAuthenticatedUser(req);
    const steamCache = getCachedSkins();
    sendUserSnapshotHeader(res, user);
    res.json({
      user,
      skins: steamCache.skins,
      steamSync: {
        source: steamCache.source,
        lastSyncAt: steamCache.lastSyncAt,
        liveMatched: steamCache.livePricesUpdated,
      },
      cases: CASES_CATALOG,
      liveDrops: liveDrops.slice(0, 25),
      chatMessages: chatMessages.slice(-40),
      duels: Array.from(duelRooms.values()).slice(-15).reverse(),
      leaderboard: buildLeaderboard(user ?? undefined),
      siteStats,
    });
  });

  // Lightweight polling endpoint for serverless environments (e.g. Netlify without WebSockets)
  app.get('/api/live', (req, res) => {
    const user = getAuthenticatedUser(req);
    sendUserSnapshotHeader(res, user);
    res.json({
      liveDrops: liveDrops.slice(0, 25),
      chatMessages: chatMessages.slice(-40),
      duels: Array.from(duelRooms.values()).slice(-15).reverse(),
      leaderboard: buildLeaderboard(user ?? undefined),
      siteStats,
    });
  });

  app.post('/api/chat/send', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Требуется авторизация' });
      return;
    }

    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 260) : '';
    if (!text) {
      res.status(400).json({ error: 'Введите сообщение' });
      return;
    }

    const levelInfo = calculateLevelInfo(user.xp);
    let sharedDrop: ChatMessage['sharedDrop'];
    if (typeof req.body?.shareItemId === 'string' && req.body.shareItemId) {
      const item = user.inventory.find((i) => i.instanceId === req.body.shareItemId);
      if (item) {
        sharedDrop = {
          weapon: item.weapon,
          skinName: item.skinName,
          price: item.price,
          rarity: item.rarity,
        };
      }
    }

    const chatMsg: ChatMessage = {
      id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: user.id,
      userName: user.settings.streamerMode ? 'Стример' : user.name,
      userAvatar: user.avatar,
      userLevel: levelInfo.level,
      text,
      sharedDrop,
      timestamp: Date.now(),
    };
    chatMessages.push(chatMsg);
    if (chatMessages.length > 60) chatMessages.shift();
    broadcastWs('chat:message', chatMsg);
    res.json({ message: chatMsg });
  });

  app.get('/api/steam/skins', async (req, res) => {
    const force = req.query.refresh === '1';
    const data = await syncSteamSkinsCatalog(force);
    res.json({
      source: data.source,
      lastSyncAt: data.lastSyncAt,
      count: data.skins.length,
      skins: data.skins,
    });
  });

  app.get('/api/steam/price', async (req, res) => {
    const hash = String(req.query.hash || '');
    if (!hash) {
      res.status(400).json({ error: 'hash query parameter required' });
      return;
    }
    const priceInfo = await fetchSteamMarketPrice(hash);
    res.json(priceInfo);
  });

  function resolveAppBaseUrl(req: express.Request, requestedOrigin?: string): string {
    if (requestedOrigin) {
      try {
        const parsed = new URL(requestedOrigin);
        const isHttps = parsed.protocol === 'https:';
        const isLocalhost =
          parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
        const isAllowedPlatform =
          parsed.hostname.endsWith('.netlify.app') ||
          parsed.hostname.endsWith('.run.app') ||
          parsed.hostname === req.get('x-forwarded-host')?.split(':')[0] ||
          parsed.hostname === req.get('host')?.split(':')[0];
        if ((isHttps && isAllowedPlatform) || isLocalhost) {
          return parsed.origin;
        }
      } catch {
        // Ignore invalid origin
      }
    }

    const netlifyUrl = process.env.DEPLOY_PRIME_URL || process.env.URL;
    if (netlifyUrl && netlifyUrl.startsWith('http')) {
      return netlifyUrl.replace(/\/$/, '');
    }
    if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
      return process.env.APP_URL.replace(/\/$/, '');
    }
    const xfHost = req.get('x-forwarded-host') || req.get('host');
    const xfProto = req.get('x-forwarded-proto') || req.protocol || 'https';
    if (xfHost) {
      return `${xfProto}://${xfHost}`;
    }
    return 'http://localhost:3000';
  }

  function buildSteamOpenIdUrl(baseUrl: string, sid: string): string {
    const returnTo = `${baseUrl}/api/auth/steam/callback?sid=${encodeURIComponent(sid)}`;
    const params = new URLSearchParams({
      'openid.ns': 'http://specs.openid.net/auth/2.0',
      'openid.mode': 'checkid_setup',
      'openid.return_to': returnTo,
      'openid.realm': baseUrl,
      'openid.identity': 'http://specs.openid.net/auth/2.0/identifier_select',
      'openid.claimed_id': 'http://specs.openid.net/auth/2.0/identifier_select',
    });
    return `https://steamcommunity.com/openid/login?${params.toString()}`;
  }

  function pruneExpiredPendingSteamAuth() {
    const now = Date.now();
    for (const [key, value] of pendingSteamAuth.entries()) {
      if (now - value.createdAt > 10 * 60 * 1000) {
        pendingSteamAuth.delete(key);
      }
    }
  }

  // Auth: Generate Steam OpenID 2.0 Authorization URL
  app.get('/api/auth/steam/url', (req, res) => {
    pruneExpiredPendingSteamAuth();
    const requestedOrigin = typeof req.query.origin === 'string' ? req.query.origin : undefined;
    const baseUrl = resolveAppBaseUrl(req, requestedOrigin);
    const sid = crypto.randomBytes(16).toString('hex');
    pendingSteamAuth.set(sid, { status: 'pending', createdAt: Date.now() });

    const url = buildSteamOpenIdUrl(baseUrl, sid);
    res.json({
      url,
      sid,
      steamApiConfigured: Boolean(process.env.STEAM_API_KEY?.trim()),
    });
  });

  // Auth: Poll Steam OpenID popup completion status
  app.get('/api/auth/steam/status', (req, res) => {
    const sid = typeof req.query.sid === 'string' ? req.query.sid : '';
    if (!sid) {
      res.status(400).json({ status: 'expired', error: 'Missing sid' });
      return;
    }
    const entry = pendingSteamAuth.get(sid);
    if (!entry) {
      res.json({ status: 'pending' });
      return;
    }
    if (entry.status === 'complete' && entry.token && entry.user) {
      pendingSteamAuth.delete(sid);
      sendUserSnapshotHeader(res, entry.user);
      res.json({ status: 'complete', token: entry.token, user: entry.user });
      return;
    }
    if (entry.status === 'error') {
      pendingSteamAuth.delete(sid);
      res.json({ status: 'error', error: entry.error || 'Ошибка входа через Steam' });
      return;
    }
    res.json({ status: 'pending' });
  });

  // Auth: Direct Steam OpenID 2.0 Redirect fallback
  app.get('/api/auth/steam', (req, res) => {
    pruneExpiredPendingSteamAuth();
    const baseUrl = resolveAppBaseUrl(req);
    const sid = crypto.randomBytes(16).toString('hex');
    pendingSteamAuth.set(sid, { status: 'pending', createdAt: Date.now() });
    res.redirect(buildSteamOpenIdUrl(baseUrl, sid));
  });

  // Auth: Steam OpenID 2.0 Verification Callback
  const steamCallbackHandler: express.RequestHandler = async (req, res) => {
    const sid = typeof req.query.sid === 'string' ? req.query.sid : '';

    const sendPopupResultPage = (payload: {
      ok: boolean;
      message: string;
      token?: string;
      user?: UserProfile;
      ticket?: string;
      errorCode?: string;
    }) => {
      const snapshot = payload.user ? signUserSnapshot(payload.user) : undefined;
      const safeJson = JSON.stringify({
        type: payload.ok ? 'STEAM_AUTH_SUCCESS' : 'STEAM_AUTH_ERROR',
        token: payload.token,
        user: payload.user,
        snapshot,
        error: payload.ok ? undefined : payload.message,
      }).replace(/</g, '\\u003c');

      const fallbackUrl =
        payload.ok && payload.ticket
          ? `/?steam_ticket=${encodeURIComponent(payload.ticket)}`
          : `/?steam_error=${encodeURIComponent(payload.errorCode || 'auth_failed')}`;

      res.status(payload.ok ? 200 : 400).send(`<!DOCTYPE html>
<html lang="ru">
  <head>
    <meta charset="utf-8" />
    <title>Авторизация Steam — BROWNBEAR</title>
    <style>
      body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #16181d; color: #f8fafc; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
      .card { background: #1f232b; border: 1px solid rgba(255,255,255,0.12); border-radius: 6px; padding: 28px 32px; max-width: 420px; text-align: center; box-shadow: 0 20px 50px rgba(0,0,0,0.6); }
      h1 { font-size: 18px; margin: 0 0 8px; }
      p { font-size: 13px; color: #94a3b8; margin: 0 0 18px; line-height: 1.5; }
      .ok { color: #34d399; }
      .err { color: #f87171; }
      button { background: #2ea066; color: #fff; border: 0; padding: 10px 18px; border-radius: 4px; font-weight: 700; cursor: pointer; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1 class="${payload.ok ? 'ok' : 'err'}">${payload.ok ? 'Вход через Steam выполнен' : 'Ошибка входа Steam'}</h1>
      <p>${payload.message}</p>
      <button onclick="window.close()">Закрыть окно</button>
    </div>
    <script>
      (function () {
        var msg = ${safeJson};
        try {
          if (msg.type === 'STEAM_AUTH_SUCCESS' && msg.token) {
            localStorage.setItem('bb_auth_token', msg.token);
            if (msg.snapshot) localStorage.setItem('bb_user_snapshot', msg.snapshot);
          }
        } catch (e) {}
        try {
          if (window.opener && !window.opener.closed) {
            window.opener.postMessage(msg, '*');
          }
        } catch (e) {}
        try {
          if (typeof BroadcastChannel !== 'undefined') {
            var ch = new BroadcastChannel('brownbear_steam_auth');
            ch.postMessage(msg);
            ch.close();
          }
        } catch (e) {}
        setTimeout(function () {
          try { window.close(); } catch (e) {}
        }, 400);
        if (!window.opener) {
          setTimeout(function () { window.location.href = ${JSON.stringify(fallbackUrl)}; }, 750);
        }
      })();
    </script>
  </body>
</html>`);
    };

    const failCallback = (errorCode: string, message: string) => {
      if (sid) {
        pendingSteamAuth.set(sid, { status: 'error', error: message, createdAt: Date.now() });
      }
      sendPopupResultPage({ ok: false, message, errorCode });
    };

    try {
      if (req.query['openid.mode'] === 'cancel') {
        failCallback('cancelled', 'Вы отменили авторизацию в Steam.');
        return;
      }

      const verifyParams = new URLSearchParams();
      for (const [k, v] of Object.entries(req.query)) {
        if (k === 'sid') continue;
        if (typeof v === 'string') verifyParams.set(k, v);
      }
      verifyParams.set('openid.mode', 'check_authentication');

      const verifyResp = await fetch('https://steamcommunity.com/openid/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: verifyParams.toString(),
      });
      const verifyText = await verifyResp.text();
      if (!verifyText.includes('is_valid:true')) {
        failCallback('invalid_openid', 'Steam не подтвердил подлинность OpenID-сессии.');
        return;
      }

      const claimedId = String(req.query['openid.claimed_id'] || '');
      const match = claimedId.match(/\/id\/(\d{17})$/);
      if (!match) {
        failCallback('missing_steamid', 'Не удалось извлечь SteamID64 из ответа Steam.');
        return;
      }

      const steamId64 = match[1];
      const summary = await fetchSteamPlayerSummary(steamId64);
      const userId = `usr_${steamId64}`;
      let user = usersById.get(userId);
      if (!user) {
        user = createDefaultUser(steamId64, summary.name, summary.avatar, 'steam');
        usersById.set(userId, user);
        siteStats.registeredUsers += 1;
        broadcastWs('stats:update', siteStats);
      } else {
        user.authMode = 'steam';
        if (summary.viaSteamApi || !user.name || user.name.startsWith('Steam_')) {
          user.name = summary.name;
          user.avatar = summary.avatar;
        }
      }

      const token = createAuthToken(user);
      sessions.set(token, userId);
      saveAccountsStore();

      const ticket = createSteamTicket(steamId64, user.name, user.avatar);

      if (sid) {
        pendingSteamAuth.set(sid, {
          status: 'complete',
          token,
          user,
          createdAt: Date.now(),
        });
      }

      sendUserSnapshotHeader(res, user);
      sendPopupResultPage({
        ok: true,
        message: `Добро пожаловать, ${user.name}! Окно закроется автоматически, данные профиля уже загружены на сайт.`,
        token,
        user,
        ticket,
      });
    } catch {
      failCallback('steam_unreachable', 'Не удалось связаться с серверами Steam. Попробуйте ещё раз.');
    }
  };

  app.get(['/api/auth/steam/callback', '/api/auth/steam/callback/'], steamCallbackHandler);

  app.post('/api/auth/exchange-ticket', (req, res) => {
    const ticket = String(req.body?.ticket || '');
    const claims = verifyHmacPayload<SteamTicketClaims>(ticket, 'bbt1');
    if (!claims || claims.exp < Date.now()) {
      res.status(400).json({ error: 'Invalid or expired Steam ticket' });
      return;
    }

    const userId = `usr_${claims.steamId}`;
    let user = usersById.get(userId);
    if (!user) {
      const snapshotHeader = req.headers['x-bb-snapshot'];
      if (typeof snapshotHeader === 'string' && snapshotHeader.length > 0) {
        const restored = verifyUserSnapshot(snapshotHeader);
        if (restored && restored.id === userId) {
          restored.name = claims.name;
          restored.avatar = claims.avatar;
          user = restored;
        }
      }
      if (!user) {
        user = createDefaultUser(claims.steamId, claims.name, claims.avatar, 'steam');
      }
      usersById.set(userId, user);
    } else {
      user.name = claims.name;
      user.avatar = claims.avatar;
    }

    const token = createAuthToken(user);
    sessions.set(token, userId);
    saveAccountsStore();
    sendUserSnapshotHeader(res, user);
    res.json({ token, user });
  });

  app.post('/api/auth/logout', (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      sessions.delete(authHeader.slice(7).trim());
      saveAccountsStore();
    }
    res.json({ ok: true });
  });

  function issueTestLoginSession(): { token: string; user: UserProfile } {
    const testSteamId = '76561198000000001';
    const testUserId = `usr_${testSteamId}`;
    let user = usersById.get(testUserId);
    if (!user) {
      user = createDefaultUser(
        testSteamId,
        'BrownBear Tester',
        '/src/assets/images/operator_ct_profile_1795779351766.jpg',
        'demo'
      );
      user.balance = 15000;
      usersById.set(testUserId, user);
    } else {
      user.authMode = 'demo';
      if (user.balance < 5000) {
        user.balance = 15000;
      }
    }

    const token = createAuthToken(user);
    sessions.set(token, testUserId);
    saveAccountsStore();
    return { token, user };
  }

  // Sandbox Test Account Login (isolated demo account for AI Studio QA)
  app.post('/api/auth/test-login', (req, res) => {
    const originHeader = req.get('origin');
    const rawHost = req.get('x-forwarded-host') || req.get('host');
    const requestHost = rawHost ? rawHost.split(',')[0].trim().toLowerCase() : '';
    if (originHeader && requestHost) {
      try {
        const originHost = new URL(originHeader).host.toLowerCase();
        if (originHost !== requestHost) {
          res.status(403).json({ error: 'Invalid request origin' });
          return;
        }
      } catch {
        res.status(403).json({ error: 'Invalid request origin' });
        return;
      }
    }

    const session = issueTestLoginSession();
    sendUserSnapshotHeader(res, session.user);
    res.json(session);
  });

  // Virtual Payment Gateway (max 10,000 coins per hour)
  app.post('/api/payments/deposit', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Требуется авторизация' });
      return;
    }

    const amount = Number(req.body?.amount);
    const methodId = String(req.body?.methodId || 'sbp1');
    const methodLabel = String(req.body?.methodLabel || 'СБП #1').slice(0, 32);
    const methodBonusPct = Number(req.body?.methodBonusPct || 0);
    const currency = String(req.body?.currency || 'RUB').slice(0, 6);
    const promoCode = typeof req.body?.promoCode === 'string' ? req.body.promoCode : '';

    const limitCheck = evaluateHourlyDepositLimit(user.payments, amount);
    if (!limitCheck.allowed) {
      res.status(400).json({ error: limitCheck.reason, limit: limitCheck });
      return;
    }

    const totals = computeDepositTotals(amount, methodBonusPct, promoCode);
    const now = Date.now();
    const record: PaymentRecord = {
      id: `pay_${now}_${Math.random().toString(36).slice(2, 6)}`,
      methodId,
      methodLabel,
      amount: totals.baseAmount,
      bonusAmount: totals.bonusAmount,
      totalCredited: totals.totalCredited,
      currency,
      promoCode: totals.promoValid ? promoCode.trim().toUpperCase() : undefined,
      status: 'Оплачен',
      timestamp: now,
    };

    user.payments.unshift(record);
    user.balance = Math.round((user.balance + totals.totalCredited) * 100) / 100;
    user.monthlyProgress = Math.min(5000, user.monthlyProgress + totals.baseAmount);
    user.notifications.unshift({
      id: `notif_pay_${now}`,
      title: 'Пополнение баланса',
      message: `Зачислено ${totals.totalCredited.toFixed(0)} монет (${methodLabel}).`,
      timestamp: now,
    });
    refreshUserAchievementsAndXp(user, 50);
    saveAccountsStore();

    sendUserSnapshotHeader(res, user);
    res.json({
      user,
      payment: record,
      limit: evaluateHourlyDepositLimit(user.payments, 0),
    });
  });

  // Case Opening (1-5 cases)
  app.post('/api/cases/open', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Требуется авторизация' });
      return;
    }

    const caseId = String(req.body?.caseId || '');
    const count = Math.max(1, Math.min(5, Math.floor(Number(req.body?.count || 1))));
    const caseDef = CASES_CATALOG.find((c) => c.id === caseId);
    if (!caseDef) {
      res.status(404).json({ error: 'Кейс не найден' });
      return;
    }

    const totalCost = Math.round(caseDef.price * count * 100) / 100;
    if (user.balance < totalCost) {
      res.status(400).json({ error: 'Недостаточно средств на балансе' });
      return;
    }

    const { skins } = getCachedSkins();
    const skinsById = new Map(skins.map((s) => [s.id, s]));

    user.balance = Math.round((user.balance - totalCost) * 100) / 100;
    const wonItems: InventoryItem[] = [];
    for (let i = 0; i < count; i++) {
      wonItems.push(rollCaseItem(caseDef, skinsById, Math.random(), 'case'));
    }

    const wonValue = Math.round(wonItems.reduce((s, item) => s + item.price, 0) * 100) / 100;
    user.inventory.unshift(...wonItems);
    user.stats.casesOpened += count;
    user.monthlyProgress = Math.min(5000, user.monthlyProgress + Math.round(totalCost * 0.25));
    user.quests = applyQuestEvent(user.quests, 'case_open', count);
    user.history.unshift({
      id: `hist_case_${Date.now()}`,
      type: 'case',
      title: `${caseDef.name} (x${count})`,
      spent: totalCost,
      wonValue,
      success: wonValue >= totalCost,
      itemsWon: wonItems,
      timestamp: Date.now(),
    });
    refreshUserAchievementsAndXp(user, count * 60);

    for (const item of wonItems) {
      pushLiveDrop({
        id: `drop_${item.instanceId}`,
        userName: user.settings.streamerMode ? 'Стример' : user.name,
        userAvatar: user.avatar,
        skinId: item.skinId,
        weapon: item.weapon,
        skinName: item.skinName,
        wear: item.wear,
        statTrak: item.statTrak,
        rarity: item.rarity,
        price: item.price,
        imageUrl: item.imageUrl,
        accentColor: item.accentColor,
        secondaryColor: item.secondaryColor,
        category: item.category,
        source: 'case',
        timestamp: Date.now(),
      });
    }

    siteStats.casesOpened += count;
    saveAccountsStore();
    broadcastWs('stats:update', siteStats);

    sendUserSnapshotHeader(res, user);
    res.json({
      user,
      wonItems,
      leaderboard: buildLeaderboard(user),
    });
  });

  // Sell inventory items
  app.post('/api/inventory/sell', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Требуется авторизация' });
      return;
    }

    const instanceIds: string[] = Array.isArray(req.body?.instanceIds)
      ? req.body.instanceIds.map(String)
      : [];

    if (instanceIds.length === 0) {
      res.status(400).json({ error: 'Выберите предметы для продажи' });
      return;
    }

    const idSet = new Set(instanceIds);
    const toSell = user.inventory.filter((item) => idSet.has(item.instanceId));
    if (toSell.length === 0) {
      res.status(404).json({ error: 'Предметы не найдены' });
      return;
    }

    const credited = Math.round(toSell.reduce((sum, item) => sum + item.price, 0) * 100) / 100;
    user.inventory = user.inventory.filter((item) => !idSet.has(item.instanceId));
    user.balance = Math.round((user.balance + credited) * 100) / 100;
    saveAccountsStore();

    sendUserSnapshotHeader(res, user);
    res.json({ user, credited });
  });

  // Upgrader Spin (Classic + Mystic Mode)
  app.post('/api/upgrader/spin', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Требуется авторизация' });
      return;
    }

    const mode = req.body?.mode === 'mystic' ? 'mystic' : 'classic';
    const sourceInstanceId = req.body?.sourceInstanceId ? String(req.body.sourceInstanceId) : null;
    const balanceStake = Number(req.body?.balanceStake || 0);
    const targetSkinId = String(req.body?.targetSkinId || '');

    const { skins } = getCachedSkins();
    const targetSkin = mode === 'classic' ? skins.find((s) => s.id === targetSkinId) : null;
    if (mode === 'classic' && !targetSkin) {
      res.status(404).json({ error: 'Целевой скин не найден' });
      return;
    }

    let sourceItem: InventoryItem | null = null;
    let inputValue = 0;

    if (sourceInstanceId) {
      sourceItem = user.inventory.find((i) => i.instanceId === sourceInstanceId) ?? null;
      if (!sourceItem) {
        res.status(404).json({ error: 'Исходный скин не найден в инвентаре' });
        return;
      }
      inputValue = sourceItem.price;
    } else if (balanceStake > 0) {
      if (user.balance < balanceStake) {
        res.status(400).json({ error: 'Недостаточно средств на балансе' });
        return;
      }
      inputValue = balanceStake;
    } else {
      res.status(400).json({ error: 'Выберите скин или укажите ставку с баланса' });
      return;
    }

    const levelInfo = calculateLevelInfo(user.xp);

    if (sourceItem) {
      user.inventory = user.inventory.filter((i) => i.instanceId !== sourceItem!.instanceId);
    } else {
      user.balance = Math.round((user.balance - balanceStake) * 100) / 100;
    }

    user.stats.upgradesAttempted += 1;

    if (mode === 'mystic') {
      const mysticRes = resolveMysticUpgrade(inputValue, skins, levelInfo.upgradeLuckBonusPct);
      const wonItem = mysticRes.wonItem;
      user.inventory.unshift(wonItem);
      if (mysticRes.won) {
        user.stats.upgradesWon += 1;
        user.quests = applyQuestEvent(user.quests, 'upgrade_win', 1);
      }

      if (mysticRes.won || wonItem.price >= 1500) {
        pushLiveDrop({
          id: `drop_mystic_${wonItem.instanceId}`,
          userName: user.settings.streamerMode ? 'Стример' : user.name,
          userAvatar: user.avatar,
          skinId: wonItem.skinId,
          weapon: wonItem.weapon,
          skinName: wonItem.skinName,
          wear: wonItem.wear,
          statTrak: wonItem.statTrak,
          rarity: wonItem.rarity,
          price: wonItem.price,
          imageUrl: wonItem.imageUrl,
          accentColor: wonItem.accentColor,
          secondaryColor: wonItem.secondaryColor,
          category: wonItem.category,
          source: 'upgrade',
          timestamp: Date.now(),
        });
      }

      user.history.unshift({
        id: `hist_mystic_${Date.now()}`,
        type: 'upgrade',
        title: `Мистик апгрейд → ${wonItem.weapon} | ${wonItem.skinName}`,
        spent: inputValue,
        wonValue: wonItem.price,
        success: mysticRes.won,
        itemsWon: [wonItem],
        timestamp: Date.now(),
      });

      refreshUserAchievementsAndXp(user, mysticRes.won ? 120 : 50);
      siteStats.upgradesDone += 1;
      saveAccountsStore();
      broadcastWs('stats:update', siteStats);

      sendUserSnapshotHeader(res, user);
      res.json({
        user,
        mode: 'mystic',
        chancePct: mysticRes.chancePct,
        won: mysticRes.won,
        winningSectorEndDeg: 0,
        landedDeg: mysticRes.won ? 180 : 0,
        wonItem,
        leaderboard: buildLeaderboard(user),
      });
      return;
    }

    const guaranteedTarget = targetSkin!;
    const chancePct = calculateUpgradeChance(
      inputValue,
      guaranteedTarget.basePrice,
      levelInfo.upgradeLuckBonusPct
    );
    const rollPercent = Math.random() * 100;
    const resolution = resolveUpgradeRoll(chancePct, rollPercent);

    let wonItem: InventoryItem | null = null;

    if (resolution.won) {
      wonItem = createInventoryItem(guaranteedTarget, 'upgrade', {
        wear: 'FT',
        floatValue: 0.165,
        statTrak: false,
      });
      wonItem.price = guaranteedTarget.basePrice;
      user.inventory.unshift(wonItem);
      user.stats.upgradesWon += 1;
      user.quests = applyQuestEvent(user.quests, 'upgrade_win', 1);

      pushLiveDrop({
        id: `drop_upg_${wonItem.instanceId}`,
        userName: user.settings.streamerMode ? 'Стример' : user.name,
        userAvatar: user.avatar,
        skinId: wonItem.skinId,
        weapon: wonItem.weapon,
        skinName: wonItem.skinName,
        wear: wonItem.wear,
        statTrak: wonItem.statTrak,
        rarity: wonItem.rarity,
        price: wonItem.price,
        imageUrl: wonItem.imageUrl,
        accentColor: wonItem.accentColor,
        secondaryColor: wonItem.secondaryColor,
        category: wonItem.category,
        source: 'upgrade',
        timestamp: Date.now(),
      });
    } else if (levelInfo.cashbackPct > 0) {
      const cashback = Math.round(inputValue * (levelInfo.cashbackPct / 100) * 100) / 100;
      user.balance = Math.round((user.balance + cashback) * 100) / 100;
    }

    user.history.unshift({
      id: `hist_upg_${Date.now()}`,
      type: 'upgrade',
      title: `Апгрейд → ${guaranteedTarget.weapon} | ${guaranteedTarget.skinName} (${chancePct}%)`,
      spent: inputValue,
      wonValue: wonItem ? wonItem.price : 0,
      success: resolution.won,
      itemsWon: wonItem ? [wonItem] : [],
      timestamp: Date.now(),
    });

    refreshUserAchievementsAndXp(user, resolution.won ? 120 : 40);
    siteStats.upgradesDone += 1;
    saveAccountsStore();
    broadcastWs('stats:update', siteStats);

    sendUserSnapshotHeader(res, user);
    res.json({
      user,
      mode: 'classic',
      chancePct,
      won: resolution.won,
      winningSectorEndDeg: resolution.winningSectorEndDeg,
      landedDeg: resolution.landedDeg,
      wonItem,
      leaderboard: buildLeaderboard(user),
    });
  });

  // Trade-Up Contract Execution
  app.post('/api/contracts/execute', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Требуется авторизация' });
      return;
    }

    const instanceIds: string[] = Array.isArray(req.body?.instanceIds)
      ? req.body.instanceIds.map(String)
      : [];
    const mode = (req.body?.mode === 'native' || req.body?.mode === 'covert'
      ? req.body.mode
      : 'normal') as 'normal' | 'native' | 'covert';

    const idSet = new Set(instanceIds);
    const selected = user.inventory.filter((i) => idSet.has(i.instanceId));
    const { skins } = getCachedSkins();
    const outcome = calculateContractResult(selected, skins, mode);

    if (!outcome.valid || !outcome.resultItem) {
      res.status(400).json({ error: outcome.reason || 'Ошибка контракта' });
      return;
    }

    user.inventory = user.inventory.filter((i) => !idSet.has(i.instanceId));
    user.inventory.unshift(outcome.resultItem);
    user.stats.contractsRun += 1;
    user.quests = applyQuestEvent(user.quests, 'contract_run', 1);
    user.history.unshift({
      id: `hist_ctr_${Date.now()}`,
      type: 'contract',
      title: `Контракт (${selected.length} предм.)`,
      spent: outcome.totalInput,
      wonValue: outcome.resultItem.price,
      success: outcome.resultItem.price >= outcome.totalInput,
      itemsWon: [outcome.resultItem],
      timestamp: Date.now(),
    });
    refreshUserAchievementsAndXp(user, 90);

    pushLiveDrop({
      id: `drop_ctr_${outcome.resultItem.instanceId}`,
      userName: user.settings.streamerMode ? 'Стример' : user.name,
      userAvatar: user.avatar,
      skinId: outcome.resultItem.skinId,
      weapon: outcome.resultItem.weapon,
      skinName: outcome.resultItem.skinName,
      wear: outcome.resultItem.wear,
      statTrak: outcome.resultItem.statTrak,
      rarity: outcome.resultItem.rarity,
      price: outcome.resultItem.price,
      imageUrl: outcome.resultItem.imageUrl,
      accentColor: outcome.resultItem.accentColor,
      secondaryColor: outcome.resultItem.secondaryColor,
      category: outcome.resultItem.category,
      source: 'contract',
      timestamp: Date.now(),
    });
    saveAccountsStore();

    sendUserSnapshotHeader(res, user);
    res.json({
      user,
      resultItem: outcome.resultItem,
      totalInput: outcome.totalInput,
    });
  });

  // Daily Bonus
  app.post('/api/rewards/daily', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Требуется авторизация' });
      return;
    }

    const now = Date.now();
    const cooldownMs = 12 * 60 * 60 * 1000;
    if (now - user.lastDailyClaimAt < cooldownMs && user.lastDailyClaimAt > 0) {
      const hoursLeft = Math.ceil((cooldownMs - (now - user.lastDailyClaimAt)) / 3600000);
      res.status(400).json({ error: `Бонус уже получен. Следующий через ~${hoursLeft} ч.` });
      return;
    }

    const levelInfo = calculateLevelInfo(user.xp);
    user.dailyStreak = (user.dailyStreak % 7) + 1;
    user.lastDailyClaimAt = now;
    const baseReward = 150 + user.dailyStreak * 75;
    const finalReward = Math.round(baseReward * levelInfo.dailyMultiplier);

    user.balance = Math.round((user.balance + finalReward) * 100) / 100;
    user.notifications.unshift({
      id: `notif_daily_${now}`,
      title: `Ежедневный бонус (День ${user.dailyStreak})`,
      message: `Получено ${finalReward} монет (множитель уровня x${levelInfo.dailyMultiplier}).`,
      timestamp: now,
    });
    refreshUserAchievementsAndXp(user, 75);
    saveAccountsStore();

    sendUserSnapshotHeader(res, user);
    res.json({ user, reward: finalReward, streak: user.dailyStreak });
  });

  // Claim Quest Reward
  app.post('/api/rewards/quest-claim', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Требуется авторизация' });
      return;
    }
    const questId = String(req.body?.questId || '');
    const quest = user.quests.find((q) => q.id === questId);
    if (!quest) {
      res.status(404).json({ error: 'Квест не найден' });
      return;
    }
    if (quest.claimed) {
      res.status(400).json({ error: 'Награда уже получена' });
      return;
    }
    if (quest.progress < quest.target) {
      res.status(400).json({ error: 'Квест ещё не выполнен' });
      return;
    }

    quest.claimed = true;
    user.balance = Math.round((user.balance + quest.rewardCoins) * 100) / 100;
    refreshUserAchievementsAndXp(user, quest.rewardXp);
    saveAccountsStore();

    sendUserSnapshotHeader(res, user);
    res.json({ user, quest });
  });

  // Claim Monthly Container
  app.post('/api/rewards/monthly-claim', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Требуется авторизация' });
      return;
    }
    if (user.monthlyClaimed) {
      res.status(400).json({ error: 'Ежемесячный контейнер уже получен' });
      return;
    }
    if (user.monthlyProgress < 5000) {
      res.status(400).json({ error: 'Нужно набрать 5 000 прогресса для открытия контейнера' });
      return;
    }

    user.monthlyClaimed = true;
    const { skins } = getCachedSkins();
    const skinsById = new Map(skins.map((s) => [s.id, s]));
    const bonusItem = rollCaseItem(CASES_CATALOG[3], skinsById, Math.random(), 'bonus');
    user.inventory.unshift(bonusItem);
    refreshUserAchievementsAndXp(user, 250);
    saveAccountsStore();

    sendUserSnapshotHeader(res, user);
    res.json({ user, wonItem: bonusItem });
  });

  // Referrals
  app.post('/api/referrals/apply', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Требуется авторизация' });
      return;
    }
    const code = String(req.body?.code || '').trim().toUpperCase();
    if (!code || code.length < 4) {
      res.status(400).json({ error: 'Введите корректный реферальный код' });
      return;
    }
    if (code === user.referral.code) {
      res.status(400).json({ error: 'Нельзя активировать собственный код' });
      return;
    }
    if (user.referral.appliedRefCode) {
      res.status(400).json({ error: 'Вы уже активировали реферальный код' });
      return;
    }

    user.referral.appliedRefCode = code;
    user.referral.chickens += 2;
    user.balance = Math.round((user.balance + 250) * 100) / 100;
    refreshUserAchievementsAndXp(user, 60);
    saveAccountsStore();

    sendUserSnapshotHeader(res, user);
    res.json({ user, bonusCoins: 250 });
  });

  app.post('/api/referrals/harvest', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Требуется авторизация' });
      return;
    }
    if (user.referral.chickens < 3) {
      res.status(400).json({ error: 'Для обмена нужно минимум 3 курицы на ферме' });
      return;
    }

    user.referral.chickens -= 3;
    const { skins } = getCachedSkins();
    const eligible = skins.filter((s) => s.basePrice >= 200 && s.basePrice <= 1800);
    const picked = eligible[Math.floor(Math.random() * eligible.length)] ?? skins[0];
    const item = createInventoryItem(picked, 'referral');
    user.inventory.unshift(item);
    user.referral.totalEarnedCoins += Math.round(item.price);
    saveAccountsStore();

    sendUserSnapshotHeader(res, user);
    res.json({ user, wonItem: item });
  });

  // Social Achievement Share
  app.post('/api/achievements/share', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Требуется авторизация' });
      return;
    }
    const achievementId = String(req.body?.achievementId || '');
    const ach = user.achievements.find((a) => a.id === achievementId);
    if (!ach || !ach.unlocked) {
      res.status(400).json({ error: 'Достижение ещё не разблокировано' });
      return;
    }

    let bonusCoins = 0;
    if (!ach.shared) {
      ach.shared = true;
      bonusCoins = 100;
      user.balance = Math.round((user.balance + bonusCoins) * 100) / 100;
      user.quests = applyQuestEvent(user.quests, 'share_achievement', 1);
      refreshUserAchievementsAndXp(user, 50);
    }
    saveAccountsStore();

    sendUserSnapshotHeader(res, user);
    res.json({ user, bonusCoins });
  });

  // PvP Duels
  app.post('/api/duels/create', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Требуется авторизация' });
      return;
    }

    const caseIds: string[] = Array.isArray(req.body?.caseIds) ? req.body.caseIds.map(String) : [];
    const mode = req.body?.mode === '2v2' ? '2v2' : '1v1';
    if (caseIds.length === 0 || caseIds.length > 5) {
      res.status(400).json({ error: 'Выберите от 1 до 5 кейсов для дуэли' });
      return;
    }

    const cases = caseIds
      .map((id) => CASES_CATALOG.find((c) => c.id === id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
    if (cases.length !== caseIds.length) {
      res.status(400).json({ error: 'Указан неверный кейс' });
      return;
    }

    const levelInfo = calculateLevelInfo(user.xp);
    const rawCost = cases.reduce((s, c) => s + c.price, 0);
    const discountedCost = Math.round(rawCost * (1 - levelInfo.duelFeeDiscountPct / 100) * 100) / 100;

    if (user.balance < discountedCost) {
      res.status(400).json({ error: 'Недостаточно средств для создания дуэли' });
      return;
    }

    user.balance = Math.round((user.balance - discountedCost) * 100) / 100;
    user.stats.duelsPlayed += 1;
    user.quests = applyQuestEvent(user.quests, 'duel_play', 1);
    refreshUserAchievementsAndXp(user, 80);

    const room: DuelRoom = {
      id: `duel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      caseIds,
      totalCost: discountedCost,
      mode,
      status: 'waiting',
      currentRound: 0,
      participants: [
        {
          id: user.id,
          name: user.name,
          avatar: user.avatar,
          level: levelInfo.level,
          isBot: false,
          totalValue: 0,
          pulledItems: [],
        },
      ],
      createdAt: Date.now(),
    };

    duelRooms.set(room.id, room);
    saveAccountsStore();
    broadcastWs('duel:update', room);

    sendUserSnapshotHeader(res, user);
    res.json({ user, room });
  });

  app.post('/api/duels/join', async (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Требуется авторизация' });
      return;
    }

    const duelId = String(req.body?.duelId || '');
    let room = duelRooms.get(duelId);
    if (!room && isServerlessRuntime && duelId === 'duel_seed_1') {
      // Recreate seed duel if serverless cold-started right before join
      room = duelRooms.get('duel_seed_1');
    }
    if (!room || room.status !== 'waiting') {
      res.status(400).json({ error: 'Комната недоступна или уже началась' });
      return;
    }

    if (room.participants.some((p) => p.id === user.id)) {
      res.status(400).json({ error: 'Вы уже участвуете в этой дуэли' });
      return;
    }

    if (user.balance < room.totalCost) {
      res.status(400).json({ error: 'Недостаточно средств для входа в дуэль' });
      return;
    }

    const levelInfo = calculateLevelInfo(user.xp);
    user.balance = Math.round((user.balance - room.totalCost) * 100) / 100;
    user.stats.duelsPlayed += 1;
    user.quests = applyQuestEvent(user.quests, 'duel_play', 1);
    refreshUserAchievementsAndXp(user, 80);

    room.participants.push({
      id: user.id,
      name: user.name,
      avatar: user.avatar,
      level: levelInfo.level,
      isBot: false,
      totalValue: 0,
      pulledItems: [],
    });

    const maxPlayers = room.mode === '2v2' ? 4 : 2;
    if (room.participants.length >= maxPlayers) {
      if (isServerlessRuntime) {
        await runDuelMatch(room, true);
      } else {
        void runDuelMatch(room, false);
      }
    } else {
      broadcastWs('duel:update', room);
    }
    saveAccountsStore();

    sendUserSnapshotHeader(res, user);
    res.json({ user, room });
  });

  app.post('/api/duels/start-bot', async (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Требуется авторизация' });
      return;
    }

    const duelId = String(req.body?.duelId || '');
    const room = duelRooms.get(duelId);
    if (!room || room.status !== 'waiting') {
      res.status(400).json({ error: 'Комната недоступна' });
      return;
    }

    const maxPlayers = room.mode === '2v2' ? 4 : 2;
    const botNames = ['ShadowBot', 'PhoenixAI', 'ViperDuel'];
    let idx = 0;
    while (room.participants.length < maxPlayers) {
      room.participants.push({
        id: `bot_duel_${room.id}_${idx}`,
        name: botNames[idx % botNames.length],
        avatar: '/src/assets/images/operator_ct_profile_1795779351766.jpg',
        level: 15 + idx * 5,
        isBot: true,
        totalValue: 0,
        pulledItems: [],
      });
      idx += 1;
    }

    if (isServerlessRuntime) {
      await runDuelMatch(room, true);
    } else {
      void runDuelMatch(room, false);
    }

    sendUserSnapshotHeader(res, user);
    res.json({ user, room });
  });

  // Profile Settings & Verification
  app.patch('/api/profile/settings', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Требуется авторизация' });
      return;
    }

    const s = req.body || {};
    if (typeof s.tradeUrl === 'string') user.settings.tradeUrl = s.tradeUrl.slice(0, 200);
    if (s.steamPrivacy === 'private' || s.steamPrivacy === 'public') {
      user.settings.steamPrivacy = s.steamPrivacy;
    }
    if (typeof s.allowTournamentInvites === 'boolean') {
      user.settings.allowTournamentInvites = s.allowTournamentInvites;
    }
    if (typeof s.allowBattleInvites === 'boolean') {
      user.settings.allowBattleInvites = s.allowBattleInvites;
    }
    if (typeof s.streamerMode === 'boolean') {
      user.settings.streamerMode = s.streamerMode;
    }
    if (s.language === 'RU' || s.language === 'EN') {
      user.settings.language = s.language;
    }
    if (typeof s.soundEnabled === 'boolean') {
      user.settings.soundEnabled = s.soundEnabled;
    }
    if (typeof s.soundVolume === 'number') {
      user.settings.soundVolume = Math.max(0, Math.min(1, s.soundVolume));
    }
    if (typeof s.faceitNickname === 'string') {
      user.settings.faceitNickname = s.faceitNickname.slice(0, 40);
    }
    if (typeof s.premierAuthCode === 'string') {
      user.settings.premierAuthCode = s.premierAuthCode.slice(0, 40);
    }
    if (typeof s.premierMatchCode === 'string') {
      user.settings.premierMatchCode = s.premierMatchCode.slice(0, 60);
    }
    if (typeof s.verificationLevel === 'number') {
      user.settings.verificationLevel = Math.max(1, Math.min(4, Math.floor(s.verificationLevel)));
    }
    saveAccountsStore();

    sendUserSnapshotHeader(res, user);
    res.json({ user });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  return {
    app,
    usersById,
    sessions,
    chatMessages,
    siteStats,
    setBroadcaster: (fn) => {
      broadcastWs = fn;
    },
    verifyTokenUserId,
    issueTestLoginSession,
  };
}
