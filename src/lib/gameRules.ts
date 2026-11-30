import type {
  AchievementItem,
  CaseDefinition,
  InventoryItem,
  LevelInfo,
  PaymentRecord,
  QuestItem,
  RarityTier,
  SkinDefinition,
  WearCode,
} from '../types';

export const MAX_HOURLY_DEPOSIT = 10000;
export const ONE_HOUR_MS = 60 * 60 * 1000;

export const PROMO_CODES: Record<string, number> = {
  BROWNBEAR: 0.25,
  SKINBRO: 0.15,
  BONUS50: 0.5,
  CASER100: 0.25,
  STEAM2026: 0.2,
};

export const LEVEL_TITLES = [
  { minLevel: 1, title: 'Новичок', luck: 0, dailyMult: 1.0, cashback: 0, duelDiscount: 0 },
  { minLevel: 5, title: 'Серебро Элита', luck: 1.0, dailyMult: 1.15, cashback: 1, duelDiscount: 5 },
  { minLevel: 10, title: 'Голд Нова', luck: 2.0, dailyMult: 1.35, cashback: 2, duelDiscount: 10 },
  { minLevel: 18, title: 'Калаш', luck: 3.5, dailyMult: 1.6, cashback: 3, duelDiscount: 15 },
  { minLevel: 25, title: 'Беркут', luck: 5.0, dailyMult: 2.0, cashback: 4, duelDiscount: 20 },
  { minLevel: 35, title: 'Суприм', luck: 6.5, dailyMult: 2.5, cashback: 5, duelDiscount: 25 },
  { minLevel: 45, title: 'Глобал Элита', luck: 8.0, dailyMult: 3.0, cashback: 7, duelDiscount: 35 },
];

export function calculateLevelInfo(xp: number): LevelInfo {
  const safeXp = Math.max(0, Math.floor(xp));
  let level = 1;
  let remaining = safeXp;
  const xpRequiredFor = (lvl: number) => 200 + (lvl - 1) * 150;

  while (level < 50 && remaining >= xpRequiredFor(level)) {
    remaining -= xpRequiredFor(level);
    level += 1;
  }

  const needed = xpRequiredFor(level);
  const progressPct = level >= 50 ? 100 : Math.min(100, Math.round((remaining / needed) * 1000) / 10);

  let tier = LEVEL_TITLES[0];
  for (const t of LEVEL_TITLES) {
    if (level >= t.minLevel) tier = t;
  }

  return {
    level,
    title: tier.title,
    currentXp: safeXp,
    xpIntoLevel: remaining,
    xpForNextLevel: needed,
    progressPct,
    upgradeLuckBonusPct: tier.luck,
    dailyMultiplier: tier.dailyMult,
    cashbackPct: tier.cashback,
    duelFeeDiscountPct: tier.duelDiscount,
  };
}

export function calculateUpgradeChance(
  inputValue: number,
  targetValue: number,
  levelLuckBonusPct = 0
): number {
  if (inputValue <= 0 || targetValue <= 0) return 0;
  if (inputValue >= targetValue) return 80;
  const raw = (inputValue / targetValue) * 0.94 * 100 + levelLuckBonusPct;
  const clamped = Math.max(1, Math.min(80, raw));
  return Math.round(clamped * 100) / 100;
}

export function isDegInUpgradeWinZone(deg: number, chancePct: number): boolean {
  const safeChance = Math.max(0, Math.min(80, chancePct));
  if (safeChance <= 0) return false;
  const halfSpan = ((safeChance / 100) * 360) / 2;
  const norm = ((deg % 360) + 360) % 360;
  return norm >= 180 - halfSpan - 0.001 && norm <= 180 + halfSpan + 0.001;
}

export function resolveUpgradeRoll(
  chancePct: number,
  rollPercent: number // 0..100
): { won: boolean; winningSectorEndDeg: number; landedDeg: number } {
  const safeChance = Math.max(0, Math.min(80, chancePct));
  const sectorDeg = (safeChance / 100) * 360;
  const halfSpan = sectorDeg / 2;
  const winStartDeg = 180 - halfSpan;
  const winEndDeg = 180 + halfSpan;
  const clampedRoll = Math.max(0, Math.min(99.9999, rollPercent));
  const won = safeChance > 0 && clampedRoll < safeChance;

  const pad = Math.min(2.2, sectorDeg * 0.06);
  let landedDeg = 0;

  if (won) {
    const t = clampedRoll / safeChance;
    const usableSpan = Math.max(0.5, sectorDeg - pad * 2);
    landedDeg = winStartDeg + pad + t * usableSpan;
  } else {
    const lossSpan = 360 - sectorDeg;
    const t =
      safeChance >= 100
        ? 0.5
        : (clampedRoll - safeChance) / Math.max(0.0001, 100 - safeChance);
    const lossPad = Math.min(2.2, lossSpan * 0.06);
    const usableLoss = Math.max(1, lossSpan - lossPad * 2);
    landedDeg = (winEndDeg + lossPad + t * usableLoss) % 360;
  }

  return {
    won,
    winningSectorEndDeg: Math.round(winEndDeg * 100) / 100,
    landedDeg: Math.round(landedDeg * 100) / 100,
  };
}

