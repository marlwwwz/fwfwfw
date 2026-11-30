/**
 * Настройки цветовой палитры колеса Апгрейдера.
 * Вы можете легко изменить градиент зоны захода, свечение, цвет стрелки и режимов,
 * отредактировав значения в объекте UPGRADER_WHEEL_THEME ниже или выбрав один из готовых пресетов.
 */

export interface UpgraderWheelTheme {
  /** Стоп-точки линейного градиента зоны захода [позиция%, цвет_HEX] */
  winArcStops: ReadonlyArray<readonly [string, string]>;
  /** Цвет мягкого внешнего свечения и подсветки дуги */
  winGlowColor: string;
  /** Цвет тонкой внешней окантовки зоны захода */
  winEdgeColor: string;
  /** Цвет подписи «0%» в нижней точке колеса */
  zeroLabelColor: string;
  /** Основной и теневой цвета вращающейся стрелки */
  needlePrimaryColor: string;
  needleSecondaryColor: string;
  needleStrokeColor: string;
  needleGlowColor: string;
  /** Цвет декоративного логотипа медведя в центре колеса */
  emblemPrimaryColor: string;
  emblemSecondaryColor: string;
  /** Цвета активной кнопки «Апгрейд» и ползунка баланса */
  actionButtonFrom: string;
  actionButtonTo: string;
  actionButtonBorder: string;
  actionButtonGlow: string;
  /** Цвета режима «Мистик» (Зелёный = окуп, Красный = не окуп) */
  mysticWinColor: string;
  mysticWinGlow: string;
  mysticLossColor: string;
  mysticLossGlow: string;
}

/** Пресет 1: Изумрудно-бирюзовый неон (чистый современный градиент без тёмной грязи) */
export const EMERALD_NEON_PRESET: UpgraderWheelTheme = {
  winArcStops: [
    ['0%', '#059669'],
    ['32%', '#10b981'],
    ['68%', '#34d399'],
    ['100%', '#6ee7b7'],
  ],
  winGlowColor: '#10b981',
  winEdgeColor: '#a7f3d0',
  zeroLabelColor: 'rgba(167, 243, 208, 0.9)',
  needlePrimaryColor: '#34d399',
  needleSecondaryColor: '#059669',
  needleStrokeColor: '#d1fae5',
  needleGlowColor: '#34d399',
  emblemPrimaryColor: '#34d399',
  emblemSecondaryColor: '#059669',
  actionButtonFrom: '#2ca36c',
  actionButtonTo: '#1f7d52',
  actionButtonBorder: 'rgba(110, 231, 183, 0.5)',
  actionButtonGlow: 'rgba(16, 185, 129, 0.48)',
  mysticWinColor: '#22c55e',
  mysticWinGlow: 'rgba(34, 197, 94, 0.65)',
  mysticLossColor: '#ef4444',
  mysticLossGlow: 'rgba(239, 68, 68, 0.65)',
};

/** Пресет 2: Яркое чистое золото (светлый янтарно-лимонный без коричневых теней) */
export const LUMINOUS_GOLD_PRESET: UpgraderWheelTheme = {
  winArcStops: [
    ['0%', '#d97706'],
    ['38%', '#f59e0b'],
    ['74%', '#fbbf24'],
    ['100%', '#fde047'],
  ],
  winGlowColor: '#fbbf24',
  winEdgeColor: '#fef08a',
  zeroLabelColor: 'rgba(254, 240, 138, 0.9)',
  needlePrimaryColor: '#fbbf24',
  needleSecondaryColor: '#d97706',
  needleStrokeColor: '#fef9c3',
  needleGlowColor: '#fbbf24',
  emblemPrimaryColor: '#fbbf24',
  emblemSecondaryColor: '#d97706',
  actionButtonFrom: '#f59e0b',
  actionButtonTo: '#d97706',
  actionButtonBorder: 'rgba(253, 230, 138, 0.5)',
  actionButtonGlow: 'rgba(245, 158, 11, 0.48)',
  mysticWinColor: '#22c55e',
  mysticWinGlow: 'rgba(34, 197, 94, 0.65)',
  mysticLossColor: '#ef4444',
  mysticLossGlow: 'rgba(239, 68, 68, 0.65)',
};

/** Пресет 3: Кибер-голубой / Неон */
export const CYBER_CYAN_PRESET: UpgraderWheelTheme = {
  winArcStops: [
    ['0%', '#0284c7'],
    ['40%', '#0ea5e9'],
    ['75%', '#38bdf8'],
    ['100%', '#7dd3fc'],
  ],
  winGlowColor: '#38bdf8',
  winEdgeColor: '#bae6fd',
  zeroLabelColor: 'rgba(186, 230, 253, 0.9)',
  needlePrimaryColor: '#38bdf8',
  needleSecondaryColor: '#0284c7',
  needleStrokeColor: '#e0f2fe',
  needleGlowColor: '#38bdf8',
  emblemPrimaryColor: '#38bdf8',
  emblemSecondaryColor: '#0284c7',
  actionButtonFrom: '#0ea5e9',
  actionButtonTo: '#0284c7',
  actionButtonBorder: 'rgba(125, 211, 252, 0.5)',
  actionButtonGlow: 'rgba(14, 165, 233, 0.48)',
  mysticWinColor: '#22c55e',
  mysticWinGlow: 'rgba(34, 197, 94, 0.65)',
  mysticLossColor: '#ef4444',
  mysticLossGlow: 'rgba(239, 68, 68, 0.65)',
};

/**
 * Активная тема колеса.
 * Поменяйте на LUMINOUS_GOLD_PRESET, CYBER_CYAN_PRESET или задайте свои цвета прямо здесь.
 */
export const UPGRADER_WHEEL_THEME: UpgraderWheelTheme = EMERALD_NEON_PRESET;
