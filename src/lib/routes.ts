import type { AppView } from '../types';

export type ProfileTab = 'inventory' | 'profile' | 'history' | 'settings' | 'verification';

export interface ParsedRoute {
  view: AppView;
  selectedCaseId: string | null;
  profileTab: ProfileTab;
}

const PROFILE_TAB_TO_PATH: Record<ProfileTab, string> = {
  inventory: '/inventory',
  profile: '/profile',
  settings: '/settings',
  verification: '/verification',
  history: '/history',
};

export function parseAppRoute(pathname: string): ParsedRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const lower = clean.toLowerCase();

  if (lower === '/' || lower === '/home') {
    return { view: 'home', selectedCaseId: null, profileTab: 'inventory' };
  }

  if (lower === '/cases') {
    return { view: 'cases', selectedCaseId: null, profileTab: 'inventory' };
  }

  if (lower.startsWith('/cases/')) {
    const rawId = clean.slice('/cases/'.length).split('/')[0] || '';
    const decoded = rawId ? decodeURIComponent(rawId) : null;
    return { view: 'cases', selectedCaseId: decoded || null, profileTab: 'inventory' };
  }

  if (lower === '/upgrader' || lower === '/upgrade') {
    return { view: 'upgrader', selectedCaseId: null, profileTab: 'inventory' };
  }

  if (lower === '/contracts' || lower === '/contract') {
    return { view: 'contracts', selectedCaseId: null, profileTab: 'inventory' };
  }

  if (lower === '/inventory') {
    return { view: 'profile', selectedCaseId: null, profileTab: 'inventory' };
  }

  if (lower === '/profile') {
    return { view: 'profile', selectedCaseId: null, profileTab: 'profile' };
  }

  if (lower === '/settings') {
    return { view: 'profile', selectedCaseId: null, profileTab: 'settings' };
  }

  if (lower === '/verification') {
    return { view: 'profile', selectedCaseId: null, profileTab: 'verification' };
  }

  if (lower === '/history') {
    return { view: 'profile', selectedCaseId: null, profileTab: 'history' };
  }

  return { view: 'home', selectedCaseId: null, profileTab: 'inventory' };
}

export function buildAppPath(route: {
  view: AppView;
  selectedCaseId?: string | null;
  profileTab?: ProfileTab;
}): string {
  switch (route.view) {
    case 'home':
      return '/';
    case 'cases':
      return route.selectedCaseId
        ? `/cases/${encodeURIComponent(route.selectedCaseId)}`
        : '/cases';
    case 'upgrader':
      return '/upgrader';
    case 'contracts':
      return '/contracts';
    case 'profile':
      return PROFILE_TAB_TO_PATH[route.profileTab ?? 'profile'] ?? '/profile';
    default:
      return '/';
  }
}
