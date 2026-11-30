import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMysticRouletteStrip,
  calculateContractResult,
  calculateLevelInfo,
  calculateUpgradeChance,
  computeArrowPointerTargetRotation,
  computeCaseExpectedValue,
  computeCaseReelProgress,
  computeDepositTotals,
  computeFortuneWheelTargetRotation,
  createInventoryItem,
  evaluateHourlyDepositLimit,
  formatWearRu,
  getCaseReelRowSplit,
  getWheelPointAtTopFlapper,
  isDegInUpgradeWinZone,
  isRareSkinRarity,
  MAX_HOURLY_DEPOSIT,
  ONE_HOUR_MS,
  resolveMysticUpgrade,
  resolveUpgradeRoll,
  shouldTriggerConfettiForCaseDrop,
  syncAchievements,
} from './gameRules';
import { BASE_SKINS, CASES_CATALOG } from '../data/skinsData';
import { buildAppPath, parseAppRoute } from './routes';
import type { AchievementItem, PaymentRecord, SkinDefinition } from '../types';

const SAMPLE_SKINS: SkinDefinition[] = [
  {
    id: 'ak_slate',
    weapon: 'AK-47',
    skinName: 'Slate',
    marketHashName: 'AK-47 | Slate (Field-Tested)',
    category: 'rifle',
    rarity: 'restricted',
    basePrice: 350,
    usdPrice: 3.8,
    imageUrl: '',
    accentColor: '#334155',
    secondaryColor: '#0f172a',
    collection: 'Snakebite',
  },
  {
    id: 'awp_asiimov',
    weapon: 'AWP',
    skinName: 'Asiimov',
    marketHashName: 'AWP | Asiimov (Field-Tested)',
    category: 'sniper',
    rarity: 'covert',
    basePrice: 12000,
    usdPrice: 130,
    imageUrl: '',
    accentColor: '#f97316',
    secondaryColor: '#f8fafc',
    collection: 'Phoenix',
  },
  {
    id: 'karambit_doppler',
    weapon: 'Karambit',
    skinName: 'Doppler Black Pearl',
    marketHashName: '★ Karambit | Doppler (Factory New)',
    category: 'knife',
    rarity: 'gold',
    basePrice: 95000,
    usdPrice: 1050,
    imageUrl: '',
    accentColor: '#6d28d9',
    secondaryColor: '#1e1b4b',
    collection: 'Chroma',
  },
];

test('calculateUpgradeChance respects house edge, clamps 1%-80%, and adds level luck bonus', () => {
  assert.equal(calculateUpgradeChance(0, 1000), 0);
  assert.equal(calculateUpgradeChance(500, 1000, 0), 47);
  assert.equal(calculateUpgradeChance(500, 1000, 3), 50);
  assert.equal(calculateUpgradeChance(1, 50000, 0), 1);
  assert.equal(calculateUpgradeChance(950, 1000, 5), 80);
});

test('resolveUpgradeRoll accurately places needle inside/outside bottom-centered symmetric sector', () => {
  const win = resolveUpgradeRoll(50, 25);
  assert.equal(win.won, true);
  assert.equal(win.winningSectorEndDeg, 270);
  assert.equal(isDegInUpgradeWinZone(win.landedDeg, 50), true);

  const loss = resolveUpgradeRoll(50, 75);
  assert.equal(loss.won, false);
  assert.equal(isDegInUpgradeWinZone(loss.landedDeg, 50), false);

  for (const chance of [10, 25, 42.91, 80]) {
    const w = resolveUpgradeRoll(chance, chance * 0.5);
    assert.equal(w.won, true);
    assert.equal(isDegInUpgradeWinZone(w.landedDeg, chance), true);

    const l = resolveUpgradeRoll(chance, chance + (100 - chance) * 0.5);
    assert.equal(l.won, false);
    assert.equal(isDegInUpgradeWinZone(l.landedDeg, chance), false);
  }
});

test('computeFortuneWheelTargetRotation lands wheel sector accurately under top 12-oclock flapper across sequential spins', () => {
  let wheelDeg = 0;
  for (const [chance, roll] of [
    [15, 5],
    [15, 70],
    [47.5, 46.9],
    [47.5, 48.2],
    [80, 12],
    [80, 95],
  ] as const) {
    const res = resolveUpgradeRoll(chance, roll);
    const nextDeg = computeFortuneWheelTargetRotation(wheelDeg, res.landedDeg, 6);
    assert.ok(nextDeg - wheelDeg >= 2160, 'wheel must rotate forward at least 6 full spins');
    const pointAtTop = getWheelPointAtTopFlapper(nextDeg);
    assert.ok(Math.abs(pointAtTop - res.landedDeg) < 0.05);
    assert.equal(isDegInUpgradeWinZone(pointAtTop, chance), res.won);
    wheelDeg = nextDeg;
  }
});

