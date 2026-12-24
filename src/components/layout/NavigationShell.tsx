import React, { useEffect, useState } from 'react';
import { Icon, type IconName } from '../common/Icon';

export type NavTab = 'tv' | 'football' | 'settings';

interface NavigationShellProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  children: React.ReactNode;
}

const TABS: { id: NavTab; label: string; icon: IconName }[] = [
  { id: 'tv', label: 'TV', icon: 'live_tv' },
  { id: 'football', label: 'Jogos', icon: 'sports_soccer' },
  { id: 'settings', label: 'Ajustes', icon: 'settings' },
];

function getTimeLabel(): string {
  return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export const NavigationShell: React.FC<NavigationShellProps> = ({
  activeTab,
  onTabChange,
  children,
}) => {
  const [clock, setClock] = useState<string>(getTimeLabel);

  useEffect(() => {
    const id = window.setInterval(() => setClock(getTimeLabel()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-bg text-label">
      {/* TV: abas grandes em cima. A aba troca só de passar por ela com o controle. */}
      <header className="mx-auto hidden w-full max-w-[1760px] shrink-0 items-center gap-6 px-6 pb-3 pt-4 tv:flex xl:px-10 xl:pt-6 low:pb-2 low:pt-2">
        <img src="./icons/icon.svg" alt="kestrelTV" className="h-10 w-10 xl:h-12 xl:w-12" />
        <nav aria-label="Abas" data-nav-group className="flex items-center gap-2">
          {TABS.map(({ id, label }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                data-active={active}
                aria-current={active ? 'page' : undefined}
                onFocus={() => {
                  if (!active) onTabChange(id);
                }}
                onClick={() => onTabChange(id)}
                className={`h-11 rounded-full px-5 text-[20px] transition-colors duration-150 xl:h-12 xl:px-6 xl:text-[22px] ${
                  active ? 'bg-primary font-medium text-white' : 'text-label-2'
                }`}
              >
                {label}
              </button>
            );
          })}
        </nav>
        <span className="tnum ml-auto text-[20px] font-medium xl:text-[22px]">{clock}</span>
      </header>

      <main className="flex min-h-0 flex-1 flex-col">{children}</main>

      <nav
        aria-label="Abas"
        className={`fixed bottom-[calc(16px+env(safe-area-inset-bottom))] left-4 z-40 mx-auto flex max-w-md rounded-full border border-hair bg-surface p-1 tv:hidden ${
          activeTab === 'settings' ? 'right-4' : 'right-[88px]'
        }`}
      >
        {TABS.map(({ id, label, icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              aria-current={active ? 'page' : undefined}
              className={`flex h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[12px] font-medium transition-colors duration-150 ${
                active ? 'bg-soft text-accent' : 'text-label-2'
              }`}
            >
              <Icon name={icon} className="h-6 w-6" />
              {label}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
