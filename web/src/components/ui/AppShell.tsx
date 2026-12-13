import React, { useState } from 'react';
import {
  House,
  ForkKnife,
  Barbell,
  User,
  Gear,
  Plus,
  Sun,
  Moon,
  SidebarSimple,
  ArrowsClockwise,
} from '@phosphor-icons/react';
import { MainTab, ThemeMode } from '../../types';
import { SyncState } from '../../services/syncService';
import { BugarLogo } from './BugarLogo';

interface AppShellProps {
  currentTab: MainTab;
  onTabChange: (tab: MainTab) => void;
  onQuickAction: () => void;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  syncState: SyncState;
  onManualSync: () => void;
  pageTitle: string;
  children: React.ReactNode;
}

const DAILY_NAV: { id: MainTab; label: string; Icon: React.ElementType }[] = [
  { id: 'today', label: 'Hari Ini', Icon: House },
  { id: 'nutrition', label: 'Makan', Icon: ForkKnife },
  { id: 'workout', label: 'Latihan', Icon: Barbell },
  { id: 'profile', label: 'Profil', Icon: User },
];

const BOTTOM_SLOT_INDEX: Partial<Record<MainTab, number>> = {
  today: 0,
  nutrition: 1,
  workout: 3,
  profile: 4,
};

export const AppShell: React.FC<AppShellProps> = ({
  currentTab,
  onTabChange,
  onQuickAction,
  themeMode,
  onToggleTheme,
  syncState,
  onManualSync,
  pageTitle,
  children,
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [gearSpinKey, setGearSpinKey] = useState(0);

  const serverConnected = Boolean(syncState.serverHealth);
  const activeSlotIndex = BOTTOM_SLOT_INDEX[currentTab] ?? -1;

  const handleOpenSettings = () => {
    setGearSpinKey((k) => k + 1);
    onTabChange('settings');
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col lg:flex-row">
      {/* Desktop Sidebar Navigation (>= 1024px) */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-line bg-surface sticky top-0 h-screen transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[76px]' : 'w-64'
        }`}
        aria-label="Navigasi utama"
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-line">
          <BugarLogo compact={sidebarCollapsed} />
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-expanded={!sidebarCollapsed}
            aria-label={sidebarCollapsed ? 'Lebarkan bilah samping' : 'Ciutkan bilah samping'}
            className="w-11 h-11 rounded-xl hover:bg-surface-2 text-ink-2 hover:text-ink flex items-center justify-center btn-press shrink-0"
          >
            <SidebarSimple size={20} weight="regular" aria-hidden="true" />
          </button>
        </div>

        <div className="p-3">
          <button
            type="button"
            onClick={onQuickAction}
            aria-label="Catat cepat"
            className={`w-full min-h-[44px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm flex items-center justify-center gap-2 btn-press ${
              sidebarCollapsed ? 'px-0' : 'px-4'
            }`}
          >
            <Plus size={18} weight="bold" aria-hidden="true" />
            {!sidebarCollapsed && <span>Catat Cepat</span>}
          </button>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-5 overflow-y-auto" aria-label="Menu utama">
          <div>
            {!sidebarCollapsed && (
              <p className="px-3 mb-1.5 text-xs font-semibold text-ink-2">Harian</p>
            )}
            <div className="space-y-1">
              {DAILY_NAV.map(({ id, label, Icon }) => {
                const isActive = currentTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onTabChange(id)}
                    aria-label={label}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative w-full min-h-[44px] rounded-xl flex items-center gap-3 btn-press ${
                      sidebarCollapsed ? 'justify-center px-0' : 'px-3'
                    } ${
                      isActive
                        ? 'bg-primary-soft text-brand-on-soft font-bold'
                        : 'text-ink-2 hover:bg-surface-2 hover:text-ink font-medium'
                    }`}
                  >
                    {isActive && (
                      <span
                        className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-brand animate-pop-in"
                        aria-hidden="true"
                      />
                    )}
                    <Icon size={20} weight={isActive ? 'fill' : 'regular'} aria-hidden="true" />
                    {!sidebarCollapsed && <span className="text-sm truncate">{label}</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            {!sidebarCollapsed && (
              <p className="px-3 mb-1.5 text-xs font-semibold text-ink-2">Lainnya</p>
            )}
            <button
              type="button"
              onClick={handleOpenSettings}
              aria-label="Pengaturan"
              aria-current={currentTab === 'settings' ? 'page' : undefined}
              className={`relative w-full min-h-[44px] rounded-xl flex items-center gap-3 btn-press ${
                sidebarCollapsed ? 'justify-center px-0' : 'px-3'
              } ${
                currentTab === 'settings'
                  ? 'bg-primary-soft text-brand-on-soft font-bold'
                  : 'text-ink-2 hover:bg-surface-2 hover:text-ink font-medium'
              }`}
            >
              {currentTab === 'settings' && (
                <span
                  className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-brand animate-pop-in"
                  aria-hidden="true"
                />
              )}
              <Gear
                key={`side-gear-${gearSpinKey}`}
                size={20}
                weight={currentTab === 'settings' ? 'fill' : 'regular'}
                className={gearSpinKey > 0 ? 'animate-gear-spin' : ''}
                aria-hidden="true"
              />
              {!sidebarCollapsed && <span className="text-sm truncate">Pengaturan</span>}
            </button>
          </div>
        </nav>

        <div className="p-3 border-t border-line space-y-2">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={themeMode === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
            className={`w-full min-h-[44px] rounded-xl bg-surface-2 hover:bg-surface-3 text-ink text-xs font-semibold flex items-center gap-2.5 btn-press ${
              sidebarCollapsed ? 'justify-center px-0' : 'px-3'
            }`}
          >
            {themeMode === 'dark' ? (
              <Sun size={18} weight="regular" aria-hidden="true" />
            ) : (
              <Moon size={18} weight="regular" aria-hidden="true" />
            )}
            {!sidebarCollapsed && (
              <span>{themeMode === 'dark' ? 'Mode Terang' : 'Mode Gelap'}</span>
            )}
          </button>

          <button
            type="button"
            onClick={onManualSync}
            aria-label="Sinkronisasi data dengan server"
            className={`w-full min-h-[44px] rounded-xl border border-line hover:bg-surface-2 text-xs text-ink-2 flex items-center gap-2.5 btn-press ${
              sidebarCollapsed ? 'justify-center px-0' : 'px-3'
            }`}
          >
            <ArrowsClockwise
              size={16}
              className={syncState.isSyncing ? 'animate-spin text-brand-text' : ''}
              aria-hidden="true"
            />
            {!sidebarCollapsed && (
              <span className="truncate">
                {syncState.isSyncing
                  ? 'Menyinkronkan...'
                  : serverConnected
                  ? 'Server terhubung'
                  : 'Mode lokal perangkat'}
              </span>
            )}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile & Tablet Compact Top Bar (< 1024px) */}
        <header className="lg:hidden sticky top-0 z-30 bg-surface border-b border-line safe-top">
          <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <BugarLogo />
              <span className="text-xs font-semibold text-ink-2 truncate border-l border-line pl-2.5">
                {pageTitle}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={themeMode === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
                className="w-11 h-11 rounded-xl hover:bg-surface-2 text-ink flex items-center justify-center btn-press"
              >
                {themeMode === 'dark' ? (
                  <Sun size={20} weight="regular" aria-hidden="true" />
                ) : (
                  <Moon size={20} weight="regular" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={handleOpenSettings}
                aria-label="Buka Pengaturan"
                aria-current={currentTab === 'settings' ? 'page' : undefined}
                className={`w-11 h-11 rounded-xl flex items-center justify-center btn-press ${
                  currentTab === 'settings'
                    ? 'bg-primary-soft text-brand-on-soft'
                    : 'hover:bg-surface-2 text-ink'
                }`}
              >
                <Gear
                  key={`top-gear-${gearSpinKey}`}
                  size={20}
                  weight={currentTab === 'settings' ? 'fill' : 'regular'}
                  className={gearSpinKey > 0 ? 'animate-gear-spin' : ''}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>
        </header>

        {/* Desktop Header Strip (>= 1024px) */}
        <header className="hidden lg:flex h-16 px-8 border-b border-line bg-surface items-center justify-between">
          <h1 className="text-xl font-extrabold text-ink tracking-tight">{pageTitle}</h1>
          <div className="flex items-center gap-3 text-xs text-ink-2">
            {syncState.errorMessage && (
              <span className="px-2.5 py-1 rounded-full bg-warning-soft text-warning font-semibold">
                {syncState.errorMessage}
              </span>
            )}
            <span className="px-2.5 py-1 rounded-full bg-surface-2 text-ink-2 font-medium">
              {serverConnected ? 'Terhubung ke server lokal' : 'Penyimpanan lokal aktif'}
            </span>
          </div>
        </header>

        {/* Scrollable Content with Animated Tab Transition */}
        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-24 lg:pb-12">
          <h1 className="sr-only lg:hidden">{pageTitle}</h1>
          <div key={currentTab} className="animate-tab-enter">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile & Tablet Bottom Navigation (4 Tabs + Center Quick Action +) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface border-t border-line safe-bottom"
        aria-label="Navigasi bawah"
      >
        <div className="relative max-w-lg mx-auto py-1.5 grid grid-cols-5 items-center">
          {/* Gliding spring indicator pill */}
          {activeSlotIndex >= 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1.5 left-0 right-0 h-8 grid grid-cols-5"
            >
              <div
                className="flex items-center justify-center"
                style={{
                  transform: `translate3d(${activeSlotIndex * 100}%, 0, 0)`,
                  transition: 'transform 340ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                }}
              >
                <span className="w-12 h-7 rounded-full bg-primary-soft" />
              </div>
            </div>
          )}

          {DAILY_NAV.slice(0, 2).map(({ id, label, Icon }) => {
            const isActive = currentTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative z-10 min-h-[48px] min-w-[44px] py-1 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 btn-press ${
                  isActive
                    ? 'text-brand-text font-bold'
                    : 'text-ink-2 hover:text-ink font-medium'
                }`}
              >
                <span
                  className="px-3 py-1 rounded-full transition-transform duration-200"
                  style={{ transform: isActive ? 'scale(1.08)' : 'scale(1)' }}
                >
                  <Icon
                    size={20}
                    weight={isActive ? 'fill' : 'regular'}
                    className={isActive ? 'text-brand-on-soft' : ''}
                    aria-hidden="true"
                  />
                </span>
                <span className="text-[11px] leading-tight truncate">{label}</span>
              </button>
            );
          })}

          <div className="relative z-10 flex items-center justify-center">
            <button
              type="button"
              onClick={onQuickAction}
              aria-label="Catat cepat"
              className="w-12 h-11 rounded-xl bg-brand hover:bg-brand-hover text-white flex items-center justify-center btn-press shadow-sm"
            >
              <Plus size={22} weight="bold" aria-hidden="true" />
            </button>
          </div>

          {DAILY_NAV.slice(2).map(({ id, label, Icon }) => {
            const isActive = currentTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative z-10 min-h-[48px] min-w-[44px] py-1 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 btn-press ${
                  isActive
                    ? 'text-brand-text font-bold'
                    : 'text-ink-2 hover:text-ink font-medium'
                }`}
              >
                <span
                  className="px-3 py-1 rounded-full transition-transform duration-200"
                  style={{ transform: isActive ? 'scale(1.08)' : 'scale(1)' }}
                >
                  <Icon
                    size={20}
                    weight={isActive ? 'fill' : 'regular'}
                    className={isActive ? 'text-brand-on-soft' : ''}
                    aria-hidden="true"
                  />
                </span>
                <span className="text-[11px] leading-tight truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
