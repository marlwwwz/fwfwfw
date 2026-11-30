export type RarityTier =
  | 'consumer'
  | 'industrial'
  | 'milspec'
  | 'restricted'
  | 'classified'
  | 'covert'
  | 'gold';

export type WearCode = 'FN' | 'MW' | 'FT' | 'WW' | 'BS';

export type WeaponCategory =
  | 'knife'
  | 'gloves'
  | 'rifle'
  | 'sniper'
  | 'pistol'
  | 'smg'
  | 'shotgun';

export interface SkinDefinition {
  id: string;
  weapon: string;
  skinName: string;
  marketHashName: string;
  category: WeaponCategory;
  rarity: RarityTier;
  basePrice: number; // in BroCoins (1 BroCoin = ~1 RUB / virtual unit)
  usdPrice: number;
  imageUrl: string;
  accentColor: string;
  secondaryColor: string;
  collection: string;
}

export interface InventoryItem {
  instanceId: string;
  skinId: string;
  weapon: string;
  skinName: string;
  marketHashName: string;
  category: WeaponCategory;
  rarity: RarityTier;
  price: number;
  wear: WearCode;
  floatValue: number;
  statTrak: boolean;
  imageUrl: string;
  accentColor: string;
  secondaryColor: string;
  obtainedAt: number;
  source: 'case' | 'upgrade' | 'contract' | 'duel' | 'referral' | 'bonus';
}

export interface CaseDropEntry {
  skinId: string;
  weight: number; // relative drop weight
  fnChance?: number;
  stChance?: number;
}

export type CaseVisualTheme =
  | 'obsidian'
  | 'emerald'
  | 'sapphire'
  | 'amethyst'
  | 'desert'
  | 'crimson'
  | 'gold';

export interface CaseDefinition {
  id: string;
  name: string;
  collection: string;
  price: number;
  tag: 'new' | 'popular' | 'vip' | 'free';
  boxColor: string;
  emblemColor: string;
  emblemLabel: string;
  visualTheme?: CaseVisualTheme;
  drops: CaseDropEntry[];
}

export interface LiveDropEvent {
  id: string;
  userName: string;
  userAvatar: string;
  skinId: string;
  weapon: string;
  skinName: string;
  wear: WearCode;
  statTrak: boolean;
  rarity: RarityTier;
  price: number;
  imageUrl: string;
  accentColor: string;
  secondaryColor: string;
  category: WeaponCategory;
  source: 'case' | 'upgrade' | 'contract' | 'duel';
  timestamp: number;
}

export interface HistoryEntry {
  id: string;
  type: 'case' | 'upgrade' | 'contract' | 'duel';
  title: string;
  spent: number;
  wonValue: number;
  success: boolean;
  itemsWon: InventoryItem[];
  timestamp: number;
}

export interface PaymentRecord {
  id: string;
  methodId: string;
  methodLabel: string;
  amount: number; // base coins counted toward 10k/hr limit
  bonusAmount: number; // promo + payment method bonus
  totalCredited: number;
  currency: string;
  promoCode?: string;
  status: 'Оплачен';
  timestamp: number;
}

export interface QuestItem {
  id: string;
  title: string;
  description: string;
  eventType: 'case_open' | 'upgrade_win' | 'contract_run' | 'duel_play' | 'share_achievement' | 'deposit';
  target: number;
  progress: number;
  rewardCoins: number;
  rewardXp: number;
  claimed: boolean;
}

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  category: 'cases' | 'upgrader' | 'pvp' | 'collector';
  target: number;
  progress: number;
  unlocked: boolean;
  unlockedAt?: number;
  shared: boolean;
  rewardXp: number;
  badgeColor: string;
}

export interface DuelParticipant {
  id: string;
  name: string;
  avatar: string;
  level: number;
  isBot: boolean;
  totalValue: number;
  pulledItems: InventoryItem[];
}

export interface DuelRoom {
  id: string;
  caseIds: string[];
  totalCost: number;
  mode: '1v1' | '2v2';
  status: 'waiting' | 'active' | 'finished';
  currentRound: number;
  participants: DuelParticipant[];
  winnerId?: string;
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  userAvatar: string;
  userLevel: number;
  text: string;
  sharedDrop?: {
    weapon: string;
    skinName: string;
    price: number;
    rarity: RarityTier;
  };
  timestamp: number;
}

export interface UserNotification {
  id: string;
  title: string;
  message: string;
  timestamp: number;
}

export interface UserSettings {
  tradeUrl: string;
  steamPrivacy: 'private' | 'public';
  allowTournamentInvites: boolean;
  allowBattleInvites: boolean;
  streamerMode: boolean;
  language: 'RU' | 'EN';
  soundEnabled: boolean;
  soundVolume: number;
  faceitNickname: string;
  premierAuthCode: string;
  premierMatchCode: string;
  verificationLevel: number;
}

export interface ReferralState {
  code: string;
  invitedCount: number;
  chickens: number;
  eggs: number;
  totalEarnedCoins: number;
  appliedRefCode: string | null;
}

export interface UserProfile {
  id: string;
  steamId: string;
  name: string;
  avatar: string;
  authMode: 'steam' | 'demo';
  balance: number;
  chickensCurrency: number;
  xp: number;
  daysJoined: number;
  stats: {
    casesOpened: number;
    contractsRun: number;
    recolored: number;
    duelsPlayed: number;
    matchesPlayed: number;
    withdrawn: number;
    upgradesAttempted: number;
    upgradesWon: number;
  };
  dailyStreak: number;
  lastDailyClaimAt: number;
  monthlyProgress: number;
  monthlyClaimed: boolean;
  weeklyXp: number;
  inventory: InventoryItem[];
  history: HistoryEntry[];
  payments: PaymentRecord[];
  notifications: UserNotification[];
  quests: QuestItem[];
  achievements: AchievementItem[];
  referral: ReferralState;
  settings: UserSettings;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  avatar: string;
  level: number;
  casesOpened: number;
  totalVolume: number;
  bestDropName: string;
  bestDropValue: number;
  prizeCoins: number;
}

export interface SiteStats {
  registeredUsers: number;
  casesOpened: number;
  matchesPlayed: number;
  recolored: number;
  upgradesDone: number;
  playersOnline: number;
}

export interface LevelInfo {
  level: number;
  title: string;
  currentXp: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  progressPct: number;
  upgradeLuckBonusPct: number;
  dailyMultiplier: number;
  cashbackPct: number;
  duelFeeDiscountPct: number;
}

export type AppView =
  | 'home'
  | 'cases'
  | 'upgrader'
  | 'contracts'
  | 'profile';
