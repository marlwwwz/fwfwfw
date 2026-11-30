import type { CSSProperties } from 'react';
import { ThreeChickenBackdrop } from './ThreeChickenBackdrop';

export function BrownBearLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="inline-flex flex-col items-center select-none leading-none">
      <div className="relative flex flex-col items-center">
        <span
          className={`font-display font-bold tracking-[0.06em] text-white uppercase ${
            compact ? 'text-[13px]' : 'text-[15px]'
          }`}
        >
          BROWN
        </span>
        <span
          className={`font-display font-bold tracking-[0.11em] text-[#cbd5e1] uppercase -mt-0.5 ${
            compact ? 'text-[14px]' : 'text-[16px]'
          }`}
        >
          BEAR
        </span>
        <svg
          viewBox="0 0 64 28"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-90"
        >
          <path
            d="M12 24 L26 4 M20 26 L36 3 M29 25 L43 6"
            stroke="#e0533c"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
}

export function BearCoinIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 ${className}`}>
      <circle cx="12" cy="12" r="10.5" fill="#d4d8e0" stroke="#9aa2b1" strokeWidth="1.2" />
      <circle cx="8" cy="8.4" r="2.05" fill="#232730" />
      <circle cx="16" cy="8.4" r="2.05" fill="#232730" />
      <circle cx="12" cy="13.2" r="4.9" fill="#232730" />
      <circle cx="10.3" cy="12.1" r="0.9" fill="#e5e9f0" />
      <circle cx="13.7" cy="12.1" r="0.9" fill="#e5e9f0" />
      <ellipse cx="12" cy="14.4" rx="1.65" ry="1.15" fill="#e5e9f0" />
    </svg>
  );
}

export function ChickenCoinIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 ${className}`}>
      <path
        d="M14.5 4.5c1.5 0 2.6 1.1 2.6 2.6 0 .4-.1.8-.3 1.2l2.1 1.1-2.1 1c-.4 3.4-2.8 6.1-6.2 6.1-2.9 0-5.1-1.9-5.6-4.7-.2-1.1.3-2.2 1.2-2.7.7-.4 1.6-.2 2.2.4.7.8 1.6 1.2 2.6 1.2 1.1 0 1.8-.8 1.8-2.1 0-2.3.7-4.1 1.7-4.1z"
        fill="#f59e0b"
      />
      <path
        d="M12.5 3.2c.5-.8 1.6-1 2.2-.3.5-.4 1.4-.2 1.7.5"
        stroke="#fbbf24"
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M9.5 16.5v3M12.5 16.5v3" stroke="#d97706" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function SpringSpectrumCrest({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="spGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="100%" stopColor="#ea580c" />
        </linearGradient>
        <linearGradient id="spCyan" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#67e8f9" />
          <stop offset="100%" stopColor="#2563eb" />
        </linearGradient>
        <linearGradient id="spEmerald" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6ee7b7" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id="spMagenta" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f0abfc" />
          <stop offset="100%" stopColor="#9333ea" />
        </linearGradient>
      </defs>
      {/* Prismatic shards */}
      <polygon points="32,6 39,28 32,42 25,28" fill="url(#spCyan)" opacity="0.95" />
      <polygon points="22,12 29,31 23,43 16,28" fill="url(#spMagenta)" opacity="0.9" />
      <polygon points="42,12 48,28 41,43 35,31" fill="url(#spEmerald)" opacity="0.92" />
      <polygon points="14,22 23,36 18,46 10,33" fill="url(#spGold)" opacity="0.88" />
      <polygon points="50,22 54,33 46,46 41,36" fill="url(#spCyan)" opacity="0.85" />
      {/* Winged Banner Scroll */}
      <path d="M12 41 L32 47 L52 41 L49 51 L32 56 L15 51 Z" fill="#182730" stroke="#7dd3fc" strokeWidth="1.2" />
      <text
        x="32"
        y="50.5"
        textAnchor="middle"
        fill="#e0f2fe"
        fontSize="5.4"
        fontWeight="800"
        fontFamily="Oswald, sans-serif"
        letterSpacing="0.7"
      >
        SPECTRUM
      </text>
    </svg>
  );
}

