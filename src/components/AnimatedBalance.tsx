import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface AnimatedBalanceProps {
  value: number;
  className?: string;
}

export function AnimatedBalance({ value, className = '' }: AnimatedBalanceProps) {
  const [displayValue, setDisplayValue] = useState(value);
  const [diff, setDiff] = useState<number | null>(null);
  const prevValueRef = useRef(value);

  useEffect(() => {
    const prev = prevValueRef.current;
    if (prev !== value) {
      const delta = value - prev;
      setDiff(delta);
      const timer = setTimeout(() => setDiff(null), 1400);

      const startTime = performance.now();
      const duration = 500;
      const startVal = prev;

      const updateNumber = (currentTime: number) => {
        const elapsed = currentTime - startTime;
        const progress = Math.min(1, elapsed / duration);
        const ease = 1 - (1 - progress) * (1 - progress);
        const current = startVal + delta * ease;
        setDisplayValue(current);

        if (progress < 1) {
          requestAnimationFrame(updateNumber);
        } else {
          setDisplayValue(value);
        }
      };

      requestAnimationFrame(updateNumber);
      prevValueRef.current = value;

      return () => clearTimeout(timer);
    }
  }, [value]);

  const formatted = displayValue.toLocaleString('ru-RU', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  });

  return (
    <span className={`relative inline-flex items-center gap-1.5 ${className}`}>
      <motion.span
        animate={{
          scale: diff !== null ? [1, 1.08, 1] : 1,
          color:
            diff !== null
              ? diff > 0
                ? ['#ffffff', '#34a86e', '#ffffff']
                : ['#ffffff', '#ef4444', '#ffffff']
              : '#ffffff',
        }}
        transition={{ duration: 0.4 }}
        className="font-mono-num font-bold tracking-tight"
      >
        {formatted}
      </motion.span>

      <AnimatePresence>
        {diff !== null && diff !== 0 && (
          <motion.span
            initial={{ opacity: 0, y: diff > 0 ? 8 : -8, scale: 0.8 }}
            animate={{ opacity: 1, y: diff > 0 ? -16 : 16, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
            className={`absolute left-1/2 -translate-x-1/2 pointer-events-none font-mono-num text-[11px] font-extrabold px-1.5 py-0.5 rounded-[2px] shadow-lg z-30 whitespace-nowrap ${
              diff > 0 ? 'bg-[#26935d] text-white' : 'bg-red-600 text-white'
            }`}
          >
            {diff > 0
              ? `+${diff.toLocaleString('ru-RU', { maximumFractionDigits: 2 })}`
              : diff.toLocaleString('ru-RU', { maximumFractionDigits: 2 })}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
