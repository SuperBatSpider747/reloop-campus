import { lazy } from 'react';

export const pageLoaders = {
  login: () => import('../pages/LoginPage'),
  student: () => import('../pages/StudentDashboard'),
  branch: () => import('../pages/BranchDashboard'),
  admin: () => import('../pages/AdminDashboard'),
  waste: () => import('../pages/WastePage'),
  store: () => import('../pages/StorePage'),
  charity: () => import('../pages/CharityPage'),
  leaderboard: () => import('../pages/LeaderboardPage'),
  squads: () => import('../pages/SquadsPage'),
  forum: () => import('../pages/ForumPage'),
  badges: () => import('../pages/BadgesPage'),
  help: () => import('../pages/HelpPage'),
  support: () => import('../pages/SupportPage'),
};

export const LazyPages = {
  LoginPage: lazy(pageLoaders.login),
  StudentDashboard: lazy(pageLoaders.student),
  BranchDashboard: lazy(pageLoaders.branch),
  AdminDashboard: lazy(pageLoaders.admin),
  WastePage: lazy(pageLoaders.waste),
  StorePage: lazy(pageLoaders.store),
  CharityPage: lazy(pageLoaders.charity),
  LeaderboardPage: lazy(pageLoaders.leaderboard),
  SquadsPage: lazy(pageLoaders.squads),
  ForumPage: lazy(pageLoaders.forum),
  BadgesPage: lazy(pageLoaders.badges),
  HelpPage: lazy(pageLoaders.help),
  SupportPage: lazy(pageLoaders.support),
};

const ROUTE_TO_LOADER = {
  '/waste': pageLoaders.waste,
  '/store': pageLoaders.store,
  '/charity': pageLoaders.charity,
  '/leaderboard': pageLoaders.leaderboard,
  '/branch': pageLoaders.branch,
  '/squads': pageLoaders.squads,
  '/forum': pageLoaders.forum,
  '/badges': pageLoaders.badges,
  '/help': pageLoaders.help,
  '/support': pageLoaders.support,
};

const preloaded = new Set();

export function preloadRoute(path, role) {
  const key = path === '/' ? (role || 'student') : path;
  if (preloaded.has(key)) return;
  preloaded.add(key);

  const fn =
    path === '/'
      ? role === 'admin'
        ? pageLoaders.admin
        : role === 'incharge'
          ? pageLoaders.branch
          : pageLoaders.student
      : ROUTE_TO_LOADER[path];

  if (fn) fn().catch(() => preloaded.delete(key));
}
