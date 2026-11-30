import { useState } from 'react';
import type { RarityTier, WeaponCategory } from '../types';
import { RARITY_META } from '../lib/gameRules';

interface WeaponArtworkProps {
  imageUrl?: string;
  weapon: string;
  skinName: string;
  category: WeaponCategory;
  rarity: RarityTier;
  accentColor: string;
  secondaryColor: string;
  className?: string;
}

export function WeaponArtwork({
  imageUrl,
  weapon,
  skinName,
  category,
  rarity,
  accentColor,
  secondaryColor,
  className = 'w-full h-full',
}: WeaponArtworkProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const rarityInfo = RARITY_META[rarity];

  if (imageUrl && !imgFailed) {
    return (
      <img
        src={imageUrl}
        alt={`${weapon} | ${skinName}`}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setImgFailed(true)}
        className={`object-contain select-none drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)] ${className}`}
      />
    );
  }

  const gradId = `wg_${category}_${weapon.replace(/[^a-zA-Z0-9]/g, '')}_${skinName.replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden select-none ${className}`}
      style={{
        background: `radial-gradient(circle at 50% 45%, ${rarityInfo.bgGlow}, rgba(28,33,40,0.65) 75%)`,
      }}
      aria-label={`${weapon} | ${skinName}`}
    >
      <svg viewBox="0 0 180 100" className="w-4/5 h-4/5 drop-shadow-[0_4px_10px_rgba(0,0,0,0.55)]">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={accentColor} />
            <stop offset="100%" stopColor={secondaryColor} />
          </linearGradient>
        </defs>
        {category === 'knife' && (
          <g fill={`url(#${gradId})`} stroke="#e2e8f0" strokeOpacity="0.45" strokeWidth="1.5">
            <path d="M25,68 C45,56 75,30 142,20 C128,42 98,58 64,66 L48,76 L32,80 Z" />
            <circle cx="38" cy="72" r="5" fill="#1e293b" />
          </g>
        )}
        {category === 'gloves' && (
          <g fill={`url(#${gradId})`} stroke="#e2e8f0" strokeOpacity="0.45" strokeWidth="1.5">
            <path d="M46,78 L42,46 L52,32 L60,46 L65,24 L74,24 L76,46 L83,22 L92,24 L92,46 L101,28 L109,32 L106,54 L118,46 L124,54 L106,78 Z" />
          </g>
        )}
        {category === 'sniper' && (
          <g fill={`url(#${gradId})`} stroke="#e2e8f0" strokeOpacity="0.45" strokeWidth="1.2">
            <rect x="14" y="48" width="152" height="10" rx="2" />
            <path d="M16,58 L46,58 L42,74 L14,74 Z" />
            <rect x="58" y="34" width="44" height="9" rx="3" fill="#0f172a" />
            <rect x="74" y="43" width="10" height="6" fill="#334155" />
            <rect x="120" y="50" width="48" height="4" fill="#475569" />
          </g>
        )}
        {(category === 'rifle' || category === 'shotgun' || category === 'smg') && (
          <g fill={`url(#${gradId})`} stroke="#e2e8f0" strokeOpacity="0.45" strokeWidth="1.2">
            <path d="M20,46 L112,46 L124,52 L156,52 L156,57 L120,57 L108,64 L54,64 L48,76 L20,70 Z" />
            <path d="M72,64 L82,82 L94,79 L86,64 Z" />
            <rect x="64" y="39" width="28" height="6" rx="1.5" fill="#1e293b" />
          </g>
        )}
        {category === 'pistol' && (
          <g fill={`url(#${gradId})`} stroke="#e2e8f0" strokeOpacity="0.45" strokeWidth="1.2">
            <path d="M46,36 L132,36 L132,50 L84,50 L74,78 L54,78 L62,50 L46,50 Z" />
            <rect x="72" y="50" width="16" height="10" rx="2" fill="none" stroke="#94a3b8" strokeWidth="2" />
          </g>
        )}
      </svg>
    </div>
  );
}
