import React, { useState } from 'react';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { storageService, DEFAULT_SETTINGS } from '../../services/storageService';
import { themeService, type ThemeChoice } from '../../services/themeService';
import type { AppSettings } from '../../types';
import { Icon, type IconName } from '../common/Icon';

interface SettingsModalProps {
  onReloadCatalog: () => void;
}

const SOURCE_PRESETS = [
  { label: 'Unificado', url: DEFAULT_SETTINGS.channelCatalogUrl },
  { label: 'Cópia local', url: './data/catalogo.txt' },
  { label: 'iptv-org BR', url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/br.m3u' },
  { label: 'Pluto TV BR', url: 'https://raw.githubusercontent.com/Llorchico/Pluto/main/pluto_br.m3u' },
  { label: 'FreeLiveSports', url: 'https://raw.githubusercontent.com/Llorchico/FreeLiveSports/main/freelivesports.m3u' },
  { label: 'iptv-com BR', url: 'https://raw.githubusercontent.com/iptv-com/iptv/main/lists/brazil.m3u' },
  { label: 'Free-TV BR', url: 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlists/playlist_brazil.m3u8' },
] as const;

const THEMES: { id: ThemeChoice; label: string }[] = [
  { id: 'dark', label: 'Escuro' },
  { id: 'light', label: 'Claro' },
  { id: 'system', label: 'Automático' },
];

const Tile: React.FC<{ icon: IconName }> = ({ icon }) => (
  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-soft text-accent">
    <Icon name={icon} className="h-[22px] w-[22px]" />
  </span>
);

const Choice: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({
  active,
  onClick,
  children,
}) => (
  <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className={`h-11 rounded-full px-4 text-[15px] font-medium transition-colors duration-150 ${
      active ? 'bg-primary text-white' : 'border border-hair bg-pill text-label'
    }`}
  >
    {children}
  </button>
);

const SwitchRow: React.FC<{
  icon: IconName;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}> = ({ icon, label, checked, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="row min-h-[60px] px-2.5"
  >
    <Tile icon={icon} />
    <span className="flex-1 text-[17px]">{label}</span>
    <span
      className={`flex h-8 w-[52px] shrink-0 items-center rounded-full border p-1 transition-colors duration-150 ${
        checked ? 'justify-end border-white/40 bg-primary' : 'justify-start border-hair bg-pill'
      }`}
    >
      <span className={`h-6 w-6 rounded-full ${checked ? 'bg-white' : 'bg-label-2'}`} />
    </span>
  </button>
);

export const SettingsModal: React.FC<SettingsModalProps> = ({ onReloadCatalog }) => {
  const [settings, setSettings] = useState<AppSettings>(() => storageService.getSettings());
  const [theme, setTheme] = useState<ThemeChoice>(() => themeService.get());
  const [saved, setSaved] = useState(false);
  const { isInstalled, isInstallable, promptInstall } = usePwaInstall();

  const commit = (next: AppSettings) => {
    setSettings(next);
    storageService.saveSettings(next);
    onReloadCatalog();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div
      data-nav-start
      data-nav-group
      data-nav-scroll
      className="min-h-0 flex-1 overflow-y-auto px-4 pb-32 pt-[calc(16px+env(safe-area-inset-top))] tv:px-6 tv:pb-8 tv:pt-1"
    >
      <div className="mx-auto max-w-2xl space-y-4">
        <h1 className="text-[34px] font-medium leading-tight tracking-[-0.02em] tv:sr-only">
          Ajustes
        </h1>

        <section className="card p-4">
          <h2 className="mb-3 flex items-center gap-3 text-[17px]">
            <Tile icon="dark_mode" />
            Aparência
          </h2>
          <div className="flex flex-wrap gap-2">
            {THEMES.map(({ id, label }) => (
              <Choice
                key={id}
                active={theme === id}
                onClick={() => {
                  setTheme(id);
                  themeService.set(id);
                }}
              >
                {label}
              </Choice>
            ))}
          </div>
        </section>

        <section className="card p-4">
          <h2 className="mb-3 flex items-center gap-3 text-[17px]">
            <Tile icon="list" />
            Lista de canais
          </h2>
          <div className="flex flex-wrap gap-2">
            {SOURCE_PRESETS.map((preset) => (
              <Choice
                key={preset.label}
                active={settings.channelCatalogUrl.trim() === preset.url}
                onClick={() => setSettings({ ...settings, channelCatalogUrl: preset.url })}
              >
                {preset.label}
              </Choice>
            ))}
          </div>
          <input
            type="text"
            inputMode="url"
            value={settings.channelCatalogUrl}
            onChange={(e) => setSettings({ ...settings, channelCatalogUrl: e.target.value })}
            aria-label="Endereço da lista de canais"
            placeholder={DEFAULT_SETTINGS.channelCatalogUrl}
            className="field mt-3"
          />
          {/pluto(tv)?[_-]?br\.m3u/i.test(settings.channelCatalogUrl) && !settings.useProxy && (
            <p className="mt-2 text-[14px] text-alert">A Pluto TV BR só abre com proxy.</p>
          )}
        </section>

        <section className="card p-4">
          <h2 className="mb-3 flex items-center gap-3 text-[17px]">
            <Tile icon="event" />
            Guia de programação
          </h2>
          <input
            type="text"
            inputMode="url"
            value={settings.epgUrl}
            onChange={(e) => setSettings({ ...settings, epgUrl: e.target.value })}
            aria-label="Endereço do guia de programação"
            placeholder={DEFAULT_SETTINGS.epgUrl}
            className="field"
          />
        </section>

        <section className="card p-1.5">
          <SwitchRow
            icon="link"
            label="Conexão direta"
            checked={settings.zeroProxyMode}
            onChange={(zeroProxyMode) => setSettings({ ...settings, zeroProxyMode })}
          />
          <SwitchRow
            icon="public"
            label="Usar proxy"
            checked={settings.useProxy}
            onChange={(useProxy) => setSettings({ ...settings, useProxy })}
          />
          {settings.useProxy && (
            <div className="p-2.5">
              <input
                type="text"
                inputMode="url"
                value={settings.proxyUrl}
                onChange={(e) => setSettings({ ...settings, proxyUrl: e.target.value })}
                aria-label="Endereço do proxy"
                placeholder="https://seu-worker.workers.dev/?url="
                className="field"
              />
            </div>
          )}
        </section>

        {!isInstalled && isInstallable && (
          <section className="card p-1.5">
            <button type="button" onClick={promptInstall} className="row min-h-[60px] px-2.5">
              <Tile icon="file_download" />
              <span className="flex-1 text-[17px]">Instalar o app</span>
              <Icon name="chevron_right" className="sub h-6 w-6" />
            </button>
          </section>
        )}

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => commit({ ...DEFAULT_SETTINGS })}
            className="btn btn-soft h-12 flex-1"
          >
            Restaurar
          </button>
          <button type="button" onClick={() => commit(settings)} className="btn btn-main h-12 flex-1">
            {saved && <Icon name="check" />}
            {saved ? 'Salvo' : 'Salvar'}
          </button>
        </div>
      </div>
    </div>
  );
};
