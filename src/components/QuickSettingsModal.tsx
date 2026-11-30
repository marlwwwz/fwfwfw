import { useEffect, useState } from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useSoundEffects } from '../hooks/useSoundEffects';

interface QuickSettingsModalProps {
  open: boolean;
  language: 'RU' | 'EN';
  soundEnabled: boolean;
  volume: number;
  onClose: () => void;
  onSave: (language: 'RU' | 'EN', soundEnabled: boolean, volume: number) => Promise<void>;
}

export function QuickSettingsModal({
  open,
  language,
  soundEnabled,
  volume,
  onClose,
  onSave,
}: QuickSettingsModalProps) {
  const { setSoundEnabledState, setSoundVolumeState, triggerSound } = useSoundEffects();
  const [lang, setLang] = useState<'RU' | 'EN'>(language);
  const [enabled, setEnabled] = useState(soundEnabled);
  const [vol, setVol] = useState(volume);

  useEffect(() => {
    if (open) {
      setLang(language);
      setEnabled(soundEnabled);
      setVol(volume);
    }
  }, [open, language, soundEnabled, volume]);

  const handleToggle = () => {
    const next = !enabled;
    setEnabled(next);
    setSoundEnabledState(next);
    if (next) {
      triggerSound('coin');
    }
  };

  const handleSave = async () => {
    setSoundEnabledState(enabled);
    setSoundVolumeState(vol);
    await onSave(lang, enabled, vol);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Настройки звука и языка"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="w-full max-w-md rounded-[6px] bb-modal-4k p-5 space-y-4 relative overflow-hidden"
          >
            <header className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-[4px] bb-slot-3d flex items-center justify-center text-[#34d399]">
                  {enabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                </div>
                <h2 className="text-base font-bold text-white uppercase tracking-wide">
                  Настройки
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть настройки"
                className="bb-tactile w-8 h-8 rounded-[4px] bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            <div className="space-y-1.5 text-xs">
              <label className="font-semibold text-slate-300">Язык</label>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as 'RU' | 'EN')}
                className="w-full px-3 py-2.5 rounded-[4px] bb-input text-white"
              >
                <option value="RU">RU — Русский</option>
                <option value="EN">EN — English</option>
              </select>
            </div>

            <div className="flex items-center justify-between rounded-[4px] bb-slot-3d px-3.5 py-3 text-xs">
              <div className="flex items-center gap-2.5">
                {enabled ? (
                  <Volume2 className="w-4 h-4 text-[#34d399]" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                )}
                <div>
                  <div className="font-semibold text-white">Звуковые эффекты</div>
                  <div className="text-[11px] text-slate-400">
                    {enabled ? 'Кейсы, апгрейды и контракты озвучены' : 'Звуковые сигналы отключены'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                aria-label="Переключить звуковые эффекты"
                onClick={handleToggle}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-all cursor-pointer ${
                  enabled
                    ? 'bg-[#2ea066] shadow-[0_0_16px_rgba(46,160,102,0.55)]'
                    : 'bg-[#353d4a]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    enabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div
              className={`space-y-2 text-xs transition-opacity p-3 rounded-[4px] bb-slot-3d ${
                enabled ? 'opacity-100' : 'opacity-45'
              }`}
            >
              <div className="flex justify-between">
                <span className="font-semibold text-slate-300">Громкость звуковых эффектов</span>
                <span className="font-mono-num text-[#34d399] font-bold">
                  {Math.round(vol * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                disabled={!enabled}
                value={vol}
                onChange={(e) => {
                  const nextVol = Number(e.target.value);
                  setVol(nextVol);
                  setSoundVolumeState(nextVol);
                }}
                aria-label="Громкость звуковых эффектов"
                className="w-full accent-[#2ea066] cursor-pointer"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={handleSave}
                className="bb-btn-emerald bb-cta-shine bb-tactile flex-1 py-2.5 rounded-[4px] text-white text-xs font-bold uppercase cursor-pointer"
              >
                Сохранить
              </button>
              <button
                type="button"
                onClick={onClose}
                className="bb-tactile px-4 py-2.5 rounded-[4px] bg-[#2a303b] hover:bg-[#353d4a] border border-white/[0.08] text-xs font-bold text-white uppercase cursor-pointer"
              >
                Закрыть
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
