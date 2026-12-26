import { useState, useEffect, lazy, Suspense, type ReactNode } from 'react';
import { HashRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Wallet, Banknote, Calendar, PieChart, Settings, Plus } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { RecordItem } from './lib/db';
import { RecordModalContext } from './lib/recordModalContext';
import { ModalRegistryProvider, useModalRegistry } from './lib/modalContext.tsx';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Core pages loaded eagerly
import Dashboard from './pages/Dashboard';
import Income from './pages/Income.tsx';
import Events from './pages/Events.tsx';
import EventDetail from './pages/EventDetail';
import AddRecordModal from './components/AddRecordModal';

// Heavy pages loaded on demand
const Reports = lazy(() => import('./pages/Reports.tsx'));
const SettingsPage = lazy(() => import('./pages/Settings.tsx'));

function AppLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const location = useLocation();
  const modalRegistry = useModalRegistry();
  const [isOpen, setIsOpen] = useState(false);
  const [modalType, setModalType] = useState<'expense' | 'income'>('expense');
  const [editingRecord, setEditingRecord] = useState<RecordItem | undefined>(undefined);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let cancelled = false;
    let pluginHandle: Awaited<ReturnType<typeof CapacitorApp.addListener>> | undefined;

    CapacitorApp.addListener('backButton', ({ canGoBack }) => {
      if (modalRegistry.hasOpenModal()) {
        modalRegistry.closeTopModal();
      } else if (canGoBack) {
        window.history.back();
      } else {
        CapacitorApp.exitApp();
      }
    }).then(h => {
      if (cancelled) {
        h.remove();
      } else {
        pluginHandle = h;
      }
    });

    return () => {
      cancelled = true;
      pluginHandle?.remove();
    };
  }, [modalRegistry]);

  const openAdd = (type?: 'expense' | 'income') => {
    setEditingRecord(undefined);
    setModalType(type || (location.pathname === '/income' ? 'income' : 'expense'));
    setIsOpen(true);
  };

  const openEdit = (record: RecordItem) => {
    setEditingRecord(record);
    setModalType(record.type);
    setIsOpen(true);
  };

  const handleClose = () => {
    setIsOpen(false);
    setEditingRecord(undefined);
  };

  const showAddButton = location.pathname === '/' || location.pathname === '/income';

  const navItems = [
    { path: '/', label: t('expenses'), icon: Wallet },
    { path: '/income', label: t('income'), icon: Banknote },
    { path: '/events', label: t('events'), icon: Calendar },
    { path: '/reports', label: t('reports'), icon: PieChart },
    { path: '/settings', label: t('settings'), icon: Settings },
  ];

  return (
    <RecordModalContext.Provider value={{ openAdd, openEdit }}>
      <div className="flex h-screen w-full flex-col bg-background md:flex-row">
      {/* Sidebar for desktop */}
      <aside className="hidden w-64 flex-col border-r border-border/50 bg-sidebar md:flex">
        <div className="p-6 text-2xl font-bold text-primary">{t('app_title')}</div>
        <nav className="flex-1 space-y-1 px-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                  isActive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                <Icon size={20} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        {showAddButton && (
        <div className="p-4">
          <button
            onClick={() => openAdd()}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 font-medium text-primary-foreground shadow-sm transition-all duration-200 hover:bg-primary/90 hover:shadow-md"
          >
            <Plus size={20} />
            {t('add_record')}
          </button>
        </div>
        )}
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto pb-16 md:pb-0">
        <div className="container mx-auto max-w-4xl p-4 md:p-8">
          <Suspense fallback={<div className="flex h-64 items-center justify-center text-muted-foreground">{t('loading')}</div>}>
            {children}
          </Suspense>
        </div>
      </main>

      {/* Bottom Nav for mobile */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 flex items-center bg-card/80 shadow-[0_-2px_10px_rgba(0,0,0,0.06)] backdrop-blur-md pb-safe pt-2 md:hidden">
        {navItems.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex flex-1 flex-col items-center justify-center gap-1 min-h-[44px] min-w-0 px-1 text-[10px] transition-colors",
                isActive ? "text-primary" : "text-muted-foreground"
              )}
            >
              <div className="relative">
                <Icon size={24} />
                {isActive && (
                  <span className="absolute -bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-primary" />
                )}
              </div>
              <span className="block truncate max-w-full">{item.label}</span>
            </Link>
          );
        })}
        <Link
          to="/settings"
          className={cn(
            "flex flex-1 flex-col items-center justify-center gap-1 min-h-[44px] min-w-0 px-1 text-[10px] transition-colors",
            location.pathname === '/settings' ? "text-primary" : "text-muted-foreground"
          )}
        >
          <div className="relative">
            <Settings size={24} />
            {location.pathname === '/settings' && (
              <span className="absolute -bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-primary" />
            )}
          </div>
          <span className="block truncate max-w-full">{t('settings')}</span>
        </Link>
      </nav>

      {/* Floating Action Button for mobile */}
      {showAddButton && (
      <button
        onClick={() => openAdd()}
        className="fixed bottom-20 right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/25 transition-all duration-200 hover:scale-105 hover:shadow-xl md:hidden"
      >
        <Plus size={28} />
      </button>
      )}

      {isOpen && <AddRecordModal defaultType={modalType} record={editingRecord} onClose={handleClose} />}
      </div>
    </RecordModalContext.Provider>
  );
}

function App() {
  const { i18n } = useTranslation();
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = i18n.language === 'zh' ? 'zh-CN' : 'en';
  }, [i18n.language]);

  return (
    <HashRouter>
      <ModalRegistryProvider>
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
      </ModalRegistryProvider>
    </HashRouter>
  );
}

export default App;