test('computeArrowPointerTargetRotation lands rotating arrow accurately at landedDeg on stationary wheel', () => {
  let arrowDeg = 180; // Starts at 6 o'clock (0% bottom center)
  for (const [chance, roll] of [
    [15, 5],
    [15, 70],
    [50, 25],
    [50, 82],
    [75, 40],
    [75, 92],
  ] as const) {
    const res = resolveUpgradeRoll(chance, roll);
    const nextDeg = computeArrowPointerTargetRotation(arrowDeg, res.landedDeg, 6);
    assert.ok(nextDeg - arrowDeg >= 2160, 'arrow must rotate forward at least 6 full turns');
    const landedMod = ((nextDeg % 360) + 360) % 360;
    assert.ok(Math.abs(landedMod - res.landedDeg) < 0.05);
    assert.equal(isDegInUpgradeWinZone(landedMod, chance), res.won);
    arrowDeg = nextDeg;
  }
});

test('evaluateHourlyDepositLimit enforces 10,000 coins per rolling hour', () => {
  const now = 1_700_000_000_000;
  const payments: PaymentRecord[] = [
    {
      id: 'p1',
      methodId: 'sbp1',
      methodLabel: 'СБП #1',
      amount: 5000,
      bonusAmount: 0,
      totalCredited: 5000,
      currency: 'RUB',
      status: 'Оплачен',
      timestamp: now - 10 * 60 * 1000, // 10 mins ago
    },
    {
      id: 'p2',
      methodId: 'sbp1',
      methodLabel: 'СБП #1',
      amount: 5000,
      bonusAmount: 0,
      totalCredited: 5000,
      currency: 'RUB',
      status: 'Оплачен',
      timestamp: now - ONE_HOUR_MS - 5000, // over 1 hour ago, should be excluded
    },
  ];

  const ok = evaluateHourlyDepositLimit(payments, 5000, now);
  assert.equal(ok.allowed, true);
  assert.equal(ok.usedLastHour, 5000);
  assert.equal(ok.remainingLastHour, MAX_HOURLY_DEPOSIT - 5000);

  const over = evaluateHourlyDepositLimit(payments, 5001, now);
  assert.equal(over.allowed, false);
  assert.equal(over.remainingLastHour, 5000);
});

test('computeDepositTotals keeps promo and method bonuses outside base amount', () => {
  const res = computeDepositTotals(1000, 5, 'SKINBRO'); // +5% method + 15% promo = +20%
  assert.equal(res.promoValid, true);
  assert.equal(res.bonusAmount, 200);
  assert.equal(res.totalCredited, 1200);

  const bear = computeDepositTotals(1000, 5, 'BROWNBEAR'); // +5% method + 25% promo = +30%
  assert.equal(bear.promoValid, true);
  assert.equal(bear.bonusAmount, 300);
  assert.equal(bear.totalCredited, 1300);
});

test('calculateLevelInfo computes progressive levels and perks', () => {
  const lvl1 = calculateLevelInfo(0);
  assert.equal(lvl1.level, 1);
  assert.equal(lvl1.title, 'Новичок');

  const lvl10 = calculateLevelInfo(9000);
  assert.ok(lvl10.level >= 10);
  assert.ok(lvl10.upgradeLuckBonusPct >= 2);
  assert.ok(lvl10.dailyMultiplier >= 1.35);
});

test('calculateContractResult validates 3-10 items and produces a result item', () => {
  const twoItems = [
    createInventoryItem(SAMPLE_SKINS[0], 'case'),
    createInventoryItem(SAMPLE_SKINS[0], 'case'),
  ];
  const invalid = calculateContractResult(twoItems, SAMPLE_SKINS, 'normal', 0.5);
  assert.equal(invalid.valid, false);

  const threeItems = [
    createInventoryItem(SAMPLE_SKINS[0], 'case', { wear: 'FT', floatValue: 0.2, statTrak: false }),
    createInventoryItem(SAMPLE_SKINS[0], 'case', { wear: 'FT', floatValue: 0.2, statTrak: false }),
    createInventoryItem(SAMPLE_SKINS[0], 'case', { wear: 'FT', floatValue: 0.2, statTrak: false }),
  ];
  const valid = calculateContractResult(threeItems, SAMPLE_SKINS, 'normal', 0.6);
  assert.equal(valid.valid, true);
  assert.ok(valid.resultItem);
  assert.equal(valid.totalInput, 1050);
});

