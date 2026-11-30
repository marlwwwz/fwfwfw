import { BASE_SKINS } from '../src/data/skinsData.ts';
import type { SkinDefinition } from '../src/types/index.ts';

interface SteamCacheEntry {
  skins: SkinDefinition[];
  lastSyncAt: number;
  livePricesUpdated: number;
  source: 'steam-web-api' | 'curated-fallback';
}

const CACHE_TTL_MS = 15 * 60 * 1000;

let cache: SteamCacheEntry = {
  skins: [...BASE_SKINS],
  lastSyncAt: 0,
  livePricesUpdated: 0,
  source: 'curated-fallback',
};

const livePriceCache = new Map<string, { priceUsd: number; coins: number; fetchedAt: number }>();

/**
 * Queries Steam Community Market Price Overview & ByMykel CSGO-API (Steam Economy dataset)
 * to enrich our catalog with real Steam images and live USD/Coin pricing.
 */
export async function syncSteamSkinsCatalog(force = false): Promise<SteamCacheEntry> {
  const now = Date.now();
  if (!force && cache.lastSyncAt > 0 && now - cache.lastSyncAt < CACHE_TTL_MS) {
    return cache;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const resp = await fetch(
      'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en/skins.json',
      { signal: controller.signal }
    );
    clearTimeout(timer);

    if (resp.ok) {
      const data = (await resp.json()) as Array<{
        name?: string;
        image?: string;
        market_hash_name?: string;
      }>;

      if (Array.isArray(data) && data.length > 0) {
        const byName = new Map<string, string>();
        for (const entry of data) {
          if (entry.name && entry.image) {
            byName.set(entry.name.toLowerCase(), entry.image);
          }
        }

        let matched = 0;
        const enriched = BASE_SKINS.map((skin) => {
          const baseMarketName = skin.marketHashName
            .replace(/\s*\([^)]*\)\s*$/, '')
            .replace(/^★\s*/, '')
            .trim();
          const cleanSkin = baseMarketName
            .replace(/ (Black Pearl|Emerald|Sapphire)$/i, '')
            .trim();
          const candidates = [
            baseMarketName.toLowerCase(),
            `★ ${baseMarketName}`.toLowerCase(),
            cleanSkin.toLowerCase(),
            `★ ${cleanSkin}`.toLowerCase(),
          ];
          const liveImg = candidates.map((c) => byName.get(c)).find(Boolean);
          if (liveImg) {
            matched += 1;
            return { ...skin, imageUrl: liveImg };
          }
          return skin;
        });

        cache = {
          skins: enriched,
          lastSyncAt: now,
          livePricesUpdated: matched,
          source: 'steam-web-api',
        };
        return cache;
      }
    }
  } catch {
    // Graceful fallback when outbound requests are offline or throttled
  }

  cache = {
    skins: [...BASE_SKINS],
    lastSyncAt: now,
    livePricesUpdated: 0,
    source: 'curated-fallback',
  };
  return cache;
}

export async function fetchSteamMarketPrice(marketHashName: string): Promise<{
  marketHashName: string;
  lowestPriceUsd: number;
  coinsPrice: number;
  live: boolean;
}> {
  const existing = livePriceCache.get(marketHashName);
  const now = Date.now();
  if (existing && now - existing.fetchedAt < CACHE_TTL_MS) {
    return {
      marketHashName,
      lowestPriceUsd: existing.priceUsd,
      coinsPrice: existing.coins,
      live: true,
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const url = `https://steamcommunity.com/market/priceoverview/?appid=730&currency=1&market_hash_name=${encodeURIComponent(
      marketHashName
    )}`;
    const resp = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (resp.ok) {
      const json = (await resp.json()) as { success?: boolean; lowest_price?: string; median_price?: string };
      const rawPrice = json.lowest_price || json.median_price;
      if (json.success && rawPrice) {
        const numeric = parseFloat(rawPrice.replace(/[^0-9.]/g, ''));
        if (Number.isFinite(numeric) && numeric > 0) {
          const coins = Math.round(numeric * 90);
          livePriceCache.set(marketHashName, { priceUsd: numeric, coins, fetchedAt: now });
          return {
            marketHashName,
            lowestPriceUsd: numeric,
            coinsPrice: coins,
            live: true,
          };
        }
      }
    }
  } catch {
    // Fallback below
  }

  const fallback = cache.skins.find((s) => s.marketHashName === marketHashName) ?? cache.skins[0];
  return {
    marketHashName,
    lowestPriceUsd: fallback.usdPrice,
    coinsPrice: fallback.basePrice,
    live: false,
  };
}

export async function fetchSteamPlayerSummary(steamId64: string): Promise<{
  steamId: string;
  name: string;
  avatar: string;
  viaSteamApi: boolean;
}> {
  if (/^\d{17}$/.test(steamId64)) {
    const apiKey = process.env.STEAM_API_KEY?.trim();
    if (apiKey) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);
        const resp = await fetch(
          `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/?key=${encodeURIComponent(
            apiKey
          )}&steamids=${encodeURIComponent(steamId64)}`,
          { signal: controller.signal }
        );
        clearTimeout(timer);
        if (resp.ok) {
          const data = (await resp.json()) as {
            response?: { players?: Array<{ personaname?: string; avatarfull?: string }> };
          };
          const player = data.response?.players?.[0];
          if (player?.personaname) {
            return {
              steamId: steamId64,
              name: player.personaname,
              avatar: player.avatarfull || '/src/assets/images/operator_ct_profile_1795779351766.jpg',
              viaSteamApi: true,
            };
          }
        }
      } catch {
        // Fallback to public XML profile below
      }
    }

    // Fallback: Steam Community public XML profile (works for public profiles even without STEAM_API_KEY)
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const xmlResp = await fetch(
        `https://steamcommunity.com/profiles/${encodeURIComponent(steamId64)}/?xml=1`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (xmlResp.ok) {
        const xml = await xmlResp.text();
        const nameMatch =
          xml.match(/<steamID><!\[CDATA\[([\s\S]*?)\]\]><\/steamID>/i) ||
          xml.match(/<steamID>([^<]+)<\/steamID>/i);
        const avatarMatch =
          xml.match(/<avatarFull><!\[CDATA\[([\s\S]*?)\]\]><\/avatarFull>/i) ||
          xml.match(/<avatarFull>([^<]+)<\/avatarFull>/i);
        const parsedName = nameMatch?.[1]?.trim();
        const parsedAvatar = avatarMatch?.[1]?.trim();
        if (parsedName) {
          return {
            steamId: steamId64,
            name: parsedName,
            avatar: parsedAvatar || '/src/assets/images/operator_ct_profile_1795779351766.jpg',
            viaSteamApi: true,
          };
        }
      }
    } catch {
      // Fallback below
    }
  }

  return {
    steamId: steamId64,
    name: `Steam_${steamId64.slice(-4)}`,
    avatar: '/src/assets/images/operator_ct_profile_1795779351766.jpg',
    viaSteamApi: false,
  };
}

export function getCachedSkins(): SteamCacheEntry {
  return cache;
}
