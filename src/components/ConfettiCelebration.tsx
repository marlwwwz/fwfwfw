import { useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';

export interface ConfettiBurst {
  id: number;
  accentColor: string;
  intensity: 'standard' | 'epic';
}

interface ConfettiCelebrationProps {
  burst: ConfettiBurst | null;
  onComplete: () => void;
}

interface ParticleSpec {
  id: number;
  startXvw: number;
  startYvh: number;
  deltaXvw: number;
  peakYvh: number;
  endYvh: number;
  rotateEnd: number;
  width: number;
  height: number;
  shape: 'ribbon' | 'shard' | 'dot';
  color: string;
  delay: number;
  duration: number;
}

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

export function ConfettiCelebration({ burst, onComplete }: ConfettiCelebrationProps) {
  useEffect(() => {
    if (!burst) return;
    const timer = window.setTimeout(() => {
      onComplete();
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [burst, onComplete]);

  const particles = useMemo<ParticleSpec[]>(() => {
    if (!burst) return [];
    const count = burst.intensity === 'epic' ? 58 : 42;
    const palette = [
      burst.accentColor,
      '#2ea066',
      '#f59e0b',
      '#38bdf8',
      '#e4ae39',
      '#f8fafc',
    ];

    return Array.from({ length: count }, (_, idx) => {
      const s1 = seededUnit(burst.id * 101 + idx * 17 + 1);
      const s2 = seededUnit(burst.id * 103 + idx * 29 + 2);
      const s3 = seededUnit(burst.id * 107 + idx * 37 + 3);
      const s4 = seededUnit(burst.id * 109 + idx * 43 + 4);

      const originMode = idx % 3; // left cannon, right cannon, top-center fan
      const startXvw =
        originMode === 0 ? 18 + s1 * 14 : originMode === 1 ? 68 + s1 * 14 : 38 + s1 * 24;
      const startYvh = originMode === 2 ? 12 + s2 * 10 : 54 + s2 * 14;

      const deltaXvw =
        originMode === 0
          ? 12 + s3 * 36
          : originMode === 1
          ? -(12 + s3 * 36)
          : (s3 - 0.5) * 52;

      const peakYvh = startYvh - (28 + s4 * 26);
      const endYvh = 104 + s2 * 14;

      const shapes: ParticleSpec['shape'][] = ['ribbon', 'shard', 'dot'];
      const shape = shapes[idx % shapes.length];
      const width = shape === 'dot' ? 7 : shape === 'shard' ? 9 : 11;
      const height = shape === 'dot' ? 7 : shape === 'shard' ? 9 : 5;

      return {
        id: idx,
        startXvw,
        startYvh,
        deltaXvw,
        peakYvh,
        endYvh,
        rotateEnd: (s4 > 0.5 ? 1 : -1) * (280 + s1 * 420),
        width,
        height,
        shape,
        color: palette[idx % palette.length],
        delay: (idx % 10) * 0.025,
        duration: 1.55 + s3 * 0.75,
      };
    });
  }, [burst]);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[70] pointer-events-none overflow-hidden"
    >
      <AnimatePresence>
        {burst && (
          <motion.div
            key={burst.id}
            data-testid="confetti-celebration"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="absolute inset-0"
          >
            {/* Subtle radial celebration flash */}
            <motion.div
              initial={{ opacity: 0.4, scale: 0.75 }}
              animate={{ opacity: 0, scale: 1.35 }}
              transition={{ duration: 0.75, ease: 'easeOut' }}
              className="absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 w-[360px] h-[360px] rounded-full"
              style={{
                background: `radial-gradient(circle, ${burst.accentColor}44 0%, transparent 70%)`,
              }}
            />

            {particles.map((p) => (
              <motion.span
                key={p.id}
                initial={{
                  x: `${p.startXvw}vw`,
                  y: `${p.startYvh}vh`,
                  scale: 0.35,
                  rotate: 0,
                  opacity: 0,
                }}
                animate={{
                  x: [
                    `${p.startXvw}vw`,
                    `${p.startXvw + p.deltaXvw * 0.55}vw`,
                    `${p.startXvw + p.deltaXvw}vw`,
                  ],
                  y: [`${p.startYvh}vh`, `${p.peakYvh}vh`, `${p.endYvh}vh`],
                  scale: [0.4, 1.15, 0.85],
                  rotate: [0, p.rotateEnd * 0.45, p.rotateEnd],
                  opacity: [0, 1, 1, 0],
                }}
                transition={{
                  duration: p.duration,
                  delay: p.delay,
                  ease: [0.16, 0.84, 0.32, 1],
                  times: [0, 0.32, 0.82, 1],
                }}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: p.width,
                  height: p.height,
                  backgroundColor: p.color,
                  borderRadius:
                    p.shape === 'dot' ? '9999px' : p.shape === 'shard' ? '1px' : '2px',
                  boxShadow: `0 0 8px ${p.color}66`,
                  willChange: 'transform, opacity',
                }}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
