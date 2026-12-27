'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Home,
  BarChart3,
  Briefcase,
  Target,
  Settings,
  HandCoins,
  FileBarChart,
  Repeat,
  StickyNote,
  Calculator,
  Compass,
  CalendarClock,
  Scale,
  RefreshCw,
  Info,
  CreditCard,
  Moon,
  Sun,
  LogOut,
  FileText,
  Users,
  WifiOff,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X as CloseIcon,
} from 'lucide-react';
import { useAuth } from '@/context/AuthProvider';
import { useTheme } from '@/context/ThemeProvider';
import { syncService, SyncState } from '@/lib/sync';
import { storage } from '@/lib/storage';
import { InstallPrompt } from '@/components/InstallPrompt';

type NavIcon = React.ComponentType<{ size?: number }>;

const MAIN_TABS: { href: string; label: string; icon: NavIcon }[] = [
  { href: '/dashboard', label: 'Accueil', icon: Home },
  { href: '/transactions', label: 'Transactions', icon: BarChart3 },
  { href: '/ai', label: 'Assistant', icon: Sparkles },
  { href: '/business', label: 'Business', icon: Briefcase },
  { href: '/savings', label: 'Épargne', icon: Target },
  { href: '/settings', label: 'Profil', icon: Settings },
];

const SIDEBAR_SECTIONS: { title: string; items: { href: string; label: string; icon: NavIcon }[] }[] = [
  {
    title: 'Principal',
    items: [
      { href: '/dashboard', label: 'Accueil', icon: Home },
      { href: '/ai', label: 'Assistant', icon: Sparkles },
      { href: '/transactions', label: 'Transactions', icon: BarChart3 },
      { href: '/business', label: 'Business', icon: Briefcase },
      { href: '/business/team', label: 'Équipe Business', icon: Users },
      { href: '/savings', label: 'Épargne', icon: Target },
      { href: '/debts', label: 'Dettes', icon: HandCoins },
    ],
  },
  {
    title: 'Gestion',
    items: [
      { href: '/invoices', label: 'Factures', icon: FileText },
      { href: '/customers', label: 'Clients', icon: Users },
      { href: '/recurring', label: 'Flux récurrents', icon: Repeat },
      { href: '/reports', label: 'Rapports', icon: FileBarChart },
      { href: '/notes', label: 'Notes & rappels', icon: StickyNote },
      { href: '/budget', label: 'Mon budget', icon: Scale },
      { href: '/calculator', label: 'Calculatrice', icon: Calculator },
      { href: '/forecast', label: 'Prévision', icon: CalendarClock },
      { href: '/simulators', label: 'Simulateurs', icon: Calculator },
      { href: '/guide', label: 'Guide complet', icon: Compass },
    ],
  },
  {
    title: 'Compte',
    items: [
      { href: '/sync', label: 'Synchronisation', icon: RefreshCw },
      { href: '/subscription', label: 'Abonnement', icon: CreditCard },
      { href: '/settings', label: 'Profil & réglages', icon: Settings },
      { href: '/about', label: 'À propos', icon: Info },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isGuest, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [syncState, setSyncState] = useState<SyncState>({
    syncing: false,
    lastSyncAt: null,
    pending: 0,
    rejected: 0,
    rejectedReasons: [],
    error: null,
    lastPullCounts: {},
  });

  const [online, setOnline] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setCollapsed(storage.get('sidebar_collapsed') === 'true');
  }, []);

  // Ferme le menu mobile à chaque changement de page (navigation, bouton retour…).
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Surligne uniquement l'entrée la plus précise (ex. /business/team n'allume pas aussi /business).
  const isNavActive = (href: string) => {
    if (pathname === href) return true;
    if (!pathname.startsWith(`${href}/`)) return false;
    return !SIDEBAR_SECTIONS.some((section) =>
      section.items.some(
        (item) =>
          item.href !== href &&
          item.href.startsWith(`${href}/`) &&
          (pathname === item.href || pathname.startsWith(`${item.href}/`)),
      ),
    );
  };

  const toggleSidebar = () => {
    setCollapsed((prev) => {
      const next = !prev;
      storage.set('sidebar_collapsed', next ? 'true' : 'false');
      return next;
    });
  };

  useEffect(() => syncService.subscribe(setSyncState), []);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`} aria-label="Navigation principale">
        <div className="sidebar-head">
          <Link href="/dashboard" className="brand" title="Trivida — Accueil">
            <img src="/trivida-logo.png" alt="Logo Trivida" className="brand-logo" />
            <span className="brand-name">Trivida</span>
          </Link>
          <button
            type="button"
            className="sidebar-toggle"
            onClick={toggleSidebar}
            aria-label={collapsed ? 'Déplier la barre latérale' : 'Réduire la barre latérale'}
            title={collapsed ? 'Déplier la barre latérale' : 'Réduire la barre latérale'}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>
        <div className="sidebar-scroll">
          {SIDEBAR_SECTIONS.map((section) => (
            <React.Fragment key={section.title}>
              <div className="nav-section">{section.title}</div>
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch
                    className={`nav-item ${active ? 'active' : ''}`}
                    title={collapsed ? item.label : undefined}
                    aria-label={item.label}
                    aria-current={active ? 'page' : undefined}
                  >
                    <Icon size={18} />
                    <span className="nav-label">{item.label}</span>
                  </Link>
                );
              })}
            </React.Fragment>
          ))}
        </div>
        <div className="sidebar-foot">
          <InstallPrompt variant="sidebar" />
        </div>
      </aside>

      <main className="main">
        <div className="topbar">
          <Link href="/dashboard" className="mobile-brand" aria-label="Trivida — Accueil">
            <img src="/trivida-logo.png" alt="Logo Trivida" className="mobile-brand-logo" />
            <span>Trivida</span>
          </Link>
          <div className="small muted topbar-greeting" style={{ flex: 1, minWidth: 0 }}>
            {isGuest ? 'Mode invité · données locales' : user?.name ? `Bonjour, ${user.name}` : ''}
          </div>
          <div className="row topbar-actions">
            {!online && (
              <span className="badge badge-warning" title="Vous êtes hors ligne">
                <WifiOff size={12} /> Hors ligne
              </span>
            )}
            {!isGuest && (
              <Link href="/sync" className="badge sync-badge" title="État de la synchronisation">
                <RefreshCw size={12} />
                {syncState.syncing
                  ? 'Synchro…'
                  : syncState.pending > 0
                    ? `${syncState.pending} en attente`
                    : 'À jour'}
              </Link>
            )}
            <button type="button" className="icon-btn" onClick={toggleTheme} aria-label="Changer de thème">
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button type="button" className="icon-btn" onClick={handleLogout} aria-label="Se déconnecter">
              <LogOut size={18} />
            </button>
          </div>
          <button
            type="button"
            className="icon-btn mobile-menu-btn"
            aria-label="Ouvrir le menu"
            onClick={() => setMobileMenuOpen(true)}
          >
            <Menu size={18} />
          </button>
        </div>
        <div className="main-content">{children}</div>
      </main>

      <InstallPrompt variant="mobile" />

      {mobileMenuOpen && (
        <div className="mobile-menu-overlay" onClick={() => setMobileMenuOpen(false)}>
          <nav className="mobile-menu" aria-label="Menu mobile" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-menu-head">
              <Link href="/dashboard" className="brand" onClick={() => setMobileMenuOpen(false)}>
                <img src="/trivida-logo.png" alt="Logo Trivida" className="brand-logo" />
                <span className="brand-name">Trivida</span>
              </Link>
              <button type="button" className="icon-btn" aria-label="Fermer le menu" onClick={() => setMobileMenuOpen(false)}>
                <CloseIcon size={18} />
              </button>
            </div>
            {SIDEBAR_SECTIONS.map((section) => (
              <React.Fragment key={section.title}>
                <div className="nav-section">{section.title}</div>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = isNavActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch
                      className={`nav-item ${active ? 'active' : ''}`}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <Icon size={18} />
                      <span className="nav-label">{item.label}</span>
                    </Link>
                  );
                })}
              </React.Fragment>
            ))}
            <button type="button" className="nav-item mobile-menu-logout" onClick={handleLogout}>
              <LogOut size={18} />
              <span className="nav-label">Se déconnecter</span>
            </button>
          </nav>
        </div>
      )}

      <nav className="bottom-nav" aria-label="Navigation mobile">
        {MAIN_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              prefetch
              className={active ? 'active' : ''}
              aria-label={tab.label}
              aria-current={active ? 'page' : undefined}
            >
              <Icon size={21} />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
