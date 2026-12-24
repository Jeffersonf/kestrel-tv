import React, { useState } from 'react';
import { RefreshCw, Check, Download } from 'lucide-react';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { storageService, DEFAULT_SETTINGS } from '../../services/storageService';
import type { AppSettings } from '../../types';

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

export const SettingsModal: React.FC<SettingsModalProps> = ({ onReloadCatalog }) => {
  const [settings, setSettings] = useState<AppSettings>(() => storageService.getSettings());
  const [saved, setSaved] = useState(false);
  const { isInstalled, isInstallable, promptInstall } = usePwaInstall();

  const handleSave = () => {
    storageService.saveSettings(settings);
    onReloadCatalog();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const handleReset = () => {
    const clean = { ...DEFAULT_SETTINGS };
    setSettings(clean);
    storageService.saveSettings(clean);
    onReloadCatalog();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="w-full max-w-2xl mx-auto px-4 sm:px-6 pt-3 pb-10 xl:py-8 space-y-6">
      {/* Large Title exatamente igual ao config-dark.png do Tuiuiú */}
      <h1 className="text-[32px] xl:text-[36px] font-bold tracking-[-0.03em] leading-tight text-white px-1">
        Ajustes
      </h1>

      {/* Seção 1: Lista de canais (rótulo fora, card #1C1C1E liso sem borda) */}
      <section className="space-y-2">
        <h2 className="text-[13px] font-medium text-[#98989f] px-4">Lista de canais</h2>
        <div className="p-4 sm:p-5 rounded-[22px] bg-[#1c1c1e] space-y-3.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            {SOURCE_PRESETS.map((preset) => {
              const isActive = settings.channelCatalogUrl.trim() === preset.url;
              return (
                <button
                  key={preset.label}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() =>
                    setSettings({
                      ...settings,
                      channelCatalogUrl: preset.url,
                    })
                  }
                  className={`h-8 px-3.5 rounded-full text-xs font-semibold transition-colors duration-150 ${
                    isActive
                      ? 'bg-white text-black'
                      : 'bg-[#2c2c2e] text-white/85 hover:bg-[#3a3a3c]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={settings.channelCatalogUrl}
            onChange={(e) => setSettings({ ...settings, channelCatalogUrl: e.target.value })}
            placeholder="https://canais-saimo.pages.dev/catalogo.txt"
            className="w-full h-11 px-3.5 bg-[#2c2c2e] rounded-xl text-xs sm:text-sm text-white placeholder-[#98989f] font-mono"
          />

          {/pluto(tv)?[_-]?br\.m3u/i.test(settings.channelCatalogUrl) && !settings.useProxy && (
            <p className="text-xs text-[#ff4d63]">
              A Pluto TV BR bloqueia CORS direto no navegador; ative um proxy CORS abaixo.
            </p>
          )}
        </div>
      </section>

      {/* Seção 2: Guia EPG */}
      <section className="space-y-2">
        <h2 className="text-[13px] font-medium text-[#98989f] px-4">Guia de programação</h2>
        <div className="p-4 sm:p-5 rounded-[22px] bg-[#1c1c1e]">
          <input
            type="text"
            value={settings.epgUrl}
            onChange={(e) => setSettings({ ...settings, epgUrl: e.target.value })}
            placeholder="https://canais-saimo.pages.dev/epg.json"
            className="w-full h-11 px-3.5 bg-[#2c2c2e] rounded-xl text-xs sm:text-sm text-white placeholder-[#98989f] font-mono"
          />
        </div>
      </section>

      {/* Seção 3: Conexão (switches monocromáticos iguais ao config-dark.png do Tuiuiú!) */}
      <section className="space-y-2">
        <h2 className="text-[13px] font-medium text-[#98989f] px-4">Conexão</h2>
        <div className="rounded-[22px] bg-[#1c1c1e] divide-y divide-white/[0.06]">
          <div className="px-4 sm:px-5 py-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[15px] font-medium text-white">Conexão direta</p>
              <p className="text-xs text-[#98989f] mt-0.5">
                Reproduz sem proxy nos streams compatíveis
              </p>
            </div>

            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={settings.zeroProxyMode}
                onChange={(e) => setSettings({ ...settings, zeroProxyMode: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-12 h-7 bg-[#2c2c2e] rounded-full peer peer-checked:bg-white after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-6 after:h-6 after:bg-white peer-checked:after:bg-black after:rounded-full after:transition-transform after:duration-150 peer-checked:after:translate-x-5" />
            </label>
          </div>

          <div className="px-4 sm:px-5 py-4 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[15px] font-medium text-white">Proxy CORS</p>
                <p className="text-xs text-[#98989f] mt-0.5">
                  Opcional, apenas se você usar proxy próprio
                </p>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={settings.useProxy}
                  onChange={(e) => setSettings({ ...settings, useProxy: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-12 h-7 bg-[#2c2c2e] rounded-full peer peer-checked:bg-white after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-6 after:h-6 after:bg-white peer-checked:after:bg-black after:rounded-full after:transition-transform after:duration-150 peer-checked:after:translate-x-5" />
              </label>
            </div>

            {settings.useProxy && (
              <input
                type="text"
                value={settings.proxyUrl}
                onChange={(e) => setSettings({ ...settings, proxyUrl: e.target.value })}
                placeholder="https://seu-worker.workers.dev/?url="
                className="w-full h-11 px-3.5 bg-[#2c2c2e] rounded-xl text-xs sm:text-sm text-white placeholder-[#98989f] font-mono"
              />
            )}
          </div>
        </div>
      </section>

      {/* Aplicativo */}
      <section className="space-y-2">
        <h2 className="text-[13px] font-medium text-[#98989f] px-4">Aplicativo</h2>
        <div className="px-4 sm:px-5 py-4 rounded-[22px] bg-[#1c1c1e] flex items-center justify-between gap-3 flex-wrap">
          <div>
            <p className="text-[15px] font-medium text-white">
              {isInstalled ? 'Instalado neste aparelho' : 'Aberto no navegador'}
            </p>
            <p className="text-xs text-[#98989f] mt-0.5">
              Adicione à tela inicial para abrir em tela cheia
            </p>
          </div>

          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={promptInstall}
              className="h-9 px-4 rounded-full bg-[#2c2c2e] hover:bg-[#3a3a3c] text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Instalar
            </button>
          )}
        </div>
      </section>

      {/* Ações finais */}
      <div className="pt-1 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleReset}
          className="h-11 px-5 rounded-full bg-[#1c1c1e] hover:bg-[#2c2c2e] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors duration-150"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          Restaurar padrões
        </button>

        <button
          type="button"
          onClick={handleSave}
          className="h-11 px-6 rounded-full bg-white hover:bg-zinc-200 text-black text-xs sm:text-sm font-bold flex items-center gap-2 transition-transform duration-150 active:scale-95"
        >
          {saved && <Check className="w-4 h-4" aria-hidden="true" />}
          {saved ? 'Salvo.' : 'Salvar'}
        </button>
      </div>
    </div>
  );
};
