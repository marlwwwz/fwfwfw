import type { CaseVisualTheme } from '../types';

/**
 * BROWNBEAR — Реестр картинок кейсов и 3D-моделей.
 *
 * КАК ЗАМЕНИТЬ КАРТИНКУ ИЛИ 3D-МОДЕЛЬ КЕЙСА:
 * 1. Картинки карточек кейсов:
 *    - Положите свои PNG/JPG/WEBP в `/public/assets/cases/` (например `/public/assets/cases/my_case.png`)
 *      или замените пути в `CASE_THEME_IMAGES` ниже.
 *    - Для точечной замены конкретного кейса по его `id` добавьте запись в `CASE_CUSTOM_ASSETS`.
 * 2. 3D-модель кейса (Three.js):
 *    - Укажите `customGlbModelUrl: '/models/my_case.glb'` в `CASE_CUSTOM_ASSETS` (положите .glb/.gltf файл в `/public/models/`),
 *      или измените общую модель по умолчанию `DEFAULT_CUSTOM_CASE_GLB_URL`.
 *    - Если `customGlbModelUrl` не задан, рендерится встроенная процедурная PBR 3D-модель в `/src/components/ThreeCaseStage.tsx`.
 */

export const CASE_IMAGES_DIR = '/public/assets/cases/';
export const CASE_3D_MODELS_DIR = '/public/models/';

/**
 * Глобальная 3D-модель кейса (.glb / .gltf) по умолчанию.
 * Оставьте `null`, чтобы использовать встроенный процедурный 3D-кейс с анимированной крышкой и частицами.
 */
export const DEFAULT_CUSTOM_CASE_GLB_URL: string | null = null;

/**
 * 3D-модель курицы CS2 (.glb / .gltf) для погрузчика в главном меню.
 * Положите файл в `/public/models/chicken.glb` (или укажите явный путь здесь).
 */
export const DEFAULT_CHICKEN_3D_MODEL_URL: string | null = null;

export const CASE_THEME_IMAGES: Record<CaseVisualTheme, string> = {
  obsidian: '/src/assets/images/case_obsidian_tactical_1795786566374.png',
  emerald: '/src/assets/images/case_emerald_cyber_1795786566721.jpg',
  sapphire: '/src/assets/images/case_sapphire_vault_1795786566190.jpg',
  amethyst: '/src/assets/images/case_amethyst_pearl_1795786568356.jpg',
  desert: '/src/assets/images/case_desert_anubis_1795786567224.jpg',
  crimson: '/src/assets/images/case_crimson_covert_1795786569454.jpg',
  gold: '/src/assets/images/case_monthly_gold_1795779350560.jpg',
};

export interface CaseAssetOverride {
  /** Ссылка на свою картинку карточки кейса (например '/assets/cases/custom.png') */
  cardImageUrl?: string;
  /** Ссылка на свою 3D-модель .glb/.gltf (например '/models/custom_case.glb') */
  customGlbModelUrl?: string;
  /** Ссылка на кастомную текстуру передней таблички 3D-кейса */
  frontPlateTextureUrl?: string;
}

/**
 * Персональные переопределения картинок и 3D-моделей для конкретных кейсов по их ID.
 */
export const CASE_CUSTOM_ASSETS: Record<string, CaseAssetOverride> = {
  dead_hand_repack: {
    cardImageUrl: '/assets/cases/1MenuCase.png',
  },
  dead_hand_assault: {
    cardImageUrl: '/assets/cases/2MenuCase.png',
  },
  dead_hand_phantom: {
    cardImageUrl: '/assets/cases/3MenuCase.png',
  },
  dead_hand_gloves: {
    cardImageUrl: '/assets/cases/4MenuCase.png',
  },
  dead_hand_patrol: {
    cardImageUrl: '/assets/cases/5PatrolCase.png',
  },
  dead_hand_ghost: {
    cardImageUrl: '/assets/cases/6GhostCase.png',
  },
  dead_hand_overlord: {
    cardImageUrl: '/assets/cases/7OverlordCase.png',
  },
  silver_rush: {
    cardImageUrl: '/assets/cases/8SilverRushCase.png',
  },
  anubis_repack: {
    cardImageUrl: '/assets/cases/9AnubisCase.png',
  },
};

export function inferCaseTheme(
  caseId: string,
  boxColor: string,
  emblemColor: string,
  explicitTheme?: CaseVisualTheme
): CaseVisualTheme {
  if (explicitTheme) return explicitTheme;
  const hay = `${caseId} ${boxColor} ${emblemColor}`.toLowerCase();
  if (hay.includes('sapphire') || hay.includes('1d4ed8') || hay.includes('38bdf8') || hay.includes('blue')) {
    return 'sapphire';
  }
  if (hay.includes('emerald') || hay.includes('047857') || hay.includes('10b981') || hay.includes('green')) {
    return 'emerald';
  }
  if (hay.includes('pearl') || hay.includes('violet') || hay.includes('4c1d95') || hay.includes('purple')) {
    return 'amethyst';
  }
  if (hay.includes('anubis') || hay.includes('genesis') || hay.includes('desert') || hay.includes('d6c6a5')) {
    return 'desert';
  }
  if (hay.includes('gold') || hay.includes('dragon') || hay.includes('vip') || hay.includes('crown')) {
    return 'gold';
  }
  if (hay.includes('crimson') || hay.includes('blood') || hay.includes('red') || hay.includes('ef4444')) {
    return 'crimson';
  }
  return 'obsidian';
}

export function getCaseCardImage(
  caseId: string,
  boxColor: string,
  emblemColor: string,
  explicitTheme?: CaseVisualTheme
): string {
  const override = CASE_CUSTOM_ASSETS[caseId]?.cardImageUrl;
  if (override) return override;
  const theme = inferCaseTheme(caseId, boxColor, emblemColor, explicitTheme);
  return CASE_THEME_IMAGES[theme];
}

export function getCase3DModelUrl(caseId: string): string | null {
  return CASE_CUSTOM_ASSETS[caseId]?.customGlbModelUrl ?? DEFAULT_CUSTOM_CASE_GLB_URL;
}