/**
 * Computes the cumulative clockwise CSS rotation (degrees) for the Wheel of Fortune
 * so that `landedDeg` on the wheel (where 180° is bottom-centered win sector at idle)
 * lands dead-center beneath the fixed 12 o'clock top flapper (0°).
 */
export function computeFortuneWheelTargetRotation(
  currentWheelDeg: number,
  landedDeg: number,
  extraTurns: number = 5
): number {
  const normLanded = ((landedDeg % 360) + 360) % 360;
  const targetMod = (360 - normLanded) % 360;
  const currentMod = ((currentWheelDeg % 360) + 360) % 360;
  const deltaToTarget = (targetMod - currentMod + 360) % 360;
  const turnsDeg = Math.max(1, Math.floor(extraTurns)) * 360;
  return Math.round((currentWheelDeg + turnsDeg + deltaToTarget) * 100) / 100;
}

/**
 * Computes the cumulative clockwise CSS rotation (degrees) for the rotating Upgrader arrow pointer
 * around a stationary wheel (where 0° = 12 o'clock top, 180° = 6 o'clock bottom center of win arc)
 * so the pointer stops dead-center on `landedDeg`.
 */
export function computeArrowPointerTargetRotation(
  currentArrowDeg: number,
  landedDeg: number,
  extraTurns: number = 6
): number {
  const normLanded = ((landedDeg % 360) + 360) % 360;
  const currentMod = ((currentArrowDeg % 360) + 360) % 360;
  const deltaToTarget = (normLanded - currentMod + 360) % 360;
  const turnsDeg = Math.max(1, Math.floor(extraTurns)) * 360;
  return Math.round((currentArrowDeg + turnsDeg + deltaToTarget) * 100) / 100;
}

/**
 * Given a cumulative clockwise wheel rotation `wheelDeg`, returns which degree mark
 * on the unrotated wheel is currently positioned directly under the 12 o'clock flapper.
 */
export function getWheelPointAtTopFlapper(wheelDeg: number): number {
  const normWheel = ((wheelDeg % 360) + 360) % 360;
  return Math.round(((360 - normWheel) % 360) * 100) / 100;
}

export function evaluateHourlyDepositLimit(
  payments: PaymentRecord[],
  requestedAmount: number,
  nowMs: number = Date.now()
): {
  allowed: boolean;
  usedLastHour: number;
  remainingLastHour: number;
  nextResetInMinutes: number;
  reason?: string;
} {
  const windowStart = nowMs - ONE_HOUR_MS;
  const recent = payments.filter((p) => p.timestamp > windowStart);
  const usedLastHour = recent.reduce((acc, p) => acc + p.amount, 0);
  const remainingLastHour = Math.max(0, MAX_HOURLY_DEPOSIT - usedLastHour);

  let nextResetInMinutes = 0;
  if (recent.length > 0) {
    const oldest = Math.min(...recent.map((p) => p.timestamp));
    nextResetInMinutes = Math.max(1, Math.ceil((oldest + ONE_HOUR_MS - nowMs) / 60000));
  }

  if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
    return {
      allowed: false,
      usedLastHour,
      remainingLastHour,
      nextResetInMinutes,
      reason: 'Введите сумму пополнения больше 0',
    };
  }

  if (requestedAmount > remainingLastHour) {
    return {
      allowed: false,
      usedLastHour,
      remainingLastHour,
      nextResetInMinutes,
      reason: `Превышен лимит 10 000 монет в час. Доступно: ${remainingLastHour.toFixed(0)}`,
    };
  }

  return {
    allowed: true,
    usedLastHour,
    remainingLastHour,
    nextResetInMinutes,
  };
}

