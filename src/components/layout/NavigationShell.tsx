import React, { useState, useEffect } from 'react';
import {
  Tv,
  Heart,
  Settings,
  Download,
  Radio,
  Trophy,
  Search,
  Clock,
  Wifi,
  Star,
  Flame,
} from 'lucide-react';
import { usePwaInstall } from '../../hooks/usePwaInstall';

export type NavTab = 'tv' | 'football' | 'sports' | 'favorites' | 'settings';

interface NavigationShellProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onQuickSearch?: () => void;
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
  onQuickSearch,
  favoritesCount,
  channelsCount,
  children,
}) => {
  const { isInstalled, isInstallable, promptInstall } = usePwaInstall();
  const [clock, setClock] = useState<string>(() => getTimeLabel());

  useEffect(() => {
    const id = window.setInterval(() => setClock(getTimeLabel()), 20_000);
    return () => window.clearInterval(id);
  }, []);

  const tvTabs: { id: NavTab; label: string; badge?: number }[] = [
    { id: 'tv', label: 'TV' },
    { id: 'football', label: 'JOGOS' },
    { id: 'sports', label: 'ESPORTES' },
    { id: 'favorites', label: 'FAVORITOS', badge: favoritesCount > 0 ? favoritesCount : undefined },
    { id: 'settings', label: 'AJUSTES' },
  ];

  const mobileNavItems: {
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    badge?: number;
  }[] = [
    { id: 'tv', label: 'TV', icon: Tv },
    { id: 'football', label: 'Jogos', icon: Trophy },
    { id: 'sports', label: 'Esportes', icon: Flame },
    {
      id: 'favorites',
      label: 'Favoritos',
      icon: Heart,
      badge: favoritesCount > 0 ? favoritesCount : undefined,
    },
    { id: 'settings', label: 'Ajustes', icon: Settings },
  ];

  const isFixedPlayerLayout =
    activeTab === 'tv' || activeTab === 'football' || activeTab === 'sports';

  return (
    <div
      className={`${
        isFixedPlayerLayout ? 'h-[100dvh] overflow-hidden' : 'min-h-screen'
      } text-zinc-100 flex flex-col`}
    >
      {/* Header estilo UniTV: Barra superior de marca/utilitários + Barra de abas grandes com borda dourada */}
      <header className="shrink-0 sticky top-0 z-40 w-full">
        {/* Linha 1: Pílula de marca no canto esquerdo + ícones redondos + Wi-Fi + Relógio */}
        <div className="h-9 xl:h-12 w-full max-w-[1720px] mx-auto pr-3 sm:pr-5 xl:pr-8 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onTabChange('tv')}
            className="h-full pl-3 sm:pl-5 xl:pl-7 pr-6 xl:pr-8 rounded-br-3xl bg-white/[0.07] hover:bg-white/[0.11] border-r border-b border-white/[0.08] flex items-center gap-2 transition-colors active:scale-95"
          >
            <div className="w-6 h-6 xl:w-7 xl:h-7 rounded-lg bg-gradient-to-br from-amber-400 via-red-500 to-rose-700 flex items-center justify-center text-white shadow-sm shadow-red-600/40">
              <Radio className="w-3.5 h-3.5 xl:w-4 xl:h-4" strokeWidth={2.4} />
            </div>
            <span className="text-sm xl:text-lg font-bold tracking-tight text-white">
              kestrel<span className="text-amber-400">TV</span>
            </span>
          </button>

          {/* Ícones utilitários circulares + Wi-Fi + Relógio (estilo UniTV) */}
          <div className="flex items-center gap-1.5 xl:gap-2.5">
            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={promptInstall}
                className="h-7 xl:h-8 px-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 text-zinc-100 text-[11px] xl:text-xs font-semibold flex items-center gap-1.5 transition-all"
              >
                <Download className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Instalar</span>
              </button>
            )}

            {onQuickSearch && (
              <button
                type="button"
                onClick={onQuickSearch}
                title="Buscar canais"
                aria-label="Buscar canais"
                className="w-7 h-7 xl:w-9 xl:h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/10 text-zinc-200 flex items-center justify-center transition-all"
              >
                <Search className="w-3.5 h-3.5 xl:w-4 xl:h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onTabChange('favorites')}
              title="Favoritos"
              aria-label="Favoritos"
              className={`relative w-7 h-7 xl:w-9 xl:h-9 rounded-full border flex items-center justify-center transition-all ${
                activeTab === 'favorites'
                  ? 'bg-amber-500/20 border-amber-400/70 text-amber-300'
                  : 'bg-white/[0.08] hover:bg-white/[0.16] border-white/10 text-zinc-200'
              }`}
            >
              <Star className="w-3.5 h-3.5 xl:w-4 xl:h-4" />
              {favoritesCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-red-600 text-[9px] font-bold text-white flex items-center justify-center tabular-nums">
                  {favoritesCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onTabChange('settings')}
              title="Ajustes"
              aria-label="Ajustes"
              className={`w-7 h-7 xl:w-9 xl:h-9 rounded-full border flex items-center justify-center transition-all ${
                activeTab === 'settings'
                  ? 'bg-amber-500/20 border-amber-400/70 text-amber-300'
                  : 'bg-white/[0.08] hover:bg-white/[0.16] border-white/10 text-zinc-200'
              }`}
            >
              <Settings className="w-3.5 h-3.5 xl:w-4 xl:h-4" />
            </button>

            <div className="hidden sm:flex items-center gap-1.5 pl-2 text-zinc-300">
              <span className="text-[10px] xl:text-xs font-mono text-zinc-400 tabular-nums">
                {channelsCount} CH
              </span>
              <Wifi className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-zinc-200" />
              <span className="text-xs xl:text-base font-semibold font-mono text-white tabular-nums tracking-tight">
                {clock}
              </span>
            </div>
          </div>
        </div>

        {/* Linha 2: Abas grandes estilo UniTV (visível em TV/Desktop >= md: 768px) */}
        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-2 xl:gap-4 max-w-[1720px] mx-auto px-4 xl:px-7 pt-1 pb-1.5 xl:pt-2 xl:pb-2.5"
        >
          {tvTabs.map(({ id, label, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={`h-8 xl:h-10 px-4 xl:px-6 rounded-full text-xs xl:text-base tracking-wide flex items-center gap-2 transition-all active:scale-95 ${
                  active
                    ? 'bg-white/[0.09] border-2 border-amber-400 text-white font-extrabold shadow-md shadow-amber-500/15'
                    : 'border-2 border-transparent text-zinc-300/85 hover:text-white hover:bg-white/[0.05] font-semibold'
                }`}
              >
                <span>{label}</span>
                {badge !== undefined && (
                  <span
                    className={`text-[10px] xl:text-xs font-mono px-1.5 py-0.5 rounded-full tabular-nums ${
                      active ? 'bg-amber-400 text-zinc-950 font-bold' : 'bg-white/10 text-zinc-200'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="ml-auto hidden xl:flex items-center gap-1.5 text-xs text-zinc-400">
            <Clock className="w-3.5 h-3.5 text-amber-400/80" />
            <span>OK no player: Tela Cheia · ▲▼ Trocar canal</span>
          </div>
        </nav>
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
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#070d19]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
        aria-label="Navegação mobile"
      >
        <div className="grid grid-cols-5 h-16 px-1">
          {mobileNavItems.map(({ id, label, icon: Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={`relative flex flex-col items-center justify-center gap-1 rounded-xl my-1 transition-colors active:scale-95 ${
                  active ? 'text-amber-400' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.75} />
                  {badge !== undefined && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[15px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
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
