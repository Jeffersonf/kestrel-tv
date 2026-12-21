import React, { useState, useEffect } from 'react';
import { Tv, Heart, Settings, Download, Radio, Trophy } from 'lucide-react';
import { usePwaInstall } from '../../hooks/usePwaInstall';

export type NavTab = 'tv' | 'football' | 'favorites' | 'settings';

interface NavigationShellProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  favoritesCount: number;
  channelsCount: number;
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
  favoritesCount,
  channelsCount,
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
    badge?: number;
  }[] = [
    { id: 'tv', label: 'Ao Vivo', icon: Tv },
    { id: 'football', label: 'Futebol', icon: Trophy },
    {
      id: 'favorites',
      label: 'Favoritos',
      icon: Heart,
      badge: favoritesCount > 0 ? favoritesCount : undefined,
    },
    { id: 'settings', label: 'Ajustes', icon: Settings },
  ];

  const isFixedPlayerLayout = activeTab === 'tv' || activeTab === 'football';

  return (
    <div
      className={`${
        isFixedPlayerLayout ? 'h-[100dvh] overflow-hidden' : 'min-h-screen'
      } text-zinc-100 flex flex-col`}
    >
      {/* Header limpo para TV (md: 960x540+) / Desktop / Mobile */}
      <header className="shrink-0 sticky top-0 z-40 h-11 xl:h-14 w-full bg-[#09090b]/90 backdrop-blur-md border-b border-white/[0.08]">
        <div className="h-full max-w-[1720px] mx-auto px-3 sm:px-5 flex items-center justify-between gap-2.5">
          {/* Marca */}
          <button
            type="button"
            onClick={() => onTabChange('tv')}
            className="flex items-center gap-2 rounded-xl px-1.5 py-1 hover:bg-white/5 transition-colors active:scale-95"
          >
            <div className="w-6 h-6 xl:w-8 xl:h-8 rounded-lg bg-red-600 flex items-center justify-center text-white shadow-sm shadow-red-600/30">
              <Radio className="w-3.5 h-3.5 xl:w-4 xl:h-4" strokeWidth={2.2} />
            </div>
            <span className="text-sm xl:text-lg font-bold tracking-tight text-white">
              kestrel<span className="text-red-500">TV</span>
            </span>
          </button>

          {/* Navegação TV / Desktop (ativa a partir de md: 768px — cobre Android TV 960x540!) */}
          <nav
            className="hidden md:flex items-center gap-1 bg-zinc-900/90 border border-white/[0.09] p-1 rounded-xl"
            aria-label="Navegação principal"
          >
            {navItems.map(({ id, label, icon: Icon, badge }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onTabChange(id)}
                  className={`h-7 xl:h-9 px-3 xl:px-4 rounded-lg text-xs xl:text-sm font-semibold flex items-center gap-1.5 xl:gap-2 transition-all active:scale-95 ${
                    active
                      ? 'bg-red-600 text-white shadow-sm shadow-red-600/30'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 xl:w-4 xl:h-4" strokeWidth={2} />
                  <span>{label}</span>
                  {badge !== undefined && (
                    <span
                      className={`text-[10px] xl:text-[11px] font-mono px-1.5 py-0.5 rounded-md ${
                        active ? 'bg-black/25 text-white' : 'bg-zinc-800 text-zinc-300'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Status discreto + Relógio TV */}
          <div className="flex items-center gap-1.5 xl:gap-2">
            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={promptInstall}
                className="h-8 xl:h-9 px-2.5 xl:px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-zinc-200 text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95"
              >
                <Download className="w-3.5 h-3.5 text-red-500" strokeWidth={2} />
                <span className="hidden sm:inline">Instalar</span>
              </button>
            )}

            <div className="flex items-center gap-1.5 px-2 xl:px-2.5 py-1 xl:py-1.5 rounded-xl bg-zinc-900/85 border border-white/[0.08]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span className="text-[11px] xl:text-xs font-medium text-zinc-300 tabular-nums">
                {channelsCount} canais
              </span>
            </div>

            <div className="hidden md:flex items-center px-2.5 xl:px-3 py-1 xl:py-1.5 rounded-xl bg-zinc-900/85 border border-white/[0.08] text-[11px] xl:text-xs font-mono font-semibold text-zinc-200 tabular-nums">
              {clock}
            </div>
          </div>
        </div>
      </header>

      {/* Conteúdo principal */}
      <main
        className={`flex-1 flex flex-col ${
          isFixedPlayerLayout ? 'min-h-0 overflow-hidden pb-16 md:pb-0' : 'pb-20 md:pb-0'
        }`}
      >
        {children}
      </main>

      {/* Barra inferior mobile (somente celulares < 768px) */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#09090b]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
        aria-label="Navegação mobile"
      >
        <div className="grid grid-cols-4 h-16 px-2">
          {navItems.map(({ id, label, icon: Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={`relative flex flex-col items-center justify-center gap-1 rounded-xl my-1 transition-colors active:scale-95 ${
                  active ? 'text-red-500' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" strokeWidth={active ? 2 : 1.75} />
                  {badge !== undefined && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                      {badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-medium tracking-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
