import {
  Briefcase,
  ChevronsUp,
  FileText,
  Play,
  Settings,
  User,
  Volume2,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { AppView } from '../types';
import type { ProfileTab } from '../lib/routes';
import { BrownBearLogo } from './BrandAssets';

interface LeftSidebarProps {
  activeView: AppView;
  profileTab?: ProfileTab;
  onNavigate: (view: AppView) => void;
  onNavigateProfileTab?: (tab: ProfileTab) => void;
  onOpenSettings: () => void;
}

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  icon: typeof Play;
  badge?: string;
  ribbon?: string;
}> = [
  { id: 'home', label: 'Главная', icon: Play },
  { id: 'cases', label: 'Кейсы', icon: Briefcase },
  { id: 'upgrader', label: 'Апгрейдер', icon: ChevronsUp, badge: 'ОБНОВЛЕНО' },
  { id: 'contracts', label: 'Контракты', icon: FileText },
];

export function LeftSidebar({
  activeView,
  profileTab = 'inventory',
  onNavigate,
  onNavigateProfileTab,
  onOpenSettings,
}: LeftSidebarProps) {
  const isProfileInventoryActive = activeView === 'profile' && profileTab !== 'settings';
  const isSettingsPageActive = activeView === 'profile' && profileTab === 'settings';

  return (
    <>
      {/* Desktop Left Navigation Rail (4K Obsidian Glass Rail) */}
      <aside
        aria-label="Основная навигация"
        className="hidden md:flex flex-col items-center w-[72px] shrink-0 bg-gradient-to-b from-[#1e222a]/95 via-[#181b22]/96 to-[#13151b]/98 backdrop-blur-2xl border-r border-white/[0.08] shadow-[12px_0_40px_-14px_rgba(0,0,0,0.85)] select-none z-30 h-screen sticky top-0"
      >
        <div className="w-full h-[64px] border-b border-white/[0.07] flex items-center justify-center mb-4 relative">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-label="BROWNBEAR Главная"
            className="flex flex-col items-center group cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2ea066] rounded-[3px] px-1.5 py-1 hover:scale-105 active:scale-95 transition-transform duration-150"
          >
            <BrownBearLogo />
          </button>
        </div>

        <nav className="flex-1 flex flex-col items-center gap-3 w-full px-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                title={item.label}
                className={`group bb-tactile relative w-full h-11 rounded-[4px] flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2ea066] ${
                  active
                    ? 'text-white bg-gradient-to-r from-white/[0.11] to-white/[0.04] border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_18px_-8px_rgba(0,0,0,0.8)]'
                    : 'text-[#8e95a2] hover:text-white hover:bg-white/[0.05] border border-transparent hover:border-white/[0.06]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-active-bar"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute left-0 inset-y-2 w-[2.5px] rounded-r-full bg-gradient-to-b from-[#6ee7b7] via-[#30b071] to-[#10b981] shadow-[0_0_10px_rgba(48,176,113,0.9)]"
                  />
                )}
                {item.badge && (
                  <span className="absolute -top-2 px-1.5 py-[1px] rounded-[2px] text-[8px] font-extrabold tracking-wider bg-gradient-to-r from-[#ea580c] to-[#f97316] text-white leading-tight shadow-[0_4px_10px_rgba(234,88,12,0.5)]">
                    {item.badge}
                  </span>
                )}
                {item.ribbon && (
                  <span className="pointer-events-none absolute -left-1 -bottom-1 -rotate-12 px-1.5 py-[1px] rounded-[2px] bg-[#d93829] text-[8px] font-extrabold tracking-widest text-white shadow-md z-10">
                    {item.ribbon}
                  </span>
                )}
                {item.id === 'home' ? (
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-150 ${
                      active
                        ? 'bg-gradient-to-b from-white to-[#cfd6e2] text-[#15181e] shadow-[0_0_18px_rgba(255,255,255,0.3)]'
                        : 'bg-white/[0.09] text-slate-300 group-hover:bg-white/[0.16] group-hover:text-white group-hover:scale-105'
                    }`}
                  >
                    <Icon className="w-4 h-4 fill-current ml-0.5" />
                  </span>
                ) : (
                  <Icon
                    className={`w-5 h-5 transition-transform duration-150 group-hover:scale-110 ${
                      active ? 'text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.4)]' : ''
                    }`}
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="py-3 border-t border-white/[0.07] w-full px-2 flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onNavigateProfileTab ? onNavigateProfileTab('inventory') : onNavigate('profile')
            }
            aria-label="Инвентарь и профиль"
            aria-current={isProfileInventoryActive ? 'page' : undefined}
            title="Инвентарь и профиль"
            className={`group bb-tactile relative w-full h-11 rounded-[4px] flex items-center justify-center cursor-pointer ${
              isProfileInventoryActive
                ? 'bg-gradient-to-r from-white/[0.11] to-white/[0.04] border border-white/[0.12] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
                : 'text-[#8e95a2] hover:text-white hover:bg-white/[0.05] border border-transparent hover:border-white/[0.06]'
            }`}
          >
            {isProfileInventoryActive && (
              <motion.span
                layoutId="sidebar-active-bar"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute left-0 inset-y-2 w-[2.5px] rounded-r-full bg-gradient-to-b from-[#6ee7b7] via-[#30b071] to-[#10b981] shadow-[0_0_10px_rgba(48,176,113,0.9)]"
              />
            )}
            <User className="w-5 h-5 transition-transform duration-150 group-hover:scale-110" />
          </button>
          <button
            type="button"
            onClick={() =>
              onNavigateProfileTab ? onNavigateProfileTab('settings') : onNavigate('profile')
            }
            aria-label="Настройки"
            aria-current={isSettingsPageActive ? 'page' : undefined}
            title="Настройки"
            className={`group bb-tactile relative w-full h-10 rounded-[4px] flex items-center justify-center cursor-pointer ${
              isSettingsPageActive
                ? 'bg-gradient-to-r from-white/[0.11] to-white/[0.04] border border-white/[0.12] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
                : 'text-[#8e95a2] hover:text-white hover:bg-white/[0.05] border border-transparent hover:border-white/[0.06]'
            }`}
          >
            {isSettingsPageActive && (
              <motion.span
                layoutId="sidebar-active-bar"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute left-0 inset-y-2 w-[2.5px] rounded-r-full bg-gradient-to-b from-[#6ee7b7] via-[#30b071] to-[#10b981] shadow-[0_0_10px_rgba(48,176,113,0.9)]"
              />
            )}
            <Settings className="w-5 h-5 transition-transform duration-200 group-hover:rotate-45" />
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Быстрые настройки звука и языка"
            title="Звук и язык"
            className="group bb-tactile w-full h-9 rounded-[4px] flex items-center justify-center text-[#8e95a2] hover:text-white hover:bg-white/[0.05] border border-transparent hover:border-white/[0.06] cursor-pointer"
          >
            <Volume2 className="w-4 h-4 transition-transform duration-150 group-hover:scale-110" />
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar (<15% viewport height) */}
      <nav
        aria-label="Мобильная навигация"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-[#171a21]/95 backdrop-blur-xl border-t border-white/[0.09] shadow-[0_-10px_30px_rgba(0,0,0,0.75)] flex items-center justify-around px-1"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-label={item.label}
              className={`bb-tactile flex flex-col items-center justify-center min-w-[44px] min-h-[44px] px-1.5 rounded-[4px] ${
                active ? 'text-[#34a86e] bg-white/[0.06]' : 'text-[#8e95a2] hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] mt-0.5 whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() =>
            onNavigateProfileTab ? onNavigateProfileTab('inventory') : onNavigate('profile')
          }
          aria-label="Профиль"
          className={`bb-tactile flex flex-col items-center justify-center min-w-[44px] min-h-[44px] px-1.5 rounded-[4px] ${
            activeView === 'profile' ? 'text-[#34a86e] bg-white/[0.06]' : 'text-[#8e95a2] hover:text-white'
          }`}
        >
          <User className="w-4 h-4" />
          <span className="text-[10px] mt-0.5 whitespace-nowrap">Профиль</span>
        </button>
      </nav>
    </>
  );
}