export function computeDepositTotals(
  baseAmount: number,
  methodBonusPct: number,
  promoCode?: string
): {
  baseAmount: number;
  promoBonusPct: number;
  methodBonusPct: number;
  bonusAmount: number;
  totalCredited: number;
  promoValid: boolean;
} {
  const cleanCode = (promoCode || '').trim().toUpperCase();
  const promoRate = cleanCode && PROMO_CODES[cleanCode] ? PROMO_CODES[cleanCode] : 0;
  const methodRate = Math.max(0, methodBonusPct) / 100;
  const bonusAmount = Math.round(baseAmount * (promoRate + methodRate) * 100) / 100;
  const totalCredited = Math.round((baseAmount + bonusAmount) * 100) / 100;

  return {
    baseAmount,
    promoBonusPct: Math.round(promoRate * 100),
    methodBonusPct,
    bonusAmount,
    totalCredited,
    promoValid: promoRate > 0,
  };
}

const WEAR_MULTIPLIERS: Record<WearCode, number> = {
  FN: 1.45,
  MW: 1.18,
  FT: 1.0,
  WW: 0.86,
  BS: 0.74,
};

export function rollWearAndFloat(randWear: number, randFloat: number): { wear: WearCode; floatValue: number } {
  if (randWear < 0.14) {
    return { wear: 'FN', floatValue: Math.round((0.005 + randFloat * 0.064) * 10000) / 10000 };
  }
  if (randWear < 0.36) {
    return { wear: 'MW', floatValue: Math.round((0.07 + randFloat * 0.079) * 10000) / 10000 };
  }
  if (randWear < 0.72) {
    return { wear: 'FT', floatValue: Math.round((0.15 + randFloat * 0.22) * 10000) / 10000 };
  }
  if (randWear < 0.9) {
    return { wear: 'WW', floatValue: Math.round((0.38 + randFloat * 0.069) * 10000) / 10000 };
  }
  return { wear: 'BS', floatValue: Math.round((0.45 + randFloat * 0.5) * 10000) / 10000 };
}

export function createInventoryItem(
  skin: SkinDefinition,
  source: InventoryItem['source'],
  options?: {
    wear?: WearCode;
    floatValue?: number;
    statTrak?: boolean;
    idSuffix?: string;
    nowMs?: number;
  }
): InventoryItem {
  const wearInfo =
    options?.wear && options?.floatValue !== undefined
      ? { wear: options.wear, floatValue: options.floatValue }
      : rollWearAndFloat(Math.random(), Math.random());

  const statTrak = options?.statTrak ?? Math.random() < 0.12;
  const wearMult = WEAR_MULTIPLIERS[wearInfo.wear];
  const stMult = statTrak ? 1.35 : 1.0;
  const price = Math.max(1, Math.round(skin.basePrice * wearMult * stMult * 100) / 100);

  return {
    instanceId: `item_${options?.nowMs ?? Date.now()}_${options?.idSuffix ?? Math.random().toString(36).slice(2, 8)}`,
    skinId: skin.id,
    weapon: skin.weapon,
    skinName: skin.skinName,
    marketHashName: skin.marketHashName,
    category: skin.category,
    rarity: skin.rarity,
    price,
    wear: wearInfo.wear,
    floatValue: wearInfo.floatValue,
    statTrak,
    imageUrl: skin.imageUrl,
    accentColor: skin.accentColor,
    secondaryColor: skin.secondaryColor,
    obtainedAt: options?.nowMs ?? Date.now(),
    source,
  };
}

// Expected wear multiplier: 0.14*1.45 + 0.22*1.18 + 0.36*1.0 + 0.18*0.86 + 0.10*0.74 = 1.0514
const EXPECTED_WEAR_MULT = 1.0514;

export function computeCaseExpectedValue(
  caseDef: CaseDefinition,
  skinsById: Map<string, SkinDefinition>
): number {
  const totalWeight = caseDef.drops.reduce((acc, d) => acc + d.weight, 0);
  if (totalWeight <= 0) return 0;

  let expected = 0;
  for (const drop of caseDef.drops) {
    const skin = skinsById.get(drop.skinId);
    if (!skin) continue;
    const stChance = drop.stChance ?? 0.12;
    const expectedStMult = 1 + stChance * 0.35;
    const avgItemPrice = Math.max(1, skin.basePrice * EXPECTED_WEAR_MULT * expectedStMult);
    expected += (drop.weight / totalWeight) * avgItemPrice;
  }
  return Math.round(expected * 100) / 100;
}

