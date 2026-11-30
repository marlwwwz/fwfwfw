import type {
  AchievementItem,
  CaseDefinition,
  CaseDropEntry,
  CaseVisualTheme,
  QuestItem,
  SkinDefinition,
} from '../types';

const STEAM_IMG = 'https://community.akamai.steamstatic.com/economy/image';

export const BASE_SKINS: SkinDefinition[] = [
  // ============================================================================
  // 1. ШИРПОТРЕБ И ПРОМЫШЛЕННОЕ (4 - 29 монет)
  // ============================================================================
  {
    id: 'p250_sand_dune_real',
    weapon: 'P250',
    skinName: 'Песчаные дюны',
    marketHashName: 'P250 | Sand Dune (Field-Tested)',
    category: 'pistol',
    rarity: 'consumer',
    basePrice: 4,
    usdPrice: 0.04,
    imageUrl: '',
    accentColor: '#c2a67d',
    secondaryColor: '#4a3d2b',
    collection: 'Даст 2',
  },
  {
    id: 'bizon_sand_dashed',
    weapon: 'PP-Bizon',
    skinName: 'Песчаный штрих',
    marketHashName: 'PP-Bizon | Sand Dashed (Field-Tested)',
    category: 'smg',
    rarity: 'consumer',
    basePrice: 5,
    usdPrice: 0.05,
    imageUrl: '',
    accentColor: '#bfa47e',
    secondaryColor: '#3f3527',
    collection: 'Даст 2',
  },
  {
    id: 'duals_colony',
    weapon: 'Dual Berettas',
    skinName: 'Колония',
    marketHashName: 'Dual Berettas | Colony (Field-Tested)',
    category: 'pistol',
    rarity: 'consumer',
    basePrice: 6,
    usdPrice: 0.07,
    imageUrl: '',
    accentColor: '#8f9a78',
    secondaryColor: '#2c3324',
    collection: 'Трейн',
  },
  {
    id: 'mp9_sand_scale',
    weapon: 'MP9',
    skinName: 'Песчаная чешуя',
    marketHashName: 'MP9 | Sand Scale (Field-Tested)',
    category: 'smg',
    rarity: 'consumer',
    basePrice: 7,
    usdPrice: 0.08,
    imageUrl: '',
    accentColor: '#c7aa78',
    secondaryColor: '#52442e',
    collection: 'Анубис',
  },
  {
    id: 'sg553_army_sheen',
    weapon: 'SG 553',
    skinName: 'Армейский блеск',
    marketHashName: 'SG 553 | Army Sheen (Minimal Wear)',
    category: 'rifle',
    rarity: 'consumer',
    basePrice: 8,
    usdPrice: 0.09,
    imageUrl: '',
    accentColor: '#6f7f56',
    secondaryColor: '#252b1d',
    collection: 'Багаж',
  },
  {
    id: 'g3sg1_desert_storm',
    weapon: 'G3SG1',
    skinName: 'Буря в пустыне',
    marketHashName: 'G3SG1 | Desert Storm (Field-Tested)',
    category: 'sniper',
    rarity: 'consumer',
    basePrice: 10,
    usdPrice: 0.11,
    imageUrl: '',
    accentColor: '#b59a74',
    secondaryColor: '#433829',
    collection: 'Мираж',
  },
  {
    id: 'ump_urban_ddpat',
    weapon: 'UMP-45',
    skinName: 'Городской DDPAT',
    marketHashName: 'UMP-45 | Urban DDPAT (Field-Tested)',
    category: 'smg',
    rarity: 'consumer',
    basePrice: 12,
    usdPrice: 0.13,
    imageUrl: '',
    accentColor: '#7c8594',
    secondaryColor: '#262b33',
    collection: 'Оверпасс',
  },
  {
    id: 'p90_sand_spray',
    weapon: 'P90',
    skinName: 'Песчаные брызги',
    marketHashName: 'P90 | Sand Spray (Field-Tested)',
    category: 'smg',
    rarity: 'consumer',
    basePrice: 14,
    usdPrice: 0.16,
    imageUrl: '',
    accentColor: '#bda074',
    secondaryColor: '#3f3425',
    collection: 'Даст 2',
  },
  {
    id: 'mp7_forest_ddpat',
    weapon: 'MP7',
    skinName: 'Лесной DDPAT',
    marketHashName: 'MP7 | Forest DDPAT (Field-Tested)',
    category: 'smg',
    rarity: 'consumer',
    basePrice: 16,
    usdPrice: 0.18,
    imageUrl: '',
    accentColor: '#567846',
    secondaryColor: '#1e2c18',
    collection: 'Сейфхаус',
  },
  {
    id: 'ssg08_blue_spruce',
    weapon: 'SSG 08',
    skinName: 'Голубая ель',
    marketHashName: 'SSG 08 | Blue Spruce (Field-Tested)',
    category: 'sniper',
    rarity: 'consumer',
    basePrice: 18,
    usdPrice: 0.2,
    imageUrl: '',
    accentColor: '#6b8ba4',
    secondaryColor: '#22303c',
    collection: 'Сейфхаус',
  },
  {
    id: 'tec9_army_mesh',
    weapon: 'Tec-9',
    skinName: 'Армейская сетка',
    marketHashName: 'Tec-9 | Army Mesh (Minimal Wear)',
    category: 'pistol',
    rarity: 'consumer',
    basePrice: 20,
    usdPrice: 0.22,
    imageUrl: '',
    accentColor: '#6d7c58',
    secondaryColor: '#252b1d',
    collection: 'Сейфхаус',
  },
  {
    id: 'famas_colony',
    weapon: 'FAMAS',
    skinName: 'Колония',
    marketHashName: 'FAMAS | Colony (Field-Tested)',
    category: 'rifle',
    rarity: 'consumer',
    basePrice: 22,
    usdPrice: 0.25,
    imageUrl: '',
    accentColor: '#8d9b76',
    secondaryColor: '#2b3222',
    collection: 'Италия',
  },
  {
    id: 'mac10_candy_apple',
    weapon: 'MAC-10',
    skinName: 'Карамельное яблоко',
    marketHashName: 'MAC-10 | Candy Apple (Factory New)',
    category: 'smg',
    rarity: 'industrial',
    basePrice: 24,
    usdPrice: 0.27,
    imageUrl: '',
    accentColor: '#dc2626',
    secondaryColor: '#18181b',
    collection: 'Трейн',
  },
  {
    id: 'galil_sage_spray',
    weapon: 'Galil AR',
    skinName: 'Шалфейный камуфляж',
    marketHashName: 'Galil AR | Sage Spray (Field-Tested)',
    category: 'rifle',
    rarity: 'industrial',
    basePrice: 26,
    usdPrice: 0.29,
    imageUrl: '',
    accentColor: '#789070',
    secondaryColor: '#242e21',
    collection: 'Озеро',
  },
  {
    id: 'm4a4_urban_ddpat',
    weapon: 'M4A4',
    skinName: 'Городской DDPAT',
    marketHashName: 'M4A4 | Urban DDPAT (Field-Tested)',
    category: 'rifle',
    rarity: 'industrial',
    basePrice: 29,
    usdPrice: 0.32,
    imageUrl: '',
    accentColor: '#64748b',
    secondaryColor: '#1e293b',
    collection: 'Трейн',
  },

  // ============================================================================
  // 2. АРМЕЙСКОЕ КАЧЕСТВО (32 - 210 монет)
  // ============================================================================
  {
    id: 'ak_safari_mesh',
    weapon: 'AK-47',
    skinName: 'Африканская сетка',
    marketHashName: 'AK-47 | Safari Mesh (Field-Tested)',
    category: 'rifle',
    rarity: 'industrial',
    basePrice: 34,
    usdPrice: 0.38,
    imageUrl: '',
    accentColor: '#a8926d',
    secondaryColor: '#3a3225',
    collection: 'Даст 2',
  },
  {
    id: 'awp_safari_mesh',
    weapon: 'AWP',
    skinName: 'Африканская сетка',
    marketHashName: 'AWP | Safari Mesh (Field-Tested)',
    category: 'sniper',
    rarity: 'industrial',
    basePrice: 40,
    usdPrice: 0.45,
    imageUrl: '',
    accentColor: '#a18c6a',
    secondaryColor: '#362e22',
    collection: 'Озеро',
  },
  {
    id: 'm4a4_magnesium',
    weapon: 'M4A4',
    skinName: 'Магний',
    marketHashName: 'M4A4 | Magnesium (Field-Tested)',
    category: 'rifle',
    rarity: 'milspec',
    basePrice: 48,
    usdPrice: 0.54,
    imageUrl: '',
    accentColor: '#cbd5e1',
    secondaryColor: '#1e293b',
    collection: 'Запретная зона',
  },
  {
    id: 'deagle_bronze_deco',
    weapon: 'Desert Eagle',
    skinName: 'Бронзовый декоратор',
    marketHashName: 'Desert Eagle | Bronze Deco (Minimal Wear)',
    category: 'pistol',
    rarity: 'milspec',
    basePrice: 56,
    usdPrice: 0.62,
    imageUrl: '',
    accentColor: '#b45309',
    secondaryColor: '#27272a',
    collection: 'Хрома 2',
  },
  {
    id: 'glock_oxide_blaze',
    weapon: 'Glock-18',
    skinName: 'Оксидное пламя',
    marketHashName: 'Glock-18 | Oxide Blaze (Field-Tested)',
    category: 'pistol',
    rarity: 'milspec',
    basePrice: 65,
    usdPrice: 0.72,
    imageUrl: '',
    accentColor: '#ea580c',
    secondaryColor: '#18181b',
    collection: 'Запретная зона',
  },
  {
    id: 'usps_ticket_to_hell',
    weapon: 'USP-S',
    skinName: 'Билет в ад',
    marketHashName: 'USP-S | Ticket to Hell (Field-Tested)',
    category: 'pistol',
    rarity: 'milspec',
    basePrice: 74,
    usdPrice: 0.82,
    imageUrl: '',
    accentColor: '#e2e8f0',
    secondaryColor: '#09090b',
    collection: 'Грёзы и кошмары',
  },
  {
    id: 'nova_green_apple',
    weapon: 'Nova',
    skinName: 'Зелёное яблоко',
    marketHashName: 'Nova | Green Apple (Minimal Wear)',
    category: 'shotgun',
    rarity: 'industrial',
    basePrice: 85,
    usdPrice: 0.95,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL_kYDhwjFU0PW8baFjH_yaCW-Ej7xz5eNtTXHrw0l-4G3SnN78Jy-faQVxCZV3R7FesEHsm9S1Ybm07gXAy9USzA6LpwE`,
    accentColor: '#22c55e',
    secondaryColor: '#1e293b',
    collection: 'Набор Анубис',
  },
  {
    id: 'p250_franklin',
    weapon: 'P250',
    skinName: 'Франклин',
    marketHashName: 'P250 | Franklin (Field-Tested)',
    category: 'pistol',
    rarity: 'milspec',
    basePrice: 102,
    usdPrice: 1.15,
    imageUrl: '',
    accentColor: '#4ade80',
    secondaryColor: '#14532d',
    collection: 'Банк',
  },
  {
    id: 'famas_crypsis',
    weapon: 'FAMAS',
    skinName: 'Крипсис',
    marketHashName: 'FAMAS | Crypsis (Field-Tested)',
    category: 'rifle',
    rarity: 'milspec',
    basePrice: 125,
    usdPrice: 1.4,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL3n5vh7h1I_82oaalsM8-UBmiD1dF_vvJsTD2gqhEutDWR1IyudXKSOFIkC8QhTbEK5kK8x9C2NOK3slbYg48Rnyr_hixI6i85sr0cEf1yzP52oWI`,
    accentColor: '#eab308',
    secondaryColor: '#334155',
    collection: 'CS20',
  },
  {
    id: 'mp9_mount_fuji',
    weapon: 'MP9',
    skinName: 'Гора Фудзи',
    marketHashName: 'MP9 | Mount Fuji (Field-Tested)',
    category: 'smg',
    rarity: 'milspec',
    basePrice: 150,
    usdPrice: 1.65,
    imageUrl: '',
    accentColor: '#f472b6',
    secondaryColor: '#1e293b',
    collection: 'Хищные воды',
  },
  {
    id: 'mac10_nuclear',
    weapon: 'MAC-10',
    skinName: 'Ядерный сад',
    marketHashName: 'MAC-10 | Nuclear Garden (Minimal Wear)',
    category: 'smg',
    rarity: 'milspec',
    basePrice: 185,
    usdPrice: 2.05,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL8n5WxrR1a4s2gfadhJfGBMXSb1OJ6o7JWQiiwxE0YvzSCkpu3Ii_COw4jDsMkEbYJsxe5xNezPu-3swCN3dhEz3_33XlA63lo6-8DWL1lpPMiXZ_jZw`,
    accentColor: '#84cc16',
    secondaryColor: '#365314',
    collection: 'Нюк',
  },

  // ============================================================================
  // 3. ЗАПРЕЩЁННОЕ КАЧЕСТВО (220 - 1,750 монет)
  // ============================================================================
  {
    id: 'scar20_enforcer',
    weapon: 'SCAR-20',
    skinName: 'Надзиратель',
    marketHashName: 'SCAR-20 | Enforcer (Minimal Wear)',
    category: 'sniper',
    rarity: 'milspec',
    basePrice: 220,
    usdPrice: 2.4,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLinZfyr3Jk6OGRe6dsMqLDMWKex-Fks-R7cCW6khUz_TmEn4qudiqVPVB0X5t3QbEN4ELqxNHlY-O27gCLg9oXmyqsjCtN73x1o7FVEvhkFhM`,
    accentColor: '#64748b',
    secondaryColor: '#0f172a',
    collection: 'Скрытая угроза',
  },
  {
    id: 'ak_uncharted',
    weapon: 'AK-47',
    skinName: 'Затерянная земля',
    marketHashName: 'AK-47 | Uncharted (Minimal Wear)',
    category: 'rifle',
    rarity: 'milspec',
    basePrice: 260,
    usdPrice: 2.9,
    imageUrl: '',
    accentColor: '#92400e',
    secondaryColor: '#1c1917',
    collection: 'Призма',
  },
  {
    id: 'glock_nuclear',
    weapon: 'Glock-18',
    skinName: 'Ядерный сад',
    marketHashName: 'Glock-18 | Nuclear Garden (Field-Tested)',
    category: 'pistol',
    rarity: 'milspec',
    basePrice: 310,
    usdPrice: 3.4,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL2kpnj9h1a4s2gfadhJfGBMXSb1OJ6o95uXSy2myIrujqNjsGpd3LCagQiWJVzEOdfu0PrkYe1MLnqtQzW34xDmH2oiiIc7i5p4u5RT-N7rQEHvAcX`,
    accentColor: '#65a30d',
    secondaryColor: '#1e293b',
    collection: 'Нюк',
  },
  {
    id: 'deagle_light_rail',
    weapon: 'Desert Eagle',
    skinName: 'Рельсотрон',
    marketHashName: 'Desert Eagle | Light Rail (Minimal Wear)',
    category: 'pistol',
    rarity: 'restricted',
    basePrice: 365,
    usdPrice: 4.05,
    imageUrl: '',
    accentColor: '#f59e0b',
    secondaryColor: '#334155',
    collection: 'Призма',
  },
  {
    id: 'ak_slate',
    weapon: 'AK-47',
    skinName: 'Сланец',
    marketHashName: 'AK-47 | Slate (Field-Tested)',
    category: 'rifle',
    rarity: 'restricted',
    basePrice: 420,
    usdPrice: 4.6,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwlcK3wiVI0POlPPNSMOKcCGKD0ud5vuBlcCW6khUz_W3Sytb4cCqTOFUpWJtzTOUD5hPsw9a0Yrnrs1SK3ooXzy6shilM5311o7FVYrIufmI`,
    accentColor: '#475569',
    secondaryColor: '#0f172a',
    collection: 'Змеиный укус',
  },
  {
    id: 'usps_cortex',
    weapon: 'USP-S',
    skinName: 'Извилины',
    marketHashName: 'USP-S | Cortex (Field-Tested)',
    category: 'pistol',
    rarity: 'classified',
    basePrice: 510,
    usdPrice: 5.65,
    imageUrl: '',
    accentColor: '#ec4899',
    secondaryColor: '#334155',
    collection: 'Решающий момент',
  },
  {
    id: 'm4a4_tooth_fairy',
    weapon: 'M4A4',
    skinName: 'Зубная фея',
    marketHashName: 'M4A4 | Tooth Fairy (Field-Tested)',
    category: 'rifle',
    rarity: 'classified',
    basePrice: 590,
    usdPrice: 6.55,
    imageUrl: '',
    accentColor: '#e2e8f0',
    secondaryColor: '#475569',
    collection: 'Разлом',
  },
  {
    id: 'awp_atheris',
    weapon: 'AWP',
    skinName: 'Древесная гадюка',
    marketHashName: 'AWP | Atheris (Field-Tested)',
    category: 'sniper',
    rarity: 'restricted',
    basePrice: 680,
    usdPrice: 7.5,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwiYbf_jdk7uW-V7JkMPWBMWuZxuZi_rZsS3zgzU8isW3dnIr6eHKfPVAhDpojEe9YsUW4xta1Nuzm5FDci4NbjXKpmWVQppo`,
    accentColor: '#10b981',
    secondaryColor: '#06b6d4',
    collection: 'Призма',
  },
  {
    id: 'p250_sand_dune',
    weapon: 'P250',
    skinName: 'До скорого',
    marketHashName: 'P250 | See Ya Later (Field-Tested)',
    category: 'pistol',
    rarity: 'classified',
    basePrice: 760,
    usdPrice: 8.4,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLhzMOwwiFO0OL8PfRSI-mRC3WT0-F1j-1gSCGn2x9ytmzWnN6pInjGOwMlDZp0EORe5BHsx93lP7zr5wzbiI5AyXr_jS9XrnE8gQrIgng`,
    accentColor: '#84cc16',
    secondaryColor: '#1e3a8a',
    collection: 'Спектр 2',
  },
  {
    id: 'm4a1s_emphorosaur',
    weapon: 'M4A1-S',
    skinName: 'Эмфорозавр-S',
    marketHashName: 'M4A1-S | Emphorosaur-S (Well-Worn)',
    category: 'rifle',
    rarity: 'restricted',
    basePrice: 920,
    usdPrice: 10.2,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL8ypexwjFS4_ega6F_H_OGMWrEwL9lj-dsSi26mxoYtS-AlJXgHifOOV5kFJt4F-8KukXtldyyMLjjtVOIjIsWzXj8iylJ5ig6tbsKV_ItqaaB3gHfcepq28_00F4`,
    accentColor: '#84cc16',
    secondaryColor: '#eab308',
    collection: 'Революция',
  },
  {
    id: 'mp9_starlight',
    weapon: 'MP9',
    skinName: 'Звёздный защитник',
    marketHashName: 'MP9 | Starlight Protector (Field-Tested)',
    category: 'smg',
    rarity: 'restricted',
    basePrice: 1150,
    usdPrice: 12.7,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL8js_f-jFk4uL3V7d5IeKfB2CY1dF6ueZhW2flkUtztz_SzYypJSqRalUhDJNwQO4PsBXtx9HkN-K37w3bgohGmHn3kGoXuZ3lRdvF`,
    accentColor: '#e2e8f0',
    secondaryColor: '#f59e0b',
    collection: 'Грёзы и кошмары',
  },
  {
    id: 'ak_redline',
    weapon: 'AK-47',
    skinName: 'Красная линия',
    marketHashName: 'AK-47 | Redline (Field-Tested)',
    category: 'rifle',
    rarity: 'classified',
    basePrice: 1380,
    usdPrice: 15.3,
    imageUrl: '',
    accentColor: '#ef4444',
    secondaryColor: '#18181b',
    collection: 'Феникс',
  },
  {
    id: 'awp_fever_dream',
    weapon: 'AWP',
    skinName: 'Горячечные грёзы',
    marketHashName: 'AWP | Fever Dream (Minimal Wear)',
    category: 'sniper',
    rarity: 'classified',
    basePrice: 1520,
    usdPrice: 16.9,
    imageUrl: '',
    accentColor: '#ec4899',
    secondaryColor: '#38bdf8',
    collection: 'Спектр',
  },
  {
    id: 'deagle_kumicho',
    weapon: 'Desert Eagle',
    skinName: 'Дракон-предводитель',
    marketHashName: 'Desert Eagle | Kumicho Dragon (Field-Tested)',
    category: 'pistol',
    rarity: 'restricted',
    basePrice: 1680,
    usdPrice: 18.6,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL1m5fn8Sdk7uORbKF-JeKHC2aXzetJu_RkRiq7mhk1sjqKlLD1KCzPKhh0CcBwQLVe5BHrloKyZOnr5w3XiYhDnC39iCpK7X1psrlUWaFw8qXekUifZlV_fDVZ`,
    accentColor: '#a855f7',
    secondaryColor: '#e2e8f0',
    collection: 'Дикое пламя',
  },

  // ============================================================================
  // 4. ЗАСЕКРЕЧЕННОЕ КАЧЕСТВО (1,950 - 9,200 монет)
  // ============================================================================
  {
    id: 'm4a4_neo_noir',
    weapon: 'M4A4',
    skinName: 'Нео-нуар',
    marketHashName: 'M4A4 | Neo-Noir (Field-Tested)',
    category: 'rifle',
    rarity: 'classified',
    basePrice: 1980,
    usdPrice: 22,
    imageUrl: '',
    accentColor: '#ec4899',
    secondaryColor: '#3b82f6',
    collection: 'Решающий момент',
  },
  {
    id: 'awp_chromatic',
    weapon: 'AWP',
    skinName: 'Хроматическая аберрация',
    marketHashName: 'AWP | Chromatic Aberration (Field-Tested)',
    category: 'sniper',
    rarity: 'covert',
    basePrice: 2450,
    usdPrice: 27.2,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwiYbf_jdk7uW-V6dlMv-eD1iAyOB9j-1gSCGn2x50tT_Tm9f4cXORPA4oWJckFOMLtha_x9e1Nu-35QfbjYtHyiythitXrnE8ylr09zg`,
    accentColor: '#ec4899',
    secondaryColor: '#06b6d4',
    collection: 'Гремучий кейс',
  },
  {
    id: 'xm1014_monster_mashup',
    weapon: 'XM1014',
    skinName: 'Монстро-сплав',
    marketHashName: 'XM1014 | Monster Melt (Minimal Wear)',
    category: 'shotgun',
    rarity: 'classified',
    basePrice: 2850,
    usdPrice: 31.5,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLpk8ewrHZk7OeRZ7JoMuCSHXSvzOF4o_VsXTqMjRAYvzSCkpu3JXqTOg8gDcYhROQDsxPux9bjYezm5waM2YlGnHn22y1BuiY45ewCBL1lpPOtgL12Pw`,
    accentColor: '#10b981',
    secondaryColor: '#a855f7',
    collection: 'Набор Генезис',
  },
  {
    id: 'deagle_code_red',
    weapon: 'Desert Eagle',
    skinName: 'Код красный',
    marketHashName: 'Desert Eagle | Code Red (Field-Tested)',
    category: 'pistol',
    rarity: 'classified',
    basePrice: 3600,
    usdPrice: 40,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL1m5fn8Sdk6OGRbKFsJ_yWMWaXxvxzo_JmXRa_nBovp3PRmNj4c3mTb1RxC5cjF-EItRnrlNzkYrnk5gaI3Y0UmyX52H9K7ixs_a9cBsGEcOCn`,
    accentColor: '#ef4444',
    secondaryColor: '#f8fafc',
    collection: 'Горизонт',
  },
  {
    id: 'm4a1s_hyper_beast',
    weapon: 'M4A1-S',
    skinName: 'Скоростной зверь',
    marketHashName: 'M4A1-S | Hyper Beast (Field-Tested)',
    category: 'rifle',
    rarity: 'classified',
    basePrice: 4300,
    usdPrice: 47.8,
    imageUrl: '',
    accentColor: '#14b8a6',
    secondaryColor: '#f43f5e',
    collection: 'Хрома 2',
  },
  {
    id: 'ak_neon_rider',
    weapon: 'AK-47',
    skinName: 'Неоновый гонщик',
    marketHashName: 'AK-47 | Neon Rider (Field-Tested)',
    category: 'rifle',
    rarity: 'classified',
    basePrice: 5100,
    usdPrice: 56.5,
    imageUrl: '',
    accentColor: '#d946ef',
    secondaryColor: '#06b6d4',
    collection: 'Горизонт',
  },
  {
    id: 'usps_kill_confirmed',
    weapon: 'USP-S',
    skinName: 'Подтверждённое убийство',
    marketHashName: 'USP-S | Kill Confirmed (Field-Tested)',
    category: 'pistol',
    rarity: 'classified',
    basePrice: 5800,
    usdPrice: 64,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLkjYbf7itX6vytbbZSI-WsG3SA_uV_vO1WTCa9kxQ1vjiBpYPwJiPTcFB2Xpp5TO5cskG9lYCxZu_jsVCL3o4Xnij23ClO5ik9tegFA_It8qHJz1aWe-uc160`,
    accentColor: '#b91c1c',
    secondaryColor: '#fbbf24',
    collection: 'Тёмный кейс',
  },
  {
    id: 'deagle_printstream',
    weapon: 'Desert Eagle',
    skinName: 'Поток информации',
    marketHashName: 'Desert Eagle | Printstream (Minimal Wear)',
    category: 'pistol',
    rarity: 'classified',
    basePrice: 6600,
    usdPrice: 73,
    imageUrl: '',
    accentColor: '#f8fafc',
    secondaryColor: '#18181b',
    collection: 'Разлом',
  },
  {
    id: 'p2000_fire_elemental',
    weapon: 'P2000',
    skinName: 'Огненный элементаль',
    marketHashName: 'P2000 | Fire Elemental (Battle-Scarred)',
    category: 'pistol',
    rarity: 'covert',
    basePrice: 7400,
    usdPrice: 82,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL5lYayrXIL0PG7V7Q_cKDDMWGZ0-tJte1sQiy9gRwrjDGMnYftb3-RZldxWJVyF-QLsUG5mofnML_qtg3cjd4TyCr4jXsf63lr4-5TVvA7uvqA-y0nTh8`,
    accentColor: '#ea580c',
    secondaryColor: '#2563eb',
    collection: 'Авангард',
  },
  {
    id: 'ak_bloodsport',
    weapon: 'AK-47',
    skinName: 'Кровавый спорт',
    marketHashName: 'AK-47 | Bloodsport (Field-Tested)',
    category: 'rifle',
    rarity: 'classified',
    basePrice: 8900,
    usdPrice: 98,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwlcK3wiVI0POlPPNSIvycAWOD0eFkpN5lRi67gVN15mmDw9egci_EPFAkDMQlTeZe4EXplNa0Yrvr5wbd345GyHioiC4b8G81tFuqg_k_`,
    accentColor: '#dc2626',
    secondaryColor: '#f8fafc',
    collection: 'Спектр',
  },

  // ============================================================================
  // 5. ТАЙНОЕ КАЧЕСТВО (10,200 - 58,000 монет)
  // ============================================================================
  {
    id: 'awp_hyper_beast',
    weapon: 'AWP',
    skinName: 'Скоростной зверь',
    marketHashName: 'AWP | Hyper Beast (Field-Tested)',
    category: 'sniper',
    rarity: 'covert',
    basePrice: 10200,
    usdPrice: 113,
    imageUrl: '',
    accentColor: '#22d3ee',
    secondaryColor: '#e11d48',
    collection: 'Фальшион',
  },
  {
    id: 'awp_asiimov',
    weapon: 'AWP',
    skinName: 'Азимов',
    marketHashName: 'AWP | Asiimov (Field-Tested)',
    category: 'sniper',
    rarity: 'covert',
    basePrice: 11800,
    usdPrice: 131,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwiYbf_jdk7uW-V6V-Kf2cGFidxOp_pewnF3nhxEt0sGnSzN76dH3GOg9xC8FyEORftRe-x9PuYurq71bW3d8UnjK-0H0YSTpMGQ`,
    accentColor: '#f97316',
    secondaryColor: '#f8fafc',
    collection: 'Феникс',
  },
  {
    id: 'ak_vulcan',
    weapon: 'AK-47',
    skinName: 'Вулкан',
    marketHashName: 'AK-47 | Vulcan (Field-Tested)',
    category: 'rifle',
    rarity: 'covert',
    basePrice: 14900,
    usdPrice: 165,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwlcK3wiFO0POlPPNSMuWRDGKC_uJ_t-l9AXCxxEh14zjTztivci2ePQZ2W8NzTecD4BKwloLiYeqxtAOIj9gUyyngznQeF7I6QE8`,
    accentColor: '#0284c7',
    secondaryColor: '#f8fafc',
    collection: 'Охотничий кейс',
  },
  {
    id: 'm4a1s_printstream',
    weapon: 'M4A1-S',
    skinName: 'Поток информации',
    marketHashName: 'M4A1-S | Printstream (Minimal Wear)',
    category: 'rifle',
    rarity: 'covert',
    basePrice: 18500,
    usdPrice: 205,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL8ypexwjFS4_ega6F_H_OGMWrEwL9lj_F7Rienhgk1tjyIpYPwJiPTcAAoCpsiEO5ZsUbpm9C2Zuni4VHW3o5EzSX62HxP7Sg96-hWVqYi_6TJz1aW0nxrkGs`,
    accentColor: '#f8fafc',
    secondaryColor: '#18181b',
    collection: 'Сломанный клык',
  },
  {
    id: 'ak_inheritance',
    weapon: 'AK-47',
    skinName: 'Наследство',
    marketHashName: 'AK-47 | Inheritance (Minimal Wear)',
    category: 'rifle',
    rarity: 'covert',
    basePrice: 21500,
    usdPrice: 238,
    imageUrl: '',
    accentColor: '#38bdf8',
    secondaryColor: '#f8fafc',
    collection: 'Киловатт',
  },
  {
    id: 'glock_fade',
    weapon: 'Glock-18',
    skinName: 'Градиент',
    marketHashName: 'Glock-18 | Fade (Factory New)',
    category: 'pistol',
    rarity: 'classified',
    basePrice: 24000,
    usdPrice: 265,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL2kpnj9h1a7s2oaaBoH_yaCW-Ej-8u5bZvHnq1w0Vz62TUzNj4eCiVblMmXMAkROJeskLpkdXjMrzksVTAy9US8PY25So`,
    accentColor: '#f43f5e',
    secondaryColor: '#fbbf24',
    collection: 'Штурм',
  },
  {
    id: 'awp_containment_breach',
    weapon: 'AWP',
    skinName: 'Нарушение условий содержания',
    marketHashName: 'AWP | Containment Breach (Minimal Wear)',
    category: 'sniper',
    rarity: 'covert',
    basePrice: 28500,
    usdPrice: 316,
    imageUrl: '',
    accentColor: '#84cc16',
    secondaryColor: '#14532d',
    collection: 'Расколотая сеть',
  },
  {
    id: 'ak_wild_lotus',
    weapon: 'AK-47',
    skinName: 'Дикий лотос',
    marketHashName: 'AK-47 | Wild Lotus (Field-Tested)',
    category: 'rifle',
    rarity: 'covert',
    basePrice: 47157,
    usdPrice: 520,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwlcK3wiFO0POlV61-LPGdCliWzeFkse1WQyC0nQlpsDuGyt-pdnyRPA4hDcYkR-QPuhi-wdPuYbyx5AaMidkQnC_-2ilIuzErvbi4ijV5Mw`,
    accentColor: '#16a34a',
    secondaryColor: '#f97316',
    collection: 'Сент-Марк',
  },
  {
    id: 'awp_dragon_lore',
    weapon: 'AWP',
    skinName: 'История о драконе',
    marketHashName: 'AWP | Dragon Lore (Field-Tested)',
    category: 'sniper',
    rarity: 'covert',
    basePrice: 58000,
    usdPrice: 640,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwiYbf_jdk4veqYaF7IfysCnWRxuF4j-B-Xxa_nBovp3Pdwtj9cC_GaAd0DZdwQu9fuhS4kNy0NePntVTbjYpCyyT_3CgY5i9j_a9cBkcCWUKV`,
    accentColor: '#eab308',
    secondaryColor: '#991b1b',
    collection: 'Кобблстоун',
  },

  // ============================================================================
  // 6. НОЖИ И ПЕРЧАТКИ (РЕДКОЕ ★, 9,800 - 125,000 монет)
  // ============================================================================
  {
    id: 'navaja_night_stripe',
    weapon: 'Navaja Knife',
    skinName: 'Ночная полоса',
    marketHashName: '★ Navaja Knife | Night Stripe (Field-Tested)',
    category: 'knife',
    rarity: 'gold',
    basePrice: 9800,
    usdPrice: 109,
    imageUrl: '',
    accentColor: '#64748b',
    secondaryColor: '#1e293b',
    collection: 'Горизонт',
  },
  {
    id: 'gut_autotronic',
    weapon: 'Gut Knife',
    skinName: 'Автотроника',
    marketHashName: '★ Gut Knife | Autotronic (Field-Tested)',
    category: 'knife',
    rarity: 'gold',
    basePrice: 12900,
    usdPrice: 143,
    imageUrl: '',
    accentColor: '#dc2626',
    secondaryColor: '#94a3b8',
    collection: 'Гамма',
  },
  {
    id: 'navaja_doppler',
    weapon: 'Navaja Knife',
    skinName: 'Волны',
    marketHashName: '★ Navaja Knife | Doppler (Factory New)',
    category: 'knife',
    rarity: 'gold',
    basePrice: 14800,
    usdPrice: 165,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL6kJ_m-B1c9uK9cZtnIfOYBWmZx-tJsexWTSWylhY3tjyXlrD0IDnFMlN5QMckKrtT5Uj8jILvNu7r4VfZj4gTySX_33gc6i5r475RBPAh_vKBjQrIZ7Q45sEHJ_y5DUPZghIomjw`,
    accentColor: '#3b82f6',
    secondaryColor: '#1d4ed8',
    collection: 'Призма',
  },
  {
    id: 'huntsman_damascus',
    weapon: 'Huntsman Knife',
    skinName: 'Дамасская сталь',
    marketHashName: '★ Huntsman Knife | Damascus Steel (Field-Tested)',
    category: 'knife',
    rarity: 'gold',
    basePrice: 16400,
    usdPrice: 182,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL6kJ_m-B1P7vG6YadsLM-SH1iUwON3o-J8XBbqxSIrujqNjsGpIn_GbA8pA5J5Q7Jesxm5w9flZezi5FHXgo9Fzy_2iX8c7yhu47oCT-N7rcl4-qvl`,
    accentColor: '#94a3b8',
    secondaryColor: '#475569',
    collection: 'Спектр',
  },
  {
    id: 'shadow_daggers_fade',
    weapon: 'Shadow Daggers',
    skinName: 'Градиент',
    marketHashName: '★ Shadow Daggers | Fade (Factory New)',
    category: 'knife',
    rarity: 'gold',
    basePrice: 17900,
    usdPrice: 198,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL6kJ_m-B1L-uGmV6VsH_aSCmKvzedxuPUnFy-3l0tz5DmGzNmhdnmVblB0CcMjTbQJsBe6k9zlMuLl4gHYjoIRmDK-0H3ZqbeWvA`,
    accentColor: '#f43f5e',
    secondaryColor: '#fbbf24',
    collection: 'Тёмный кейс',
  },
  {
    id: 'specialist_gloves_big_swell',
    weapon: 'Specialist Gloves',
    skinName: 'Лейтенант-командир',
    marketHashName: '★ Specialist Gloves | Lt. Commander (Field-Tested)',
    category: 'gloves',
    rarity: 'gold',
    basePrice: 19200,
    usdPrice: 215,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Tk71ruQBH4jYLf-i5U-fe9V6NhL-aWMXSAxO1_se1gXD2MghwxtgKHlpr8HifOOV5kFJJyFOVZuhC8l9XjNL-3tgHcg41HzHr4hntBuntpse0LUvZwr_bX3QjfcepqIIhMOUI`,
    accentColor: '#3b82f6',
    secondaryColor: '#facc15',
    collection: 'Перчатки Мёртвой руки',
  },
  {
    id: 'm9_forest_ddpat',
    weapon: 'M9 Bayonet',
    skinName: 'Лесной DDPAT',
    marketHashName: '★ M9 Bayonet | Forest DDPAT (Factory New)',
    category: 'knife',
    rarity: 'gold',
    basePrice: 24500,
    usdPrice: 270,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL6kJ_m-B1Wts2sab1iLvWHMW-J_upyoOB9cCK9nBsijDGMnYftbynCO1UjD5d3EbMMskTpx4XiYe7n5gKNgoxHmXr-2iNKv30_6-xXWaM7uvqAarNNPz4`,
    accentColor: '#4d7c0f',
    secondaryColor: '#14532d',
    collection: 'Скрытая угроза',
  },
  {
    id: 'driver_gloves_imperial',
    weapon: 'Driver Gloves',
    skinName: 'Имперский клетчатый',
    marketHashName: '★ Driver Gloves | Imperial Plaid (Battle-Scarred)',
    category: 'gloves',
    rarity: 'gold',
    basePrice: 28900,
    usdPrice: 320,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5T441rsfhr9kYDl7h1I4_utY5t9LPGaCliA1PxmvORWQyC0nQlp4W-Hw9-ocy2fbwB2X8YkFucCtRe4xNzhYrjl4Fff39lMyn78iiJLuzErvbgqDAMwGQ`,
    accentColor: '#9333ea',
    secondaryColor: '#581c87',
    collection: 'Перчатки Мёртвой руки',
  },
  {
    id: 'gut_doppler',
    weapon: 'Gut Knife',
    skinName: 'Волны Сапфир',
    marketHashName: '★ Gut Knife | Doppler (Factory New)',
    category: 'knife',
    rarity: 'gold',
    basePrice: 31500,
    usdPrice: 350,
    imageUrl: '',
    accentColor: '#2563eb',
    secondaryColor: '#1e3a8a',
    collection: 'Сапфир тир 1',
  },
  {
    id: 'bayonet_lore',
    weapon: 'Bayonet',
    skinName: 'Легенды',
    marketHashName: '★ Bayonet | Lore (Minimal Wear)',
    category: 'knife',
    rarity: 'gold',
    basePrice: 38500,
    usdPrice: 425,
    imageUrl: '',
    accentColor: '#eab308',
    secondaryColor: '#14532d',
    collection: 'Гамма',
  },
  {
    id: 'bowie_gamma_doppler',
    weapon: 'Bowie Knife',
    skinName: 'Гамма-волны Изумруд',
    marketHashName: '★ Bowie Knife | Gamma Doppler (Minimal Wear)',
    category: 'knife',
    rarity: 'gold',
    basePrice: 46000,
    usdPrice: 510,
    imageUrl: '',
    accentColor: '#10b981',
    secondaryColor: '#064e3b',
    collection: 'Изумруд тир 1',
  },
  {
    id: 'flip_black_pearl',
    weapon: 'Flip Knife',
    skinName: 'Волны Чёрная жемчужина',
    marketHashName: '★ Flip Knife | Doppler (Factory New)',
    category: 'knife',
    rarity: 'gold',
    basePrice: 54000,
    usdPrice: 600,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL6kJ_m-B1d4_u-V6VgH_KfD2Sb0et3ou1WQiihlxEiuieAnrD1KCzPKhh0CpN4FuICtEK4xoKxNbjq4gaM3dhCzSn-2i5I7346sesBVqF3_a3SkUifZq_j0qfR`,
    accentColor: '#6d28d9',
    secondaryColor: '#0f172a',
    collection: 'Весенний спектр',
  },
  {
    id: 'sport_gloves_vice',
    weapon: 'Sport Gloves',
    skinName: 'Порок',
    marketHashName: '★ Sport Gloves | Vice (Well-Worn)',
    category: 'gloves',
    rarity: 'gold',
    basePrice: 64500,
    usdPrice: 715,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Tk5UvzWCL2kpn2-DFk_OKherB0H_KfG2Kv0ed4u95lRi67gVNx4T-Bw434IHyVb1QlAsd1FOUDthG4xNznMu3m4QXXg90Wzn_33C1I8G81tLaDi_rK`,
    accentColor: '#ec4899',
    secondaryColor: '#06b6d4',
    collection: 'Перчатки Мёртвой руки',
  },
  {
    id: 'stiletto_black_pearl',
    weapon: 'Stiletto Knife',
    skinName: 'Волны Чёрная жемчужина',
    marketHashName: '★ Stiletto Knife | Doppler (Factory New)',
    category: 'knife',
    rarity: 'gold',
    basePrice: 69000,
    usdPrice: 760,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL6kJ_m-B1I-_uibbB5L8-SA1iSze91u_FsTju_qhAmoT-Jn4bjJC_4Ml93UtZuFrJbtRW_xNDhYbyxsgWKioJCxS7-jCga7Sto6usFUfIkq6bS3gCTMap9v8f8BQu6Gg`,
    accentColor: '#7c3aed',
    secondaryColor: '#3b0764',
    collection: 'Весенний спектр',
  },
  {
    id: 'karambit_marble_fade',
    weapon: 'Karambit',
    skinName: 'Мраморный градиент',
    marketHashName: '★ Karambit | Marble Fade (Minimal Wear)',
    category: 'knife',
    rarity: 'gold',
    basePrice: 78500,
    usdPrice: 870,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL6kJ_m-B1Q7uCvZaZkNM-SA1idwPx0vORWSSi3kCIrujqNjsGveH2RaVRxX5ohEe4Juhawm4fiM-ji4APf2YMXmSz_hyoduytv4uhWT-N7rfLHGBJ4`,
    accentColor: '#ef4444',
    secondaryColor: '#3b82f6',
    collection: 'Хрома',
  },
  {
    id: 'skeleton_black_pearl',
    weapon: 'Skeleton Knife',
    skinName: 'Волны Чёрная жемчужина',
    marketHashName: '★ Skeleton Knife | Doppler (Factory New)',
    category: 'knife',
    rarity: 'gold',
    basePrice: 84000,
    usdPrice: 930,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL6kJ_m-B1I5PeibbBiLs-SA1iSze91u_FsTju_qhAmoT-Jn4bjJC_4Ml93UtZuR7JYtEO-mtzjN-_gs1DXjN9MyHr92n4d7S89sL4AWaR2_vbSigzFZKp9v8c7W1qI3g`,
    accentColor: '#8b5cf6',
    secondaryColor: '#1e293b',
    collection: 'Весенний спектр',
  },
  {
    id: 'talon_black_pearl',
    weapon: 'Talon Knife',
    skinName: 'Волны Чёрная жемчужина',
    marketHashName: '★ Talon Knife | Doppler (Factory New)',
    category: 'knife',
    rarity: 'gold',
    basePrice: 92000,
    usdPrice: 1020,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL6kJ_m-B1M5vahf6lsK_WBMWad_ux6seJiXyyyhxEYvjyXmIP8KDHCOml8U8UoAfkC4UbuldyzNOy35lHc3opEyS2qhiocvHs_5bsHVPIgq_bQhgrBM7w9_9Bdc1T7Obpq`,
    accentColor: '#6d28d9',
    secondaryColor: '#312e81',
    collection: 'Весенний спектр',
  },
  {
    id: 'butterfly_fade',
    weapon: 'Butterfly Knife',
    skinName: 'Градиент',
    marketHashName: '★ Butterfly Knife | Fade (Factory New)',
    category: 'knife',
    rarity: 'gold',
    basePrice: 108000,
    usdPrice: 1200,
    imageUrl: '',
    accentColor: '#f43f5e',
    secondaryColor: '#fbbf24',
    collection: 'Прорыв',
  },
  {
    id: 'karambit_black_pearl',
    weapon: 'Karambit',
    skinName: 'Волны Чёрная жемчужина',
    marketHashName: '★ Karambit | Doppler (Factory New)',
    category: 'knife',
    rarity: 'gold',
    basePrice: 125000,
    usdPrice: 1380,
    imageUrl: `${STEAM_IMG}/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL6kJ_m-B1Q7uCvZaZkNM-SA1iSze91u_FsTju_qhAmoT-Jn4bjJC_4Ml93UtZuRLQPsBawkNfiMbnl5AKMiopCnin7iCJBv31j4rkBBKEg-6zUjV3GY6p9v8dpLWT3Fg`,
    accentColor: '#7c3aed',
    secondaryColor: '#1e1b4b',
    collection: 'Весенний спектр',
  },
];

// ============================================================================
// Calibrated Multi-Tier Case Drop Builder (16-18 skins per case, ~78-85% RTP)
// ============================================================================
const EXPECTED_WEAR_AND_ST = 1.0514 * (1 + 0.12 * 0.35); // ~1.0955x average multiplier

type PoolTheme =
  | 'starter'
  | 'budget'
  | 'tactical'
  | 'pistol'
  | 'sniper'
  | 'rifle'
  | 'cyber'
  | 'covert'
  | 'gloves'
  | 'sapphire'
  | 'emerald'
  | 'blackPearl'
  | 'allIn';

const THEME_BOOST: Record<PoolTheme, string[]> = {
  starter: ['p250_sand_dune_real', 'bizon_sand_dashed', 'mp9_sand_scale', 'ump_urban_ddpat', 'ak_safari_mesh', 'nova_green_apple', 'ak_slate'],
  budget: ['duals_colony', 'famas_colony', 'm4a4_urban_ddpat', 'glock_oxide_blaze', 'famas_crypsis', 'awp_atheris'],
  tactical: ['m4a4_magnesium', 'usps_ticket_to_hell', 'scar20_enforcer', 'ak_slate', 'm4a1s_emphorosaur', 'deagle_kumicho', 'm9_forest_ddpat'],
  pistol: ['p250_sand_dune_real', 'deagle_bronze_deco', 'glock_oxide_blaze', 'usps_ticket_to_hell', 'p250_franklin', 'glock_nuclear', 'deagle_light_rail', 'usps_cortex', 'deagle_kumicho', 'deagle_code_red', 'usps_kill_confirmed', 'deagle_printstream', 'glock_fade'],
  sniper: ['g3sg1_desert_storm', 'ssg08_blue_spruce', 'awp_safari_mesh', 'scar20_enforcer', 'awp_atheris', 'awp_fever_dream', 'awp_chromatic', 'awp_hyper_beast', 'awp_asiimov', 'awp_containment_breach', 'awp_dragon_lore'],
  rifle: ['sg553_army_sheen', 'famas_colony', 'galil_sage_spray', 'm4a4_urban_ddpat', 'ak_safari_mesh', 'm4a4_magnesium', 'famas_crypsis', 'ak_uncharted', 'ak_slate', 'm4a4_tooth_fairy', 'm4a1s_emphorosaur', 'ak_redline', 'm4a4_neo_noir', 'm4a1s_hyper_beast', 'ak_neon_rider', 'ak_bloodsport', 'ak_vulcan', 'm4a1s_printstream', 'ak_inheritance', 'ak_wild_lotus'],
  cyber: ['mp9_mount_fuji', 'mac10_nuclear', 'glock_nuclear', 'p250_sand_dune', 'mp9_starlight', 'awp_fever_dream', 'awp_chromatic', 'xm1014_monster_mashup', 'ak_neon_rider', 'm4a1s_printstream', 'ak_inheritance', 'bowie_gamma_doppler', 'sport_gloves_vice'],
  covert: ['deagle_code_red', 'm4a1s_hyper_beast', 'ak_neon_rider', 'usps_kill_confirmed', 'deagle_printstream', 'p2000_fire_elemental', 'ak_bloodsport', 'awp_hyper_beast', 'awp_asiimov', 'ak_vulcan', 'm4a1s_printstream', 'karambit_marble_fade'],
  gloves: ['specialist_gloves_big_swell', 'driver_gloves_imperial', 'sport_gloves_vice', 'm9_forest_ddpat', 'shadow_daggers_fade'],
  sapphire: ['navaja_night_stripe', 'gut_autotronic', 'navaja_doppler', 'huntsman_damascus', 'gut_doppler', 'flip_black_pearl', 'karambit_marble_fade'],
  emerald: ['nova_green_apple', 'mac10_nuclear', 'glock_nuclear', 'awp_atheris', 'awp_containment_breach', 'm9_forest_ddpat', 'bowie_gamma_doppler', 'ak_wild_lotus'],
  blackPearl: ['flip_black_pearl', 'stiletto_black_pearl', 'skeleton_black_pearl', 'talon_black_pearl', 'karambit_black_pearl', 'butterfly_fade'],
  allIn: ['ak_vulcan', 'awp_asiimov', 'm4a1s_printstream', 'awp_dragon_lore', 'karambit_black_pearl'],
};

const SORTED_BY_PRICE = [...BASE_SKINS].sort((a, b) => a.basePrice - b.basePrice);

function pickFromRange(
  minPrice: number,
  maxPrice: number,
  count: number,
  usedIds: Set<string>,
  preferredIds: Set<string>
): SkinDefinition[] {
  const candidates = SORTED_BY_PRICE.filter(
    (s) => !usedIds.has(s.id) && s.basePrice >= minPrice && s.basePrice <= maxPrice
  );
  const prioritized = [
    ...candidates.filter((s) => preferredIds.has(s.id)),
    ...candidates.filter((s) => !preferredIds.has(s.id)),
  ];
  const picked: SkinDefinition[] = [];
  for (const s of prioritized) {
    if (picked.length >= count) break;
    usedIds.add(s.id);
    picked.push(s);
  }
  return picked;
}

function pickNearest(
  targetPrice: number,
  count: number,
  usedIds: Set<string>,
  preferredIds: Set<string>,
  minPrice = 0,
  maxPrice = Infinity
): SkinDefinition[] {
  const pool = SORTED_BY_PRICE.filter(
    (s) => !usedIds.has(s.id) && s.basePrice >= minPrice && s.basePrice <= maxPrice
  );
  pool.sort((a, b) => {
    const scoreA = Math.abs(Math.log((a.basePrice + 1) / (targetPrice + 1))) - (preferredIds.has(a.id) ? 0.35 : 0);
    const scoreB = Math.abs(Math.log((b.basePrice + 1) / (targetPrice + 1))) - (preferredIds.has(b.id) ? 0.35 : 0);
    return scoreA - scoreB;
  });
  const picked: SkinDefinition[] = [];
  for (const s of pool) {
    if (picked.length >= count) break;
    usedIds.add(s.id);
    picked.push(s);
  }
  return picked;
}

/**
 * Generates a realistic 16-18 skin drop table tailored to `casePrice`.
 * - Common fillers (0.14x - 0.55x price) make up ~76-82% total probability.
 * - Mid skins (0.65x - 1.75x price) make up ~12-16%.
 * - Rare drops (2x - 5x price) make up ~3.5-5%.
 * - Covert chases (~0.6% - 1.2% each) and Ultra-Rare jackpots (~0.15% - 0.5% each) create genuine luck spikes.
 * - Calibrated so Expected Value sits strictly in ~0.72x - 0.86x of `casePrice` (no instant 5000 profit from 29-coin cases!).
 */
function buildCalibratedDrops(casePrice: number, theme: PoolTheme): CaseDropEntry[] {
  const usedIds = new Set<string>();
  const preferredIds = new Set(THEME_BOOST[theme] ?? []);

  // 1. Cheap common fillers (5 skins, ideally 0.14x .. 0.42x casePrice)
  let cheap = pickFromRange(
    Math.max(1, casePrice * 0.12),
    Math.max(12, casePrice * 0.44),
    5,
    usedIds,
    preferredIds
  );
  if (cheap.length < 5) {
    cheap = cheap.concat(
      pickNearest(casePrice * 0.25, 5 - cheap.length, usedIds, preferredIds, 1, casePrice * 0.65)
    );
  }
  if (cheap.length < 5) {
    cheap = cheap.concat(pickNearest(casePrice * 0.25, 5 - cheap.length, usedIds, preferredIds));
  }

  // 2. Standard lower-mid skins (5 skins, 0.45x .. 0.88x casePrice)
  let std = pickFromRange(
    Math.max(8, casePrice * 0.45),
    Math.max(24, casePrice * 0.9),
    5,
    usedIds,
    preferredIds
  );
  if (std.length < 5) {
    std = std.concat(pickNearest(casePrice * 0.68, 5 - std.length, usedIds, preferredIds, 1, casePrice * 1.15));
  }
  if (std.length < 5) {
    std = std.concat(pickNearest(casePrice * 0.68, 5 - std.length, usedIds, preferredIds));
  }

  // 3. Solid break-even / light profit skins (3 skins, 1.05x .. 1.95x casePrice)
  let mid = pickFromRange(
    casePrice * 1.02,
    Math.max(60, casePrice * 2.1),
    3,
    usedIds,
    preferredIds
  );
  if (mid.length < 3) {
    mid = mid.concat(pickNearest(casePrice * 1.4, 3 - mid.length, usedIds, preferredIds));
  }

  // 4. Rare profit skins (2 skins, 2.2x .. 5.2x casePrice)
  let rare = pickFromRange(
    casePrice * 2.15,
    Math.max(150, casePrice * 5.5),
    2,
    usedIds,
    preferredIds
  );
  if (rare.length < 2) {
    rare = rare.concat(pickNearest(casePrice * 3.2, 2 - rare.length, usedIds, preferredIds));
  }

  // 5. ~1% Covert chase skins (2 skins, ~5.5x .. 13x casePrice)
  let covert = pickFromRange(
    casePrice * 5.5,
    Math.max(450, casePrice * 14),
    2,
    usedIds,
    preferredIds
  );
  if (covert.length < 2) {
    covert = covert.concat(pickNearest(casePrice * 8.5, 2 - covert.length, usedIds, preferredIds));
  }

  // 6. <1% Ultra-rare jackpot skins (1-2 skins, ~14x .. 45x casePrice)
  let jackpot = pickFromRange(
    casePrice * 14,
    Math.max(950, casePrice * 48),
    2,
    usedIds,
    preferredIds
  );
  if (jackpot.length < 1) {
    jackpot = pickNearest(casePrice * 22, 1, usedIds, preferredIds);
  }

  // Sort all selected unique skins by basePrice ascending so rarity/weight strictly scales inversely with price
  const allSelected = [...cheap, ...std, ...mid, ...rare, ...covert, ...jackpot].sort(
    (a, b) => a.basePrice - b.basePrice
  );

  // Assign base curve weights across 17-18 skins:
  // Top 1-2 skins are always ultra-rare (~0.25% - 0.65%), next 2 are ~0.9% - 1.3% chase drops,
  // while common lower-tier fillers account for the majority of pulls.
  const n = allSelected.length;
  const entries: Array<{
    skin: SkinDefinition;
    weight: number;
    tier: 'cheap' | 'std' | 'mid' | 'rare' | 'covert' | 'jackpot';
  }> = allSelected.map((skin, idx) => {
    const fromTop = n - 1 - idx;
    if (fromTop === 0) return { skin, weight: 0.45, tier: 'jackpot' };
    if (fromTop === 1) return { skin, weight: 0.65, tier: 'jackpot' };
    if (fromTop === 2) return { skin, weight: 0.95, tier: 'covert' };
    if (fromTop === 3) return { skin, weight: 1.25, tier: 'covert' };
    if (fromTop <= 5) return { skin, weight: fromTop === 4 ? 1.85 : 2.5, tier: 'rare' };
    if (fromTop <= 8) return { skin, weight: 3.6 + (fromTop - 6) * 0.6, tier: 'mid' };
    if (idx < 5) {
      const cheapBase = [14.5, 12.5, 10.5, 9.0, 8.0];
      return { skin, weight: cheapBase[idx] ?? 8, tier: 'cheap' };
    }
    return { skin, weight: 6.2 - (idx - 5) * 0.45, tier: 'std' };
  });

  // Calibrate weights smoothly so overall EV sits strictly within ~0.72x .. 0.85x of casePrice
  const computeRtp = () => {
    const totalW = entries.reduce((acc, e) => acc + e.weight, 0);
    const ev = entries.reduce(
      (acc, e) => acc + (e.weight / totalW) * Math.max(1, e.skin.basePrice * EXPECTED_WEAR_AND_ST),
      0
    );
    return ev / casePrice;
  };

  for (let step = 0; step < 36; step++) {
    const rtp = computeRtp();
    if (rtp >= 0.72 && rtp <= 0.85) break;

    if (rtp > 0.85) {
      // Too generous: shift weight toward cheapest fillers & trim higher tiers
      for (const e of entries) {
        if (e.tier === 'cheap') e.weight *= 1.18;
        else if (e.tier === 'mid' || e.tier === 'rare') e.weight *= 0.88;
        else if (e.tier === 'covert' || e.tier === 'jackpot') e.weight *= 0.85;
      }
    } else {
      // Too stingy: boost standard/mid-tier drops while keeping covert/jackpot strictly rare
      for (const e of entries) {
        if (e.tier === 'cheap') e.weight *= 0.86;
        else if (e.tier === 'std') e.weight *= 1.08;
        else if (e.tier === 'mid') e.weight *= 1.22;
        else if (e.tier === 'rare') e.weight *= 1.12;
      }
    }
  }

  // Normalize weights to clean sum = 100.00 and sort from highest-value chase down to common fillers
  const finalTotal = entries.reduce((acc, e) => acc + e.weight, 0);
  return entries
    .map((e) => ({
      skinId: e.skin.id,
      weight: Math.max(0.12, Math.round((e.weight / finalTotal) * 10000) / 100),
      stChance: e.tier === 'jackpot' || e.tier === 'covert' ? 0.08 : 0.12,
    }))
    .sort((a, b) => {
      const skinA = entries.find((e) => e.skin.id === a.skinId)?.skin.basePrice ?? 0;
      const skinB = entries.find((e) => e.skin.id === b.skinId)?.skin.basePrice ?? 0;
      return skinB - skinA;
    });
}

function makeCase(
  id: string,
  name: string,
  collection: string,
  price: number,
  tag: CaseDefinition['tag'],
  visualTheme: CaseVisualTheme,
  boxColor: string,
  emblemColor: string,
  emblemLabel: string,
  poolKey: PoolTheme
): CaseDefinition {
  return {
    id,
    name,
    collection,
    price,
    tag,
    visualTheme,
    boxColor,
    emblemColor,
    emblemLabel,
    drops: buildCalibratedDrops(price, poolKey),
  };
}

export const CASES_CATALOG: CaseDefinition[] = [
  // === 1. Коллекция Скрытая Угроза (8 кейсов) ===
  makeCase('dead_hand_repack', 'Скрытая Угроза', 'Скрытая Угроза', 100, 'new', 'obsidian', '#1f2937', '#9ca3af', 'УГРОЗА', 'tactical'),
  makeCase('dead_hand_recruit', 'Отряд Новобранец', 'Скрытая Угроза', 29, 'free', 'obsidian', '#1e242b', '#94a3b8', 'НОВОБРАНЕЦ', 'starter'),
  makeCase('dead_hand_patrol', 'Ночной Патруль', 'Скрытая Угроза', 79, 'popular', 'obsidian', '#252a32', '#38bdf8', 'ПАТРУЛЬ', 'budget'),
  makeCase('dead_hand_assault', 'Тактический Штурм', 'Скрытая Угроза', 240, 'new', 'emerald', '#14532d', '#4ade80', 'ШТУРМ', 'rifle'),
  makeCase('dead_hand_ghost', 'Операция Призрак', 'Скрытая Угроза', 590, 'popular', 'obsidian', '#16191f', '#cbd5e1', 'ПРИЗРАК', 'tactical'),
  makeCase('dead_hand_phantom', 'Фантом Элита', 'Скрытая Угроза', 1450, 'new', 'sapphire', '#1e3a8a', '#3b82f6', 'ФАНТОМ', 'covert'),
  makeCase('dead_hand_gloves', 'Перчатки Спецназа', 'Скрытая Угроза', 18880, 'new', 'amethyst', '#2e1065', '#a855f7', 'ПЕРЧАТКИ', 'gloves'),
  makeCase('dead_hand_overlord', 'Тайный Оверлорд', 'Скрытая Угроза', 28500, 'vip', 'obsidian', '#111318', '#f59e0b', 'ОВЕРЛОРД', 'sapphire'),

  // === 2. Коллекция Стартовый Арсенал (8 кейсов) ===
  makeCase('bomj_pack', 'Бомж Пак', 'Стартовый Арсенал', 15, 'free', 'desert', '#3b3326', '#d6c6a5', 'БОМЖ ПАК', 'starter'),
  makeCase('silver_rush', 'Сильвер Раш', 'Стартовый Арсенал', 35, 'popular', 'obsidian', '#2b313a', '#cbd5e1', 'СИЛЬВЕР', 'starter'),
  makeCase('eco_round', 'Эко Раунд', 'Стартовый Арсенал', 55, 'popular', 'emerald', '#1c3329', '#34d399', 'ЭКО РАУНД', 'budget'),
  makeCase('genesis_repack', 'Набор Генезис', 'Стартовый Арсенал', 67, 'popular', 'desert', '#d6c6a5', '#3f3f46', 'ГЕНЕЗИС', 'budget'),
  makeCase('clutch_1v5', 'Клатч 1 в 5', 'Стартовый Арсенал', 120, 'popular', 'crimson', '#381e22', '#fb7185', 'КЛАТЧ', 'pistol'),
  makeCase('force_buy', 'Форс Бай', 'Стартовый Арсенал', 175, 'new', 'sapphire', '#1b2b44', '#60a5fa', 'ФОРС БАЙ', 'tactical'),
  makeCase('pistol_master', 'Мастер Пистолетов', 'Стартовый Арсенал', 290, 'popular', 'crimson', '#331d21', '#f87171', 'ПИСТОЛЕТЫ', 'pistol'),
  makeCase('headshot_machine', 'Хедшот Машина', 'Стартовый Арсенал', 440, 'popular', 'emerald', '#143328', '#4ade80', 'ХЕДШОТ', 'rifle'),

  // === 3. Коллекция Анубис и Пустыня (8 кейсов) ===
  makeCase('anubis_repack', 'Набор Анубис', 'Анубис и Пустыня', 350, 'popular', 'desert', '#9ca3af', '#f59e0b', 'АНУБИС', 'tactical'),
  makeCase('mirage_palace', 'Дворец Миража', 'Анубис и Пустыня', 210, 'popular', 'desert', '#785a32', '#fde68a', 'МИРАЖ', 'budget'),
  makeCase('dust2_mid', 'Даст 2 Мид', 'Анубис и Пустыня', 490, 'popular', 'desert', '#6b5335', '#fbbf24', 'ДАСТ II', 'sniper'),
  makeCase('pharaoh_seal', 'Печать Фараона', 'Анубис и Пустыня', 780, 'new', 'gold', '#5c4318', '#facc15', 'ФАРАОН', 'pistol'),
  makeCase('sandstorm_elite', 'Песчаная Буря', 'Анубис и Пустыня', 1250, 'popular', 'desert', '#574329', '#fdba74', 'БУРЯ', 'rifle'),
  makeCase('sun_ra_vault', 'Сокровищница Ра', 'Анубис и Пустыня', 3200, 'new', 'gold', '#6b4714', '#fde047', 'ХРАМ РА', 'covert'),
  makeCase('golden_scarab', 'Золотой Скарабей', 'Анубис и Пустыня', 6800, 'vip', 'gold', '#713f12', '#facc15', 'СКАРАБЕЙ', 'covert'),
  makeCase('imperial_desert', 'Имперский Песок', 'Анубис и Пустыня', 15900, 'vip', 'desert', '#4b381e', '#fbbf24', 'ИМПЕРИЯ', 'gloves'),

  // === 4. Коллекция Кибер и Неон (8 кейсов) ===
  makeCase('neon_revolution', 'Неон Революция', 'Кибер и Неон', 190, 'new', 'emerald', '#0f362b', '#34d399', 'НЕОН', 'cyber'),
  makeCase('toxic_nuke', 'Токсичный Нюк', 'Кибер и Неон', 260, 'popular', 'emerald', '#163823', '#84cc16', 'НЮК', 'budget'),
  makeCase('matrix_protocol', 'Матрица Код', 'Кибер и Неон', 520, 'new', 'emerald', '#0c2b21', '#10b981', 'МАТРИЦА', 'cyber'),
  makeCase('cyber_bear', 'Кибер Медведь', 'Кибер и Неон', 890, 'new', 'sapphire', '#142747', '#38bdf8', 'МЕДВЕДЬ', 'cyber'),
  makeCase('prisma_flux', 'Призма Поток', 'Кибер и Неон', 1650, 'popular', 'amethyst', '#2c1947', '#e879f9', 'ПРИЗМА', 'cyber'),
  makeCase('gamma_core', 'Гамма Реактор', 'Кибер и Неон', 3900, 'new', 'emerald', '#064e3b', '#6ee7b7', 'ГАММА', 'cyber'),
  makeCase('hologram_x', 'Голограмма X', 'Кибер и Неон', 7500, 'vip', 'amethyst', '#3b1566', '#c084fc', 'ГОЛО X', 'covert'),
  makeCase('quantum_strike', 'Квантовый Удар', 'Кибер и Неон', 12400, 'vip', 'sapphire', '#172554', '#60a5fa', 'КВАНТУМ', 'sapphire'),

  // === 5. Коллекция Арсенал Про (8 кейсов) ===
  makeCase('sniper_elite_case', 'Снайперский Арсенал', 'Арсенал Про', 850, 'popular', 'sapphire', '#0f172a', '#38bdf8', 'СНАЙПЕР', 'sniper'),
  makeCase('ak47_armory', 'Арсенал AK-47', 'Арсенал Про', 640, 'popular', 'crimson', '#2e1619', '#f87171', 'AK-47', 'rifle'),
  makeCase('m4_spec_ops', 'Спецназ M4A1-S', 'Арсенал Про', 980, 'popular', 'obsidian', '#1d222b', '#93c5fd', 'M4A1-S', 'rifle'),
  makeCase('awp_hunters', 'Охотники с AWP', 'Арсенал Про', 1550, 'popular', 'crimson', '#291519', '#fb923c', 'AWP ХАНТ', 'sniper'),
  makeCase('bloodsport_pro', 'Кровавый Спорт Про', 'Арсенал Про', 2700, 'new', 'crimson', '#450a0a', '#fca5a5', 'БЛАДСПОРТ', 'covert'),
  makeCase('printstream_lab', 'Поток Информации', 'Арсенал Про', 4500, 'new', 'obsidian', '#18181b', '#f8fafc', 'ПОТОК', 'covert'),
  makeCase('global_elite_box', 'Глобал Элит Бокс', 'Арсенал Про', 8900, 'vip', 'gold', '#422006', '#fde047', 'ГЛОБАЛ', 'covert'),
  makeCase('major_champion', 'Чемпион Мейджора', 'Арсенал Про', 14200, 'vip', 'sapphire', '#1e3a8a', '#93c5fd', 'МЕЙДЖОР', 'sapphire'),

  // === 6. Коллекция Красный Риск (6 кейсов) ===
  makeCase('red_alert', 'Красный Код', 'Красный Риск', 420, 'new', 'crimson', '#3b1116', '#f87171', 'КОД КРАСНЫЙ', 'pistol'),
  makeCase('kill_confirmed_box', 'Контрольный Выстрел', 'Красный Риск', 1350, 'popular', 'crimson', '#451218', '#fbbf24', 'КОНТРОЛЬ', 'covert'),
  makeCase('inferno_dragon', 'Инферно Дракон', 'Красный Риск', 2950, 'new', 'crimson', '#4a1510', '#fb923c', 'ИНФЕРНО', 'covert'),
  makeCase('all_in_50_50', 'Ва-Банк Хайролл', 'Красный Риск', 5000, 'vip', 'crimson', '#521018', '#fca5a5', 'ВА-БАНК', 'allIn'),
  makeCase('high_roller', 'Хайроллер Клуб', 'Красный Риск', 9500, 'vip', 'gold', '#45240d', '#facc15', 'ХАЙРОЛЛ', 'covert'),
  makeCase('dragon_lore_hunt', 'Охота за Драконом', 'Красный Риск', 22000, 'vip', 'gold', '#422006', '#fde047', 'ДРАКОН AWP', 'sniper'),

  // === 7. Коллекция Весенний Спектр и Ножи (8 кейсов) ===
  makeCase('knife_starter', 'Ножевой Старт', 'Весенний Спектр', 4900, 'new', 'sapphire', '#172554', '#93c5fd', 'НОЖИ', 'sapphire'),
  makeCase('damascus_steel_box', 'Дамасская Сталь', 'Весенний Спектр', 8200, 'popular', 'obsidian', '#1f242d', '#e2e8f0', 'ДАМАСК', 'sapphire'),
  makeCase('fade_spectrum', 'Градиент Спектр', 'Весенний Спектр', 11500, 'popular', 'amethyst', '#3b0764', '#f472b6', 'ГРАДИЕНТ', 'sapphire'),
  makeCase('vice_gloves_vip', 'Перчатки Порок VIP', 'Весенний Спектр', 24500, 'vip', 'amethyst', '#4a044e', '#f472b6', 'ПОРОК VIP', 'gloves'),
  makeCase('sapphire_tier_1', 'Сапфир тир 1', 'Весенний Спектр', 33333, 'vip', 'sapphire', '#1d4ed8', '#93c5fd', 'САПФИР', 'sapphire'),
  makeCase('emerald_tier_1', 'Эмеральд тир 1', 'Весенний Спектр', 44000, 'vip', 'emerald', '#047857', '#6ee7b7', 'ИЗУМРУД', 'emerald'),
  makeCase('black_pearl_tier_1', 'Чёрная жемчужина', 'Весенний Спектр', 68000, 'vip', 'amethyst', '#4c1d95', '#ddd6fe', 'ВЕСЕННИЙ СПЕКТР', 'blackPearl'),
  makeCase('bear_king_vault', 'Сокровище Медведя', 'Весенний Спектр', 88000, 'vip', 'gold', '#451a03', '#fde047', 'ЦАРЬ МЕДВЕДЬ', 'blackPearl'),
];

export const INITIAL_QUESTS: QuestItem[] = [
  {
    id: 'q_open_3',
    title: 'Разведка боем',
    description: 'Откройте 3 любых кейса CS2',
    eventType: 'case_open',
    target: 3,
    progress: 0,
    rewardCoins: 350,
    rewardXp: 250,
    claimed: false,
  },
  {
    id: 'q_upgrade_1',
    title: 'Ювелирная точность',
    description: 'Выиграйте 1 апгрейд скина',
    eventType: 'upgrade_win',
    target: 1,
    progress: 0,
    rewardCoins: 500,
    rewardXp: 350,
    claimed: false,
  },
  {
    id: 'q_contract_1',
    title: 'Алхимик контрактов',
    description: 'Выполните 1 контракт обмена',
    eventType: 'contract_run',
    target: 1,
    progress: 0,
    rewardCoins: 400,
    rewardXp: 300,
    claimed: false,
  },
  {
    id: 'q_duel_1',
    title: 'Дуэлянт арены',
    description: 'Сыграйте 1 PvP-дуэль на кейсах',
    eventType: 'duel_play',
    target: 1,
    progress: 0,
    rewardCoins: 600,
    rewardXp: 400,
    claimed: false,
  },
  {
    id: 'q_share_ach',
    title: 'Голос сообщества',
    description: 'Поделитесь любым достижением в соцсетях',
    eventType: 'share_achievement',
    target: 1,
    progress: 0,
    rewardCoins: 300,
    rewardXp: 200,
    claimed: false,
  },
];

export const INITIAL_ACHIEVEMENTS: AchievementItem[] = [
  {
    id: 'ach_first_case',
    title: 'Первый дроп',
    description: 'Откройте свой первый контейнер CS2',
    category: 'cases',
    target: 1,
    progress: 0,
    unlocked: false,
    shared: false,
    rewardXp: 150,
    badgeColor: '#2ea066',
  },
  {
    id: 'ach_case_master',
    title: 'Коллекционер кейсов',
    description: 'Откройте 10 контейнеров на платформе',
    category: 'cases',
    target: 10,
    progress: 0,
    unlocked: false,
    shared: false,
    rewardXp: 600,
    badgeColor: '#3b82f6',
  },
  {
    id: 'ach_upgrader_pro',
    title: 'Мастер апгрейда',
    description: 'Победите в апгрейде скинов 3 раза',
    category: 'upgrader',
    target: 3,
    progress: 0,
    unlocked: false,
    shared: false,
    rewardXp: 500,
    badgeColor: '#a855f7',
  },
  {
    id: 'ach_contract_smith',
    title: 'Крафтер CS2',
    description: 'Соберите 2 контракта обмена',
    category: 'collector',
    target: 2,
    progress: 0,
    unlocked: false,
    shared: false,
    rewardXp: 400,
    badgeColor: '#f59e0b',
  },
  {
    id: 'ach_duel_champion',
    title: 'Король PvP-дуэлей',
    description: 'Примите участие в 2 PvP-сражениях',
    category: 'pvp',
    target: 2,
    progress: 0,
    unlocked: false,
    shared: false,
    rewardXp: 550,
    badgeColor: '#ef4444',
  },
  {
    id: 'ach_collector',
    title: 'Полный арсенал',
    description: 'Соберите 5 предметов одновременно в инвентаре',
    category: 'collector',
    target: 5,
    progress: 0,
    unlocked: false,
    shared: false,
    rewardXp: 350,
    badgeColor: '#06b6d4',
  },
];