test('syncAchievements unlocks matching achievements when thresholds reached', () => {
  const base: AchievementItem[] = [
    {
      id: 'ach_first_case',
      title: 'Первый кейс',
      description: 'Откройте 1 кейс',
      category: 'cases',
      target: 1,
      progress: 0,
      unlocked: false,
      shared: false,
      rewardXp: 150,
      badgeColor: '#2ea066',
    },
  ];
  const { updated, newlyUnlocked } = syncAchievements(
    base,
    { casesOpened: 1, upgradesWon: 0, duelsPlayed: 0, inventoryCount: 1, contractsRun: 0 },
    1000
  );
  assert.equal(updated[0].unlocked, true);
  assert.equal(newlyUnlocked.length, 1);
});

test('isRareSkinRarity and shouldTriggerConfettiForCaseDrop detect rare skins accurately', () => {
  assert.equal(isRareSkinRarity('consumer'), false);
  assert.equal(isRareSkinRarity('industrial'), false);
  assert.equal(isRareSkinRarity('milspec'), false);
  assert.equal(isRareSkinRarity('restricted'), true);
  assert.equal(isRareSkinRarity('classified'), true);
  assert.equal(isRareSkinRarity('covert'), true);
  assert.equal(isRareSkinRarity('gold'), true);

  assert.equal(shouldTriggerConfettiForCaseDrop([{ rarity: 'milspec' }, { rarity: 'industrial' }]), false);
  assert.equal(shouldTriggerConfettiForCaseDrop([{ rarity: 'milspec' }, { rarity: 'covert' }]), true);
});

test('computeCaseReelProgress decelerates smoothly from 0 to 1 and getCaseReelRowSplit formats 1-5 lanes', () => {
  assert.equal(computeCaseReelProgress(0, 7200), 0);
  assert.equal(computeCaseReelProgress(7200, 7200), 1);
  assert.equal(computeCaseReelProgress(9000, 7200), 1);

  const p25 = computeCaseReelProgress(1800, 7200);
  const p50 = computeCaseReelProgress(3600, 7200);
  const p75 = computeCaseReelProgress(5400, 7200);
  assert.ok(p25 > 0.5 && p25 < 0.65);
  assert.ok(p50 > 0.8 && p50 < 0.9);
  assert.ok(p75 > 0.96 && p75 < 0.99);
  // Monotonically decelerating increments
  assert.ok(p25 - 0 > p50 - p25 && p50 - p25 > p75 - p50 && p75 - p50 > 1 - p75);

  assert.deepEqual(getCaseReelRowSplit(1), [1]);
  assert.deepEqual(getCaseReelRowSplit(2), [2]);
  assert.deepEqual(getCaseReelRowSplit(3), [2, 1]);
  assert.deepEqual(getCaseReelRowSplit(4), [2, 2]);
  assert.deepEqual(getCaseReelRowSplit(5), [3, 2]);
});

test('all 54 cases have rich drop pools (>=15 items), valid skin references, and realistic non-inflated RTP', () => {
  const skinsById = new Map(BASE_SKINS.map((s) => [s.id, s]));
  assert.ok(CASES_CATALOG.length >= 50, `Expected >=50 cases, got ${CASES_CATALOG.length}`);

  for (const c of CASES_CATALOG) {
    assert.ok(c.drops.length >= 15, `Case ${c.id} should have >=15 items, got ${c.drops.length}`);
    for (const d of c.drops) {
      assert.ok(skinsById.has(d.skinId), `Case ${c.id} references unknown skin ${d.skinId}`);
      assert.ok(d.weight > 0, `Case ${c.id} drop ${d.skinId} must have positive weight`);
    }
    const ev = computeCaseExpectedValue(c, skinsById);
    const rtp = ev / c.price;
    assert.ok(
      rtp >= 0.5 && rtp <= 0.94,
      `Case ${c.id} (${c.price} coins) has out-of-bounds RTP ${rtp.toFixed(3)} (EV=${ev.toFixed(2)})`
    );

    // Ensure rarest drop has genuinely low chase probability (<= 2.5%)
    const totalWeight = c.drops.reduce((s, d) => s + d.weight, 0);
    const rarestChance = (c.drops[0].weight / totalWeight) * 100;
    assert.ok(
      rarestChance <= 2.5,
      `Case ${c.id} top drop probability ${rarestChance.toFixed(2)}% should be <= 2.5%`
    );
  }
});