export function rollCaseItem(
  caseDef: CaseDefinition,
  skinsById: Map<string, SkinDefinition>,
  randRoll: number = Math.random(),
  source: InventoryItem['source'] = 'case'
): InventoryItem {
  const totalWeight = caseDef.drops.reduce((acc, d) => acc + d.weight, 0);
  let cursor = randRoll * totalWeight;
  let chosen = caseDef.drops[0];
  for (const drop of caseDef.drops) {
    cursor -= drop.weight;
    if (cursor <= 0) {
      chosen = drop;
      break;
    }
  }
  const skin = skinsById.get(chosen.skinId) ?? Array.from(skinsById.values())[0];
  const wearInfo = rollWearAndFloat(Math.random(), Math.random());
  const stChance = chosen.stChance ?? 0.12;
  return createInventoryItem(skin, source, {
    wear: wearInfo.wear,
    floatValue: wearInfo.floatValue,
    statTrak: Math.random() < stChance,
  });
}

export function calculateContractResult(
  inputItems: InventoryItem[],
  allSkins: SkinDefinition[],
  mode: 'normal' | 'native' | 'covert',
  randFactor: number = Math.random()
): { valid: boolean; reason?: string; resultItem?: InventoryItem; minOut: number; maxOut: number; totalInput: number } {
  if (inputItems.length < 3 || inputItems.length > 10) {
    return {
      valid: false,
      reason: 'Для контракта нужно выбрать от 3 до 10 предметов',
      minOut: 0,
      maxOut: 0,
      totalInput: 0,
    };
  }

  const totalInput = Math.round(inputItems.reduce((sum, item) => sum + item.price, 0) * 100) / 100;
  const minMult = mode === 'covert' ? 0.5 : mode === 'native' ? 0.4 : 0.3;
  const maxMult = mode === 'covert' ? 12 : mode === 'native' ? 6 : 10;
  const minOut = Math.round(totalInput * minMult * 100) / 100;
  const maxOut = Math.round(totalInput * maxMult * 100) / 100;

  // Weighted distribution favoring 0.7x - 2.2x with rare spike up to maxMult
  const multiplier =
    randFactor < 0.55
      ? minMult + (randFactor / 0.55) * (1.15 - minMult)
      : randFactor < 0.88
      ? 1.15 + ((randFactor - 0.55) / 0.33) * 1.35
      : 2.5 + ((randFactor - 0.88) / 0.12) * (maxMult - 2.5);

  const targetPrice = totalInput * multiplier;

  let pool = allSkins;
  if (mode === 'covert') {
    const covertPool = allSkins.filter((s) => s.rarity === 'covert' || s.rarity === 'gold');
    if (covertPool.length > 0) pool = covertPool;
  }

  // Pick skin closest to targetPrice
  const sorted = [...pool].sort(
    (a, b) => Math.abs(a.basePrice - targetPrice) - Math.abs(b.basePrice - targetPrice)
  );
  const topCandidates = sorted.slice(0, Math.min(4, sorted.length));
  const picked = topCandidates[Math.floor(Math.random() * topCandidates.length)];

  return {
    valid: true,
    minOut,
    maxOut,
    totalInput,
    resultItem: createInventoryItem(picked, 'contract'),
  };
}

export function applyQuestEvent(
  quests: QuestItem[],
  eventType: QuestItem['eventType'],
  delta: number = 1
): QuestItem[] {
  return quests.map((q) => {
    if (q.eventType !== eventType || q.claimed) return q;
    return {
      ...q,
      progress: Math.min(q.target, q.progress + delta),
    };
  });
}

export function syncAchievements(
  achievements: AchievementItem[],
  stats: {
    casesOpened: number;
    upgradesWon: number;
    duelsPlayed: number;
    inventoryCount: number;
    contractsRun: number;
  },
  nowMs: number = Date.now()
): { updated: AchievementItem[]; newlyUnlocked: AchievementItem[] } {
  const newlyUnlocked: AchievementItem[] = [];
  const updated = achievements.map((a) => {
    let current = a.progress;
    if (a.id === 'ach_first_case' || a.id === 'ach_case_master') current = stats.casesOpened;
    if (a.id === 'ach_upgrader_pro') current = stats.upgradesWon;
    if (a.id === 'ach_duel_champion') current = stats.duelsPlayed;
    if (a.id === 'ach_collector') current = stats.inventoryCount;
    if (a.id === 'ach_contract_smith') current = stats.contractsRun;

    const shouldUnlock = current >= a.target;
    if (shouldUnlock && !a.unlocked) {
      const unlockedObj: AchievementItem = {
        ...a,
        progress: a.target,
        unlocked: true,
        unlockedAt: nowMs,
      };
      newlyUnlocked.push(unlockedObj);
      return unlockedObj;
    }
    return {
      ...a,
      progress: Math.min(a.target, current),
    };
  });

  return { updated, newlyUnlocked };
}

