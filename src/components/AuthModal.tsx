import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Loader2, Shield, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { UserProfile } from '../types';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSteamAuthenticated: (session: { token: string; user: UserProfile }) => void;
}

interface SteamUrlResponse {
  url: string;
  sid: string;
  steamApiConfigured: boolean;
}

export function AuthModal({ open, onClose, onSteamAuthenticated }: AuthModalProps) {
  const [steamUrlData, setSteamUrlData] = useState<SteamUrlResponse | null>(null);
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [waitingSteam, setWaitingSteam] = useState(false);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const completedRef = useRef(false);
  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const fetchFreshSteamUrl = async (): Promise<SteamUrlResponse | null> => {
    setLoadingUrl(true);
    setErrorMsg(null);
    try {
      const resp = await fetch(
        `/api/auth/steam/url?origin=${encodeURIComponent(window.location.origin)}`
      );
      if (!resp.ok) {
        throw new Error('Не удалось сформировать ссылку входа Steam');
      }
      const data = (await resp.json()) as SteamUrlResponse;
      setSteamUrlData(data);
      return data;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ошибка подготовки Steam OpenID');
      return null;
    } finally {
      setLoadingUrl(false);
    }
  };

  useEffect(() => {
    if (!open) {
      stopPolling();
      setWaitingSteam(false);
      setPopupBlocked(false);
      setErrorMsg(null);
      completedRef.current = false;
      return;
    }

    completedRef.current = false;
    void fetchFreshSteamUrl();

    const completeAuth = (token: string, user: UserProfile, snapshot?: string) => {
      if (completedRef.current) return;
      completedRef.current = true;
      stopPolling();
      setWaitingSteam(false);
      if (snapshot) {
        try {
          window.localStorage.setItem('bb_user_snapshot', snapshot);
        } catch {
          // Ignore storage quota errors
        }
      }
      onSteamAuthenticated({ token, user });
      onClose();
    };

    const handleWindowMessage = (event: MessageEvent) => {
      const origin = event.origin;
      if (
        origin &&
        !origin.endsWith('.netlify.app') &&
        !origin.endsWith('.run.app') &&
        !origin.includes('localhost') &&
        origin !== window.location.origin
      ) {
        return;
      }
      const data = event.data as
        | { type?: string; token?: string; user?: UserProfile; snapshot?: string; error?: string }
        | undefined;
      if (!data) return;
      if (data.type === 'STEAM_AUTH_SUCCESS' && data.token && data.user) {
        completeAuth(data.token, data.user, data.snapshot);
      } else if (data.type === 'STEAM_AUTH_ERROR') {
        stopPolling();
        setWaitingSteam(false);
        setErrorMsg(data.error || 'Не удалось авторизоваться через Steam');
      }
    };

    window.addEventListener('message', handleWindowMessage);

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel('brownbear_steam_auth');
        channel.onmessage = (ev: MessageEvent) => {
          const data = ev.data as
            | { type?: string; token?: string; user?: UserProfile; snapshot?: string; error?: string }
            | undefined;
          if (!data) return;
          if (data.type === 'STEAM_AUTH_SUCCESS' && data.token && data.user) {
            completeAuth(data.token, data.user, data.snapshot);
          } else if (data.type === 'STEAM_AUTH_ERROR') {
            stopPolling();
            setWaitingSteam(false);
            setErrorMsg(data.error || 'Не удалось авторизоваться через Steam');
          }
        };
      }
    } catch {
      // Ignore BroadcastChannel unavailability
    }

    return () => {
      stopPolling();
      window.removeEventListener('message', handleWindowMessage);
      try {
        channel?.close();
      } catch {
        // Ignore
      }
    };
  }, [open, onClose, onSteamAuthenticated]);

  const startStatusPolling = (sid: string) => {
    stopPolling();
    pollTimerRef.current = window.setInterval(async () => {
      if (completedRef.current) {
        stopPolling();
        return;
      }
      try {
        const resp = await fetch(`/api/auth/steam/status?sid=${encodeURIComponent(sid)}`);
        if (!resp.ok) return;
        const data = (await resp.json()) as {
          status: 'pending' | 'complete' | 'error' | 'expired';
          token?: string;
          user?: UserProfile;
          error?: string;
        };
        if (data.status === 'complete' && data.token && data.user) {
          if (!completedRef.current) {
            completedRef.current = true;
            stopPolling();
            setWaitingSteam(false);
            onSteamAuthenticated({ token: data.token, user: data.user });
            onClose();
          }
        } else if (data.status === 'error') {
          stopPolling();
          setWaitingSteam(false);
          setErrorMsg(data.error || 'Ошибка входа через Steam');
        } else if (data.status === 'expired') {
          stopPolling();
          setWaitingSteam(false);
        }
      } catch {
        // Ignore transient poll errors while waiting
      }
    }, 1200);
  };

  const handleOpenSteam = async () => {
    setErrorMsg(null);
    setPopupBlocked(false);

    let urlData = steamUrlData;
    if (!urlData) {
      urlData = await fetchFreshSteamUrl();
      if (!urlData) return;
    }

    setWaitingSteam(true);
    startStatusPolling(urlData.sid);

    const popup = window.open(
      urlData.url,
      'brownbear_steam_auth',
      'width=860,height=740,menubar=no,toolbar=no,status=no'
    );

    if (!popup || popup.closed) {
      setPopupBlocked(true);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Вход через Steam"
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
            className="w-full max-w-md rounded-[6px] bb-modal-4k p-6 space-y-5 relative overflow-hidden"
          >
            <div
              className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[320px] h-[180px] rounded-full blur-3xl opacity-35"
              style={{
                background:
                  'radial-gradient(circle, rgba(48, 176, 113, 0.45) 0%, rgba(56, 189, 248, 0.2) 55%, transparent 75%)',
              }}
            />

            <header className="flex items-center justify-between relative z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-[4px] bb-slot-3d border border-emerald-400/25 flex items-center justify-center shadow-lg">
                  <Shield className="w-5 h-5 text-[#34d399]" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white uppercase tracking-wider">
                    Вход через Steam
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Официальный Steam OpenID · BROWNBEAR
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть"
                className="bb-tactile w-8 h-8 rounded-[4px] bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            {errorMsg && (
              <div
                role="alert"
                className="p-3 rounded-[4px] bg-red-500/15 border border-red-500/40 text-xs text-red-200 relative z-10"
              >
                {errorMsg}
              </div>
            )}

            <div className="space-y-4 relative z-10">
              <p className="text-xs text-slate-300 leading-relaxed">
                Нажмите на кнопку ниже, чтобы перейти на официальную страницу входа{' '}
                <span className="text-white font-semibold">steamcommunity.com</span>. После подтверждения
                сайт автоматически загрузит ваш никнейм и аватар Steam в профиль.
              </p>

              <button
                type="button"
                onClick={handleOpenSteam}
                disabled={loadingUrl}
                className="bb-cta-shine bb-tactile w-full py-3.5 px-4 rounded-[4px] bg-gradient-to-r from-[#192330] via-[#233b50] to-[#2c5370] hover:from-[#1f2d3e] hover:to-[#346487] border border-sky-300/25 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2.5 shadow-[0_14px_30px_-10px_rgba(42,107,156,0.65)] cursor-pointer disabled:opacity-50"
              >
                {loadingUrl ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Подготовка Steam OpenID...</span>
                  </>
                ) : (
                  <>
                    <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
                      <path d="M11.95 2C6.46 2 2 6.33 2 11.66c0 4.3 2.84 7.95 6.74 9.21l1.52-3.15c-1.3-.57-2.22-1.91-2.22-3.47 0-2.09 1.7-3.79 3.79-3.79 1.05 0 2.01.43 2.68 1.13l2.5-1.22-.64-2.52 2.45-1.85c.14-.02.28-.04.42-.04 1.48 0 2.68 1.2 2.68 2.68 0 1.48-1.2 2.68-2.68 2.68-.45 0-.87-.12-1.24-.33l-2.45 1.84.64 2.52-2.5 1.22c-.67-.7-1.63-1.13-2.68-1.13-2.64 0-4.79 2.15-4.79 4.79 0 .52.09 1.02.25 1.49C8.36 21.6 10.1 22 11.95 22c5.49 0 9.95-4.33 9.95-9.66S17.44 2 11.95 2z" />
                    </svg>
                    <span>Войти через Steam</span>
                  </>
                )}
              </button>

              {waitingSteam && (
                <div className="p-3 rounded-[4px] bb-slot-3d border border-[#34a86e]/40 text-xs text-slate-200 space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-[#34d399]">
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>Ожидаем подтверждения входа в окне Steam...</span>
                  </div>
                  {popupBlocked && steamUrlData && (
                    <p className="text-[11px] text-amber-200">
                      Браузер заблокировал всплывающее окно. Нажмите на ссылку ниже, чтобы открыть Steam в
                      новой вкладке:
                    </p>
                  )}
                  {steamUrlData && (
                    <a
                      href={steamUrlData.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => startStatusPolling(steamUrlData.sid)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#60a5fa] hover:text-white underline"
                    >
                      <span>Открыть страницу входа Steam</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {typeof window !== 'undefined' &&
                    window.location.hostname.startsWith('ais-dev-') && (
                      <p className="text-[11px] text-slate-400 leading-relaxed pt-1 border-t border-white/10">
                        Если после входа в Steam браузер открывает <span className="text-slate-200">applet-auth-bridge 403</span>, это ограничение приватного превью Google AI Studio (<code className="text-slate-300">ais-dev</code>). На опубликованной ссылке приложения (<code className="text-slate-300">ais-pre</code>) возврат из Steam работает напрямую.
                      </p>
                    )}
                </div>
              )}
            </div>

            <footer className="pt-3 border-t border-white/10 text-[11px] text-slate-400 text-center relative z-10">
              Авторизация проходит напрямую на стороне Steam (OpenID 2.0). Ввод чужих ID или паролей отключён.
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
