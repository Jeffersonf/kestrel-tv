import React, { useState } from 'react';
import {
  Globe,
  Shield,
  Zap,
  RefreshCw,
  Check,
  Download,
  CheckCircle2,
  CalendarClock,
} from 'lucide-react';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { storageService, DEFAULT_SETTINGS } from '../../services/storageService';
import type { AppSettings } from '../../types';

interface SettingsModalProps {
  onReloadCatalog: () => void;
}

const SOURCE_PRESETS = [
  {
    label: 'Unificado',
    url: DEFAULT_SETTINGS.channelCatalogUrl,
  },
  {
    label: 'Cópia local',
    url: './data/catalogo.txt',
  },
  {
    label: 'iptv-org BR',
    url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/br.m3u',
  },
  {
    label: 'Pluto TV BR',
    url: 'https://raw.githubusercontent.com/Llorchico/Pluto/main/pluto_br.m3u',
  },
  {
    label: 'FreeLiveSports',
    url: 'https://raw.githubusercontent.com/Llorchico/FreeLiveSports/main/freelivesports.m3u',
  },
  {
    label: 'iptv-com BR',
    url: 'https://raw.githubusercontent.com/iptv-com/iptv/main/lists/brazil.m3u',
  },
  {
    label: 'Free-TV BR',
    url: 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlists/playlist_brazil.m3u8',
  },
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
    <div className="w-full max-w-2xl mx-auto px-4 sm:px-6 py-5 xl:py-8 space-y-4">
      <div className="px-1">
        <h1 className="text-2xl xl:text-[32px] font-bold tracking-[-0.025em] text-white">
          Ajustes
        </h1>
        <p className="text-xs sm:text-sm text-[#a1a1a8] mt-1">
          Origem dos canais, guia EPG, proxy opcional e instalação.
        </p>
      </div>

      {/* Lista de canais */}
      <section className="p-4 sm:p-5 rounded-[22px] bg-[#1c1c1e] border border-[#38383a] space-y-3.5">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-[#a1a1a8]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-white">Lista de canais (.txt ou .m3u/.m3u8)</h2>
        </div>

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
                className={`h-8 px-3 rounded-full text-xs font-medium border transition-colors duration-150 ${
                  isActive
                    ? 'bg-white border-white text-black font-semibold'
                    : 'bg-[#2c2c2e] border-[#38383a] text-[#a1a1a8] hover:text-white'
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
          className="w-full h-11 px-3.5 bg-[#2c2c2e] border border-[#38383a] rounded-xl text-xs sm:text-sm text-white placeholder-[#a1a1a8] font-mono"
        />

        {/pluto(tv)?[_-]?br\.m3u/i.test(settings.channelCatalogUrl) && !settings.useProxy && (
          <p className="text-xs text-[#ff4d63]">
            Os streams da Pluto TV BR bloqueiam CORS direto no navegador; ative um proxy CORS abaixo.
          </p>
        )}
      </section>

      {/* Guia EPG */}
      <section className="p-4 sm:p-5 rounded-[22px] bg-[#1c1c1e] border border-[#38383a] space-y-3">
        <div className="flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-[#a1a1a8]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-white">Guia de programação (EPG JSON)</h2>
        </div>
        <input
          type="text"
          value={settings.epgUrl}
          onChange={(e) => setSettings({ ...settings, epgUrl: e.target.value })}
          placeholder="https://canais-saimo.pages.dev/epg.json"
          className="w-full h-11 px-3.5 bg-[#2c2c2e] border border-[#38383a] rounded-xl text-xs sm:text-sm text-white placeholder-[#a1a1a8] font-mono"
        />
      </section>

      {/* Lista agrupada: conexão direta e proxy */}
      <section className="rounded-[22px] bg-[#1c1c1e] border border-[#38383a] divide-y divide-[#38383a]/70">
        <div className="p-4 sm:p-5 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Zap className="w-4 h-4 text-[#30d158] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-white">Conexão direta (sem proxy)</h2>
              <p className="text-xs text-[#a1a1a8] mt-0.5">
                Prioriza reprodução direta nos streams compatíveis.
              </p>
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={settings.zeroProxyMode}
              onChange={(e) => setSettings({ ...settings, zeroProxyMode: e.target.checked })}
              className="sr-only peer"
            />
            <div className="w-12 h-7 bg-[#38383a] rounded-full peer peer-checked:bg-[#30d158] after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-6 after:h-6 after:bg-white after:rounded-full after:transition-transform after:duration-150 peer-checked:after:translate-x-5" />
          </label>
        </div>

        <div className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Shield className="w-4 h-4 text-[#a1a1a8] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-white">Proxy CORS personalizado</h2>
                <p className="text-xs text-[#a1a1a8] mt-0.5">
                  Opcional. Use apenas se hospedar um proxy próprio.
                </p>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={settings.useProxy}
                onChange={(e) => setSettings({ ...settings, useProxy: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-12 h-7 bg-[#38383a] rounded-full peer peer-checked:bg-[#30d158] after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-6 after:h-6 after:bg-white after:rounded-full after:transition-transform after:duration-150 peer-checked:after:translate-x-5" />
            </label>
          </div>

          {settings.useProxy && (
            <input
              type="text"
              value={settings.proxyUrl}
              onChange={(e) => setSettings({ ...settings, proxyUrl: e.target.value })}
              placeholder="https://seu-worker.workers.dev/?url="
              className="w-full h-11 px-3.5 bg-[#2c2c2e] border border-[#38383a] rounded-xl text-xs sm:text-sm text-white placeholder-[#a1a1a8] font-mono"
            />
          )}
        </div>
      </section>

      {/* Instalação */}
      <section className="p-4 sm:p-5 rounded-[22px] bg-[#1c1c1e] border border-[#38383a] flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          {isInstalled ? (
            <CheckCircle2 className="w-4 h-4 text-[#30d158] shrink-0" aria-hidden="true" />
          ) : (
            <Globe className="w-4 h-4 text-[#a1a1a8] shrink-0" aria-hidden="true" />
          )}
          <div>
            <p className="text-sm font-semibold text-white">
              {isInstalled ? 'Aplicativo instalado' : 'Executando no navegador'}
            </p>
            <p className="text-xs text-[#a1a1a8]">
              No celular, adicione à tela inicial para abrir em tela cheia.
            </p>
          </div>
        </div>

        {!isInstalled && isInstallable && (
          <button
            type="button"
            onClick={promptInstall}
            className="h-10 px-4 rounded-full bg-[#2c2c2e] hover:bg-[#3a3a3c] border border-[#38383a] text-white text-xs font-semibold flex items-center gap-2 transition-colors duration-150"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Instalar aplicativo
          </button>
        )}
      </section>

      {/* Ações finais */}
      <div className="pt-1 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleReset}
          className="h-11 px-4 rounded-full bg-[#1c1c1e] hover:bg-[#2c2c2e] border border-[#38383a] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors duration-150"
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
          {saved ? 'Alterações salvas.' : 'Salvar alterações'}
        </button>
      </div>
    </div>
  );
};