test('parseAppRoute and buildAppPath map every dedicated section URL cleanly', () => {
  assert.deepEqual(parseAppRoute('/'), { view: 'home', selectedCaseId: null, profileTab: 'inventory' });
  assert.deepEqual(parseAppRoute('/cases'), { view: 'cases', selectedCaseId: null, profileTab: 'inventory' });
  assert.deepEqual(parseAppRoute('/cases/dead_hand_recruit'), {
    view: 'cases',
    selectedCaseId: 'dead_hand_recruit',
    profileTab: 'inventory',
  });
  assert.deepEqual(parseAppRoute('/upgrader'), { view: 'upgrader', selectedCaseId: null, profileTab: 'inventory' });
  assert.deepEqual(parseAppRoute('/contracts'), { view: 'contracts', selectedCaseId: null, profileTab: 'inventory' });
  assert.deepEqual(parseAppRoute('/inventory'), { view: 'profile', selectedCaseId: null, profileTab: 'inventory' });
  assert.deepEqual(parseAppRoute('/profile'), { view: 'profile', selectedCaseId: null, profileTab: 'profile' });
  assert.deepEqual(parseAppRoute('/settings'), { view: 'profile', selectedCaseId: null, profileTab: 'settings' });
  assert.deepEqual(parseAppRoute('/verification'), { view: 'profile', selectedCaseId: null, profileTab: 'verification' });
  assert.deepEqual(parseAppRoute('/history'), { view: 'profile', selectedCaseId: null, profileTab: 'history' });

  assert.equal(buildAppPath({ view: 'home' }), '/');
  assert.equal(buildAppPath({ view: 'cases' }), '/cases');
  assert.equal(buildAppPath({ view: 'cases', selectedCaseId: 'dead_hand_recruit' }), '/cases/dead_hand_recruit');
  assert.equal(buildAppPath({ view: 'upgrader' }), '/upgrader');
  assert.equal(buildAppPath({ view: 'contracts' }), '/contracts');
  assert.equal(buildAppPath({ view: 'profile', profileTab: 'inventory' }), '/inventory');
  assert.equal(buildAppPath({ view: 'profile', profileTab: 'profile' }), '/profile');
  assert.equal(buildAppPath({ view: 'profile', profileTab: 'settings' }), '/settings');
  assert.equal(buildAppPath({ view: 'profile', profileTab: 'verification' }), '/verification');
  assert.equal(buildAppPath({ view: 'profile', profileTab: 'history' }), '/history');
});

test('formatWearRu maps standard CS2 wear codes to Russian abbreviations', () => {
  assert.equal(formatWearRu('FN'), 'ПЗ');
  assert.equal(formatWearRu('MW'), 'НП');
  assert.equal(formatWearRu('FT'), 'ППИ');
  assert.equal(formatWearRu('WW'), 'ПН');
  assert.equal(formatWearRu('BS'), 'ЗБ');
});

test('resolveMysticUpgrade pays strictly within profit [1.05x..2.00x] on green win and [0.50x..0.85x] on red loss', () => {
  const stake = 20000;
  for (const r of [0, 0.25, 0.5, 0.75, 0.99]) {
    const winRes = resolveMysticUpgrade(stake, BASE_SKINS, 0, 10, r);
    assert.equal(winRes.won, true);
    assert.ok(
      winRes.wonItem.price >= 21000 && winRes.wonItem.price <= 40000,
      `Mystic win price ${winRes.wonItem.price} out of [21000..40000] for 20,000 stake`
    );

    const lossRes = resolveMysticUpgrade(stake, BASE_SKINS, 0, 95, r);
    assert.equal(lossRes.won, false);
    assert.ok(
      lossRes.wonItem.price >= 10000 && lossRes.wonItem.price <= 17000,
      `Mystic loss price ${lossRes.wonItem.price} out of [10000..17000] for 20,000 stake`
    );
  }
});

test('buildMysticRouletteStrip places landed item cleanly at landedIdx', () => {
  const res = resolveMysticUpgrade(5000, BASE_SKINS, 0, 10, 0.4);
  const strip = buildMysticRouletteStrip(BASE_SKINS, res.wonItem, res.won, 5000, 36, 28);
  assert.equal(strip.length, 36);
  assert.equal(strip[28].skinName, res.wonItem.skinName);
  assert.equal(strip[28].basePrice, res.wonItem.price);
});

test('all BASE_SKINS weapon names are English and skinNames/CASES_CATALOG names are Russian', () => {
  const hasCyrillic = /[А-Яа-яЁё]/;
  for (const s of BASE_SKINS) {
    assert.ok(
      !hasCyrillic.test(s.weapon),
      `Expected English weapon name for ${s.id}, got "${s.weapon}"`
    );
    assert.ok(
      hasCyrillic.test(s.skinName),
      `Expected Russian skinName for ${s.id}, got "${s.skinName}"`
    );
  }
  for (const c of CASES_CATALOG) {
    assert.ok(hasCyrillic.test(c.name), `Expected Russian case name for ${c.id}, got "${c.name}"`);
  }
});

