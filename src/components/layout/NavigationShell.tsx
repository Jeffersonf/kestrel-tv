import React, { useState, useEffect } from 'react';
import { Tv, Trophy, Settings, Radio, Download } from 'lucide-react';
import { usePwaInstall } from '../../hooks/usePwaInstall';

export type NavTab = 'tv' | 'football' | 'settings';

interface NavigationShellProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  children: React.ReactNode;
}

function getTimeLabel(): string {
  return new Date().toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const NavigationShell: React.FC<NavigationShellProps> = ({
  activeTab,
  onTabChange,
  children,
}) => {
  const { isInstalled, isInstallable, promptInstall } = usePwaInstall();
  const [clock, setClock] = useState<string>(() => getTimeLabel());

  useEffect(() => {
    const id = window.setInterval(() => setClock(getTimeLabel()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const navItems: {
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }[] = [
    { id: 'tv', label: 'TV', icon: Tv },
    { id: 'football', label: 'Jogos', icon: Trophy },
    { id: 'settings', label: 'Ajustes', icon: Settings },
  ];

  const isFixedLayout = activeTab === 'tv' || activeTab === 'football';

  return (
    <div
      className={`${
        isFixedLayout ? 'h-[100dvh] overflow-hidden' : 'min-h-screen'
      } bg-black text-white flex flex-col`}
    >
      {/* Topo calmo e sem borda: trilha #1C1C1E com ativo grafite suave #3A3A3C (igual Tuiuiú / Coruja) */}
      <header className="shrink-0 h-12 xl:h-16 w-full bg-black">
        <div className="h-full max-w-[1680px] mx-auto px-4 sm:px-6 xl:px-8 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onTabChange('tv')}
            className="flex items-center gap-2.5 rounded-xl px-1 py-1 transition-transform duration-150 active:scale-95"
          >
            <div className="w-7 h-7 xl:w-8 xl:h-8 rounded-[10px] bg-[#1c1c1e] flex items-center justify-center text-white">
              <Radio className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            </div>
            <span className="text-[15px] xl:text-lg font-bold tracking-[-0.025em] text-white">
              kestrelTV
            </span>
          </button>

          {/* Navegação segmentada sem bordas, igual ao Coruja / Tuiuiú */}
          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-1 p-1 rounded-full bg-[#1c1c1e]"
          >
            {navItems.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onTabChange(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`h-8 xl:h-9 px-4 xl:px-5 rounded-full text-xs xl:text-sm font-semibold flex items-center gap-2 transition-colors duration-150 ${
                    active ? 'bg-[#3a3a3c] text-white' : 'text-[#98989f] hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 xl:w-4 xl:h-4" strokeWidth={2} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={promptInstall}
                className="h-8 xl:h-9 px-3.5 rounded-full bg-white text-black text-xs font-bold flex items-center gap-1.5 transition-transform duration-150 active:scale-95"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span className="hidden sm:inline">Instalar</span>
              </button>
            )}

            <span className="text-xs xl:text-[15px] font-medium text-[#98989f] tnum">
              {clock}
            </span>
          </div>
        </div>
      </header>

      <main
        className={`flex-1 flex flex-col ${
          isFixedLayout ? 'min-h-0 overflow-hidden pb-24 md:pb-0' : 'pb-28 md:pb-0'
        }`}
      >
        {children}
      </main>

      {/* Barra inferior flutuante em cápsula — fiel a home-dark.png / contas-dark.png / config-dark.png do Tuiuiú */}
      <nav
        aria-label="Navegação mobile"
        className="md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[min(340px,calc(100%-32px))] p-1.5 rounded-full bg-[#1c1c1e] pb-safe"
      >
        <div className="grid grid-cols-3 gap-1">
          {navItems.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                aria-current={active ? 'page' : undefined}
                className={`h-12 rounded-full flex flex-col items-center justify-center gap-0.5 transition-colors duration-150 ${
                  active ? 'bg-[#2c2c2e] text-white' : 'text-[#98989f]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.2 : 1.75} aria-hidden="true" />
                <span className="text-[11px] font-medium leading-none">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
