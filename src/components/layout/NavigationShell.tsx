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
      } bg-[#0a0b0f] text-zinc-100 flex flex-col`}
    >
      {/* Header em 1 única linha limpa — zero blur pesado, foco direto no conteúdo */}
      <header className="shrink-0 h-11 xl:h-14 w-full bg-[#0a0b0f] border-b border-white/[0.07]">
        <div className="h-full max-w-[1720px] mx-auto px-3 sm:px-5 xl:px-7 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onTabChange('tv')}
            className="flex items-center gap-2 rounded-lg px-1 py-0.5"
          >
            <div className="w-6 h-6 xl:w-7 xl:h-7 rounded-lg bg-[#e50914] flex items-center justify-center text-white">
              <Radio className="w-3.5 h-3.5 xl:w-4 xl:h-4" strokeWidth={2.4} />
            </div>
            <span className="text-sm xl:text-lg font-bold tracking-tight text-white">
              kestrel<span className="text-[#e50914]">TV</span>
            </span>
          </button>

          {/* 3 abas limpas e diretas para TV / Desktop */}
          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-1.5"
          >
            {navItems.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onTabChange(id)}
                  className={`h-8 xl:h-9 px-4 xl:px-5 rounded-lg text-xs xl:text-sm font-semibold flex items-center gap-2 ${
                    active
                      ? 'bg-[#e50914] text-white'
                      : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 xl:w-4 xl:h-4" strokeWidth={2} />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Direita: Relógio limpo (e botão Instalar só em navegadores PWA) */}
          <div className="flex items-center gap-2">
            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={promptInstall}
                className="h-8 px-2.5 rounded-lg bg-[#161822] hover:bg-[#222534] border border-white/10 text-zinc-200 text-xs font-semibold flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#e50914]" />
                <span className="hidden sm:inline">Instalar</span>
              </button>
            )}

            <span className="text-xs xl:text-base font-mono font-semibold text-zinc-300 tabular-nums">
              {clock}
            </span>
          </div>
        </div>
      </header>

      <main
        className={`flex-1 flex flex-col ${
          isFixedLayout ? 'min-h-0 overflow-hidden pb-14 md:pb-0' : 'pb-16 md:pb-0'
        }`}
      >
        {children}
      </main>

      {/* Navegação mobile (< 768px) */}
      <nav
        aria-label="Navegação mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-[#0e1017] border-t border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-3 h-full">
          {navItems.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={`flex flex-col items-center justify-center gap-0.5 ${
                  active ? 'text-[#e50914]' : 'text-zinc-400'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.75} />
                <span className="text-[10px] font-medium">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