interface CaseArtwork3DProps {
  boxColor: string;
  emblemColor: string;
  emblemLabel: string;
  imageUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function CaseArtwork3D({
  boxColor,
  emblemColor,
  emblemLabel,
  imageUrl,
  size = 'md',
}: CaseArtwork3DProps) {
  const heightCls = size === 'sm' ? 'h-24' : size === 'lg' ? 'h-36' : 'h-32';
  const crateStyle: CSSProperties = {
    background: `linear-gradient(155deg, ${boxColor} 0%, #12151a 100%)`,
    boxShadow: `0 20px 30px -10px rgba(0,0,0,0.9), 0 0 26px -8px ${emblemColor}66, inset 0 1px 0 rgba(255,255,255,0.24)`,
  };

  if (imageUrl) {
    const isTransparentPng = imageUrl.toLowerCase().split('?')[0].endsWith('.png');
    return (
      <div
        className={`relative w-full ${heightCls} rounded-[2px] overflow-hidden flex items-center justify-center ${
          isTransparentPng ? '' : 'bg-[#181b21] border border-white/[0.08]'
        }`}
      >
        {/* Subtle colored glow behind the case */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-80 group-hover:opacity-100 transition-opacity duration-300"
          style={{
            background: isTransparentPng
              ? `radial-gradient(ellipse 74% 64% at 50% 52%, ${emblemColor}55 0%, ${emblemColor}20 44%, transparent 74%)`
              : `radial-gradient(ellipse at 50% 92%, ${emblemColor}38 0%, transparent 65%)`,
          }}
        />
        <img
          src={imageUrl}
          alt={emblemLabel}
          referrerPolicy="no-referrer"
          loading="lazy"
          className={`relative z-10 w-full h-full transition-transform duration-300 ease-out ${
            isTransparentPng
              ? 'object-contain object-center scale-[1.16] group-hover:scale-[1.23]'
              : 'object-cover object-center group-hover:scale-105'
          }`}
          style={
            isTransparentPng
              ? {
                  filter: `drop-shadow(0 0 12px ${emblemColor}40) drop-shadow(0 8px 12px rgba(0,0,0,0.45))`,
                }
              : undefined
          }
        />
        {!isTransparentPng && (
          <div
            className="pointer-events-none absolute inset-0 z-10"
            style={{
              background:
                'linear-gradient(180deg, rgba(16,18,24,0.08) 0%, rgba(16,18,24,0.52) 100%)',
            }}
          />
        )}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[2.5px]"
          style={{
            backgroundColor: emblemColor,
            boxShadow: `0 0 8px ${emblemColor}70`,
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative w-full ${heightCls} rounded-[2px] overflow-hidden flex items-center justify-center bg-gradient-to-b from-[#494e58] via-[#343840] to-[#22252b] border border-white/[0.06]`}
    >
      {/* Overhead studio spotlight & colored floor glow */}
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background: `radial-gradient(ellipse at 50% 25%, rgba(255,255,255,0.12) 0%, transparent 55%), radial-gradient(ellipse at 50% 88%, ${emblemColor}44 0%, transparent 72%)`,
        }}
      />

      {/* Isometric 3D Military Case */}
      <div
        className={`relative flex flex-col items-center group-hover:-translate-y-1 group-hover:scale-[1.04] transition-transform duration-300 ease-out ${
          size === 'sm' ? 'scale-[0.72]' : ''
        }`}
      >
        {/* Top Lid Lip */}
        <div
          className="w-[106px] h-3 rounded-t-[3px] border-x border-t border-white/25 relative z-10 flex items-center justify-around px-3"
          style={{
            background: `linear-gradient(90deg, rgba(255,255,255,0.16), ${boxColor}, rgba(0,0,0,0.45))`,
          }}
        >
          <span className="w-3.5 h-1 rounded-full bg-slate-200/75" />
          <span className="w-6 h-1 rounded-full bg-black/55" />
          <span className="w-3.5 h-1 rounded-full bg-slate-200/75" />
        </div>

        {/* Main Case Body */}
        <div
          className="relative w-[114px] h-[66px] rounded-b-[3px] border border-white/20 flex flex-col items-center justify-center px-2"
          style={crateStyle}
        >
          {/* Latches */}
          <span className="absolute -top-1 left-3.5 w-2.5 h-4 rounded-[2px] bg-gradient-to-b from-slate-200 to-slate-500 border border-black/50 shadow" />
          <span className="absolute -top-1 right-3.5 w-2.5 h-4 rounded-[2px] bg-gradient-to-b from-slate-200 to-slate-500 border border-black/50 shadow" />

          {/* Corner Reinforcements */}
          <span className="absolute bottom-0 left-0 w-2.5 h-2.5 border-l-2 border-b-2 border-white/30 rounded-bl-[2px]" />
          <span className="absolute bottom-0 right-0 w-2.5 h-2.5 border-r-2 border-b-2 border-white/30 rounded-br-[2px]" />

          {/* Emblem crest removed */}

          <div className="mt-1 flex items-center gap-1 text-[8px] font-display font-bold tracking-[0.18em] text-[#e0533c] uppercase">
            <span>BROWNBEAR</span>
          </div>
        </div>

        <div className="w-[98px] h-2.5 -mt-1 rounded-full bg-black/75 blur-[3px]" />
      </div>
    </div>
  );
}

export function WarehouseBackdrop({
  blurred,
  showChicken = false,
}: {
  blurred: boolean;
  showChicken?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 bg-[#181a1f]"
    >
      <img
        src="/src/assets/images/bg_warehouse_hangar_1795779349665.webp"
        alt=""
        className={`w-full h-full object-cover object-center transition-all duration-500 will-change-transform ${
          blurred
            ? 'scale-105 blur-[22px] brightness-[0.52] saturate-[0.72]'
            : 'scale-100 blur-0 brightness-[0.86] contrast-[1.06] saturate-[0.85]'
        }`}
      />
      {/* Neutral obsidian-steel atmospheric scrim (zero blue tint, matches SkinBro charcoal glass) */}
      <div
        className="absolute inset-0"
        style={{
          background: blurred
            ? 'radial-gradient(circle at 52% 38%, rgba(36, 40, 48, 0.35) 0%, rgba(20, 22, 27, 0.88) 100%)'
            : 'linear-gradient(90deg, rgba(19, 21, 26, 0.68) 0%, rgba(19, 21, 26, 0.2) 48%, rgba(19, 21, 26, 0.28) 100%), linear-gradient(180deg, rgba(19, 21, 26, 0.2) 0%, rgba(19, 21, 26, 0) 45%, rgba(18, 20, 25, 0.74) 100%)',
        }}
      />
      <ThreeChickenBackdrop visible={showChicken && !blurred} />
    </div>
  );
}

export function WeaponSilhouette({ className = 'w-24 h-12' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 84"
      aria-hidden="true"
      className={`text-white/[0.11] fill-current ${className}`}
    >
      <path d="M12 40h28l8-6h46l6-6h26l4 6h44l10-4v9l-10 3h-16l-6 5h-22l-8 13-11 2-4-15H92l-6 14-10 1-2-15H55l-7 10-32 10-4-8 16-11-16-2z" />
      <rect x="96" y="18" width="22" height="5" rx="1.5" />
    </svg>
  );
}

export function CountryFlagIcon({
  code,
}: {
  code: 'RUB' | 'BYN' | 'KZT' | 'UZS' | 'AZN' | 'UAH' | 'USD' | 'EUR';
}) {
  if (code === 'RUB') {
    return (
      <svg viewBox="0 0 24 16" className="w-5 h-3.5 rounded-[2px] shrink-0" aria-hidden="true">
        <rect width="24" height="5.4" fill="#ffffff" />
        <rect y="5.3" width="24" height="5.4" fill="#1d4ed8" />
        <rect y="10.6" width="24" height="5.4" fill="#dc2626" />
      </svg>
    );
  }
  if (code === 'BYN') {
    return (
      <svg viewBox="0 0 24 16" className="w-5 h-3.5 rounded-[2px] shrink-0" aria-hidden="true">
        <rect width="24" height="10.5" fill="#dc2626" />
        <rect y="10.5" width="24" height="5.5" fill="#16a34a" />
        <rect width="3.5" height="16" fill="#ffffff" />
      </svg>
    );
  }
  if (code === 'KZT') {
    return (
      <svg viewBox="0 0 24 16" className="w-5 h-3.5 rounded-[2px] shrink-0" aria-hidden="true">
        <rect width="24" height="16" fill="#0ea5e9" />
        <circle cx="12" cy="8" r="3" fill="#facc15" />
      </svg>
    );
  }
  if (code === 'UZS') {
    return (
      <svg viewBox="0 0 24 16" className="w-5 h-3.5 rounded-[2px] shrink-0" aria-hidden="true">
        <rect width="24" height="5.2" fill="#0284c7" />
        <rect y="5.2" width="24" height="5.6" fill="#ffffff" />
        <rect y="10.8" width="24" height="5.2" fill="#16a34a" />
      </svg>
    );
  }
  if (code === 'UAH') {
    return (
      <svg viewBox="0 0 24 16" className="w-5 h-3.5 rounded-[2px] shrink-0" aria-hidden="true">
        <rect width="24" height="8" fill="#2563eb" />
        <rect y="8" width="24" height="8" fill="#facc15" />
      </svg>
    );
  }
  if (code === 'EUR') {
    return (
      <svg viewBox="0 0 24 16" className="w-5 h-3.5 rounded-[2px] shrink-0" aria-hidden="true">
        <rect width="24" height="16" fill="#1d4ed8" />
        <circle cx="12" cy="8" r="4" fill="none" stroke="#facc15" strokeWidth="1.2" strokeDasharray="1.5 1.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 16" className="w-5 h-3.5 rounded-[2px] shrink-0" aria-hidden="true">
      <rect width="24" height="16" fill="#dc2626" />
      <rect y="2" width="24" height="2" fill="#fff" />
      <rect y="6" width="24" height="2" fill="#fff" />
      <rect y="10" width="24" height="2" fill="#fff" />
      <rect y="14" width="24" height="2" fill="#fff" />
      <rect width="10" height="8.5" fill="#1e3a8a" />
    </svg>
  );
}
