import { useState, useEffect, useRef, useCallback, lazy, Suspense, type ReactNode } from 'react';
import { HashRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Wallet, Banknote, Calendar, PieChart, Settings, Plus } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { EntryType, RecordItem } from './lib/db';
import { RecordModalContext } from './lib/recordModalContext';
import { hasOpenModal, closeTopModal, useFlashId } from './lib/useClosable';
import { ToastProvider } from './components/Toast';
import Dashboard from './pages/Dashboard';
import Income from './pages/Income';
import Events from './pages/Events';
import EventDetail from './pages/EventDetail';
import AddRecordModal from './components/AddRecordModal';

const Reports = lazy(() => import('./pages/Reports'));
const SettingsPage = lazy(() => import('./pages/Settings'));

type ThemeMode = 'light' | 'dark' | 'system';

const NAV_ITEMS = [
  { path: '/', key: 'expenses', icon: Wallet },
  { path: '/income', key: 'income', icon: Banknote },
  { path: '/events', key: 'events', icon: Calendar },
  { path: '/reports', key: 'reports', icon: PieChart },
  { path: '/settings', key: 'settings', icon: Settings },
] as const;

function readTheme(): ThemeMode {
  const saved = localStorage.getItem('theme');
  return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
}

function AppLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const location = useLocation();
  const [modal, setModal] = useState<{
    type: EntryType;
    date?: string;
    record?: RecordItem;
  } | null>(null);
  const { flashId, triggerFlash } = useFlashId();
  const activeDateRef = useRef<string>();
  const setActiveDate = useCallback((date?: string) => {
    activeDateRef.current = date;
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let cancelled = false;
    let handle: Awaited<ReturnType<typeof CapacitorApp.addListener>> | undefined;

    CapacitorApp.addListener('backButton', ({ canGoBack }) => {
      if (hasOpenModal()) closeTopModal();
      else if (canGoBack) window.history.back();
      else CapacitorApp.exitApp();
    }).then((h) => {
      if (cancelled) h.remove();
      else handle = h;
    });

    return () => {
      cancelled = true;
      handle?.remove();
    };
  }, []);

  const openAdd = (type?: EntryType, date?: string) =>
    setModal({
      type: type || (location.pathname === '/income' ? 'income' : 'expense'),
      date: date ?? activeDateRef.current,
    });

  const openEdit = (record: RecordItem) => setModal({ type: record.type, record });

  const showFab = location.pathname === '/' || location.pathname === '/income';
  const isPathActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  return (
    <RecordModalContext.Provider value={{ openAdd, openEdit, setActiveDate, lastAddedId: flashId }}>
      <div className="flex h-dvh w-full flex-col bg-background pt-[var(--sat)] md:flex-row">
        <aside className="hidden w-60 flex-col border-r border-border bg-sidebar md:flex">
          <div className="px-5 pt-6 pb-4">
            <div className="text-[15px] font-medium tracking-tight text-foreground">{t('app_title')}</div>
            <button
              onClick={() => openAdd()}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-[14px] font-medium text-primary-foreground transition-all duration-120 hover:bg-primary/90 active:scale-[0.98]"
            >
              <Plus size={18} strokeWidth={1.75} />
              {t('add_record')}
            </button>
          </div>

          <nav className="flex-1 space-y-1 px-3 pt-2">
            {NAV_ITEMS.map(({ path, key, icon: Icon }) => {
              const active = isPathActive(path);
              return (
                <Link
                  key={path}
                  to={path}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-colors duration-120 ${
                    active
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                  }`}
                >
                  <Icon size={20} strokeWidth={active ? 2 : 1.5} />
                  {t(key)}
                </Link>
              );
            })}
          </nav>
        </aside>

        <main
          className={`flex-1 overflow-y-auto md:pb-0 ${
            showFab
              ? 'pb-[calc(9.25rem+var(--sab))]'
              : 'pb-[calc(5rem+var(--sab))]'
          }`}
        >
          <div className="mx-auto w-full max-w-2xl pb-6 pl-[calc(1.75rem+var(--sal))] pr-[calc(1.75rem+var(--sar))] pt-8 md:py-10 md:pl-[calc(2.5rem+var(--sal))] md:pr-[calc(2.5rem+var(--sar))]">
            <Suspense
              fallback={
                <div className="flex h-64 items-center justify-center text-[13px] text-muted-foreground">
                  {t('loading')}
                </div>
              }
            >
              {children}
            </Suspense>
          </div>
        </main>

        <nav className="fixed bottom-0 left-0 right-0 z-50 flex items-center border-t border-border/80 bg-background/95 pb-safe pl-[calc(0.5rem+var(--sal))] pr-[calc(0.5rem+var(--sar))] pt-1.5 md:hidden">
          {NAV_ITEMS.map(({ path, key, icon: Icon }) => {
            const active = isPathActive(path);
            return (
              <Link
                key={path}
                to={path}
                className={`flex min-h-[48px] min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors duration-120 ${
                  active ? 'text-primary' : 'text-muted-foreground'
                }`}
              >
                <Icon size={20} strokeWidth={active ? 2 : 1.5} />
                <span className="block max-w-full truncate">{t(key)}</span>
              </Link>
            );
          })}
        </nav>

        {showFab && (
          <button
            onClick={() => openAdd()}
            aria-label={t('add_record')}
            className="fixed bottom-[calc(4.75rem+var(--sab))] right-[calc(1.75rem+var(--sar))] z-50 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/20 transition-transform duration-120 active:scale-[0.95] md:hidden"
          >
            <Plus size={24} strokeWidth={1.75} />
          </button>
        )}

        {modal && (
          <AddRecordModal
            defaultType={modal.type}
            defaultDate={modal.date}
            record={modal.record}
            onSaved={triggerFlash}
            onClose={() => setModal(null)}
          />
        )}
      </div>
    </RecordModalContext.Provider>
  );
}

export default function App() {
  const { i18n } = useTranslation();
  const [theme, setTheme] = useState<ThemeMode>(readTheme);

  useEffect(() => {
    localStorage.setItem('theme', theme);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const isDark = theme === 'dark' || (theme === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', isDark);
      if (Capacitor.isNativePlatform()) {
        StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light }).catch(() => {});
        StatusBar.setBackgroundColor({ color: isDark ? '#0e0e11' : '#fafafa' }).catch(() => {});
      }
    };

    apply();
    if (theme !== 'system') return;
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = i18n.language === 'zh' ? 'zh-CN' : 'en';
  }, [i18n.language]);

  return (
    <HashRouter>
      <ToastProvider>
        <AppLayout>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/income" element={<Income />} />
            <Route path="/events" element={<Events />} />
            <Route path="/events/:id" element={<EventDetail />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<SettingsPage theme={theme} setTheme={setTheme} />} />
          </Routes>
        </AppLayout>
      </ToastProvider>
    </HashRouter>
  );
}
