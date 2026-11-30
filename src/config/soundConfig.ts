/**
 * BROWNBEAR — Конфигурация пользовательских звуковых эффектов.
 */

export type SoundEventType =
  | 'case_open'
  | 'case_tick'
  | 'case_lock'
  | 'case_win'
  | 'case_win_good'
  | 'case_win_legendary'
  | 'case_win_bad'
  | 'upgrade_win'
  | 'upgrade_fail'
  | 'duel_win'
  | 'coin'
  | 'ui_click'
  | 'pick_up'
  | 'upgrade_start';

export type CustomSoundSlot =
  | 'case_open'
  | 'case_tick'
  | 'case_win_good'
  | 'case_win_legendary'
  | 'case_win_bad'
  | 'ui_click'
  | 'duel_win'
  | 'coin'
  | 'pick_up'
  | 'upgrade_start';

export interface SoundSlotConfig {
  defaultFile: string;
  description: string;
  gainMultiplier: number;
}

export const SOUNDS_PUBLIC_DIR = '/public/sounds/';

export const SOUND_CONFIG: Record<CustomSoundSlot, SoundSlotConfig> = {
  case_open: {
    defaultFile: 'open-box.mp3',
    description: 'Нажатие на кнопку открытия кейса (open-box.mp3)',
    gainMultiplier: 1.0,
  },
  case_tick: {
    defaultFile: 'case_tick.mp3',
    description: 'Тики рулетки кейса и колеса апгрейда',
    gainMultiplier: 0.75,
  },
  case_win_good: {
    defaultFile: 'start-round-awolnation.mp3',
    description: 'Успешное открытие кейса или апгрейд (start-round-awolnation.mp3)',
    gainMultiplier: 1.0,
  },
  case_win_legendary: {
    defaultFile: 'start-round-awolnation.mp3',
    description: 'Легендарный выигрыш / успешный апгрейд',
    gainMultiplier: 1.1,
  },
  case_win_bad: {
    defaultFile: 'case_win_bad.mp3',
    description: 'Плохой дроп / проигрыш в апгрейде',
    gainMultiplier: 0.9,
  },
  ui_click: {
    defaultFile: 'ui_click.mp3',
    description: 'Нажатие на кнопки интерфейса',
    gainMultiplier: 0.45,
  },
  duel_win: {
    defaultFile: 'start-round-awolnation.mp3',
    description: 'Победа в PvP-дуэли',
    gainMultiplier: 1.0,
  },
  coin: {
    defaultFile: 'coin.mp3',
    description: 'Зачисление Bear Coins',
    gainMultiplier: 0.85,
  },
  pick_up: {
    defaultFile: 'pick-up.mp3',
    description: 'Выбор скина в апгрейдере (pick-up.mp3)',
    gainMultiplier: 1.0,
  },
  upgrade_start: {
    defaultFile: 'slot-result2.mp3',
    description: 'Нажатие на кнопку апгрейда (slot-result2.mp3)',
    gainMultiplier: 1.0,
  },
};