export const WEAR_LABELS_RU: Record<WearCode, string> = {
  FN: 'ПЗ',
  MW: 'НП',
  FT: 'ППИ',
  WW: 'ПН',
  BS: 'ЗБ',
};

export const WEAR_FULL_LABELS_RU: Record<WearCode, string> = {
  FN: 'Прямо с завода',
  MW: 'Немного поношенное',
  FT: 'После полевых испытаний',
  WW: 'Поношенное',
  BS: 'Закалённое в боях',
};

export function formatWearRu(wear: WearCode | string): string {
  return WEAR_LABELS_RU[wear as WearCode] ?? String(wear);
}

export interface MysticResolution {
  won: boolean;
  chancePct: number;
  wonItem: InventoryItem;
  minPayout: number;
  maxPayout: number;
}

/**
 * Resolves a Mystic ("Мистик") Upgrader roll:
 * - Green Win (~42%-48%): awards a skin strictly worth [1.05x .. 2.00x] of `inputValue` (e.g. 20,000 -> 21,000..40,000).
 * - Red Loss: awards a salvage skin worth [0.50x .. 0.85x] of `inputValue` (e.g. 20,000 -> 10,000..17,000).
 */
export function resolveMysticUpgrade(
  inputValue: number,
  skins: SkinDefinition[],
  levelLuckBonusPct = 0,
  rollWinPct: number = Math.random() * 100,
  rollItemRand: number = Math.random()
): MysticResolution {
  const safeInput = Math.max(1, Math.round(inputValue * 100) / 100);
  const chancePct = Math.round(Math.min(48, 42 + levelLuckBonusPct * 0.5) * 100) / 100;
  const won = rollWinPct < chancePct;

  const minPayout = won
    ? Math.ceil(safeInput * 1.05)
    : Math.max(1, Math.floor(safeInput * 0.50));
  const maxPayout = won
    ? Math.max(minPayout + 1, Math.floor(safeInput * 2.00))
    : Math.max(minPayout + 1, Math.floor(safeInput * 0.85));

  const safeRand = Math.max(0, Math.min(0.999999, rollItemRand));
  const inBandSkins = skins.filter(
    (s) => s.basePrice >= minPayout && s.basePrice <= maxPayout
  );

  let chosenSkin: SkinDefinition;
  let finalPrice: number;

  if (inBandSkins.length > 0) {
    const sorted = [...inBandSkins].sort((a, b) => a.basePrice - b.basePrice);
    chosenSkin = sorted[Math.floor(safeRand * sorted.length)];
    finalPrice = Math.min(maxPayout, Math.max(minPayout, chosenSkin.basePrice));
  } else {
    // Pick natural target inside [minPayout, maxPayout] and pair with closest visual skin
    const targetPrice = Math.round(minPayout + safeRand * (maxPayout - minPayout));
    const sortedNearest = [...skins].sort(
      (a, b) => Math.abs(a.basePrice - targetPrice) - Math.abs(b.basePrice - targetPrice)
    );
    const pool = sortedNearest.slice(0, Math.min(4, sortedNearest.length));
    chosenSkin = pool[Math.floor(safeRand * pool.length)] ?? skins[0];
    finalPrice = Math.min(maxPayout, Math.max(minPayout, targetPrice));
  }

  const wearRoll = won ? 0.1 + safeRand * 0.25 : 0.45 + safeRand * 0.45;
  const wearInfo = rollWearAndFloat(wearRoll, safeRand);
  const wonItem = createInventoryItem(chosenSkin, 'upgrade', {
    wear: wearInfo.wear,
    floatValue: wearInfo.floatValue,
    statTrak: won ? safeRand < 0.16 : false,
  });
  wonItem.price = Math.round(finalPrice * 100) / 100;

  return {
    won,
    chancePct,
    wonItem,
    minPayout,
    maxPayout,
  };
}

/**
 * Builds the skin strip for the right-panel Mystic mini-roulette so `wonItem`
 * sits dead-center at `landedIdx`.
 */
export function buildMysticRouletteStrip(
  skins: SkinDefinition[],
  wonItem: InventoryItem,
  won: boolean,
  inputValue: number,
  stripLen = 36,
  landedIdx = 28
): SkinDefinition[] {
  const safeInput = Math.max(1, inputValue);
  const lowBand = won ? safeInput * 0.95 : safeInput * 0.45;
  const highBand = won ? safeInput * 2.15 : safeInput * 0.92;

  const plausiblePool = skins.filter((s) => s.basePrice >= lowBand && s.basePrice <= highBand);
  const fallbackPool =
    plausiblePool.length >= 6
      ? plausiblePool
      : [...skins]
          .sort((a, b) => Math.abs(a.basePrice - wonItem.price) - Math.abs(b.basePrice - wonItem.price))
          .slice(0, Math.min(12, skins.length));

  const landedCard: SkinDefinition = {
    id: wonItem.skinId,
    weapon: wonItem.weapon,
    skinName: wonItem.skinName,
    marketHashName: wonItem.marketHashName,
    category: wonItem.category,
    rarity: wonItem.rarity,
    basePrice: wonItem.price,
    usdPrice: Math.round((wonItem.price / 90) * 100) / 100,
    imageUrl: wonItem.imageUrl,
    accentColor: wonItem.accentColor,
    secondaryColor: wonItem.secondaryColor,
    collection: 'Мистик',
  };

  const strip: SkinDefinition[] = [];
  for (let i = 0; i < stripLen; i++) {
    if (i === landedIdx) {
      strip.push(landedCard);
    } else {
      const picked =
        fallbackPool[Math.floor(Math.random() * fallbackPool.length)] ??
        skins[Math.floor(Math.random() * skins.length)] ??
        landedCard;
      strip.push(picked);
    }
  }
  return strip;
}

export const RARITY_META: Record<
  RarityTier,
  { label: string; color: string; bgGlow: string; border: string }
> = {
  consumer: { label: 'Ширпотреб', color: '#b0c3d9', bgGlow: 'rgba(176,195,217,0.18)', border: '#64748b' },
  industrial: { label: 'Промышленное', color: '#5e98d9', bgGlow: 'rgba(94,152,217,0.2)', border: '#5e98d9' },
  milspec: { label: 'Армейское', color: '#4b69ff', bgGlow: 'rgba(75,105,255,0.24)', border: '#4b69ff' },
  restricted: { label: 'Запрещённое', color: '#8847ff', bgGlow: 'rgba(136,71,255,0.25)', border: '#8847ff' },
  classified: { label: 'Засекреченное', color: '#d32ce6', bgGlow: 'rgba(211,44,230,0.25)', border: '#d32ce6' },
  covert: { label: 'Тайное', color: '#eb4b4b', bgGlow: 'rgba(235,75,75,0.28)', border: '#eb4b4b' },
  gold: { label: 'Редкое (★)', color: '#e4ae39', bgGlow: 'rgba(228,174,57,0.3)', border: '#e4ae39' },
};

const RARE_TIERS: ReadonlySet<RarityTier> = new Set(['restricted', 'classified', 'covert', 'gold']);

export function isRareSkinRarity(rarity: RarityTier): boolean {
  return RARE_TIERS.has(rarity);
}

export function shouldTriggerConfettiForCaseDrop(items: ReadonlyArray<{ rarity: RarityTier }>): boolean {
  return items.some((item) => isRareSkinRarity(item.rarity));
}

export const CSGO_REEL_DURATION_MS = 7200;

/**
 * CS:GO-authentic case roulette deceleration curve:
 * fast initial blur, smooth mid-roll slowdown, and agonizingly slow final crawl.
 */
export function computeCaseReelProgress(
  elapsedMs: number,
  durationMs: number = CSGO_REEL_DURATION_MS
): number {
  if (durationMs <= 0) return 1;
  const t = Math.max(0, Math.min(1, elapsedMs / durationMs));
  return 1 - Math.pow(1 - t, 2.85);
}

/**
 * Row distribution for simultaneous multi-case opening (1..5 lanes):
 * 1 -> [1], 2 -> [2], 3 -> [2, 1], 4 -> [2, 2], 5 -> [3, 2]
 */
export function getCaseReelRowSplit(count: number): number[] {
  const n = Math.max(1, Math.min(5, Math.floor(count)));
  if (n === 1) return [1];
  if (n === 2) return [2];
  if (n === 3) return [2, 1];
  if (n === 4) return [2, 2];
  return [3, 2];
}
