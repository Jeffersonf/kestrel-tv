import React, { useState } from 'react';
import {
  Lock,
  KeyRound,
  Globe,
  FolderGit2,
  Tv,
  Film,
  Download,
  ExternalLink,
  Play,
  Link2,
  Check,
  X,
} from 'lucide-react';
import { privateAuthService } from '../../services/privateAuthService';
import { privateCatalogService } from '../../services/privateCatalogService';
import { saimoVodService } from '../../services/saimoVodService';
import {
  PRIVATE_SITE_SOURCES,
  PRIVATE_GITHUB_SOURCES,
  PRIVATE_SAIMO_SOURCES,
  type PrivatePlaylistItem,
} from '../../services/privateSourcesRegistry';
import { PrivateLockScreen } from './PrivateLockScreen';
import { PrivatePlaylistPlayer } from './PrivatePlaylistPlayer';
import { SaimoVodView } from './SaimoVodView';

interface PrivateAreaViewProps {
  isUnlocked: boolean;
  onUnlockChange: (unlocked: boolean) => void;
}

type ActiveSubView =
  | { kind: 'hub' }
  | { kind: 'playlist'; sourceName: string; playlist: PrivatePlaylistItem }
  | { kind: 'saimo-vod' };

export const PrivateAreaView: React.FC<PrivateAreaViewProps> = ({
  isUnlocked,
  onUnlockChange,
}) => {
  const [subView, setSubView] = useState<ActiveSubView>({ kind: 'hub' });
  const [customUrl, setCustomUrl] = useState('');
  const [showPinEditor, setShowPinEditor] = useState(false);
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [pinMsg, setPinMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleLock = () => {
    privateAuthService.lockSession();
    privateCatalogService.clearCache();
    saimoVodService.clearCache();
    setSubView({ kind: 'hub' });
    setShowPinEditor(false);
    onUnlockChange(false);
  };

  const handleOpenCustomUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = customUrl.trim();
    if (!clean.startsWith('http://') && !clean.startsWith('https://')) return;
    setSubView({
      kind: 'playlist',
      sourceName: 'URL Personalizada',
      playlist: {
        id: `custom_${Date.now()}`,
        label: clean.split('/').pop() || 'Playlist',
        url: clean,
        isGzip: clean.toLowerCase().endsWith('.gz'),
      },
    });
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await privateAuthService.changePin(currentPinInput, newPinInput);
    if (res.ok) {
      setPinMsg({ type: 'ok', text: 'PIN atualizado neste dispositivo.' });
      setCurrentPinInput('');
      setNewPinInput('');
    } else {
      setPinMsg({ type: 'err', text: res.error || 'Erro ao alterar PIN.' });
    }
  };

  const handleResetPin = async () => {
    const res = await privateAuthService.resetPinToDefault(currentPinInput);
    if (res.ok) {
      setPinMsg({ type: 'ok', text: 'PIN restaurado para o padrão.' });
      setCurrentPinInput('');
      setNewPinInput('');
    } else {
      setPinMsg({ type: 'err', text: res.error || 'Informe o PIN atual para restaurar.' });
    }
  };

  if (!isUnlocked) {
    return (
      <PrivateLockScreen
        onUnlocked={() => {
          onUnlockChange(true);
        }}
      />
    );
  }

  if (subView.kind === 'playlist') {
    return (
      <PrivatePlaylistPlayer
        key={subView.playlist.id}
        playlist={subView.playlist}
        sourceName={subView.sourceName}
        onBack={() => setSubView({ kind: 'hub' })}
      />
    );
  }

  if (subView.kind === 'saimo-vod') {
    return <SaimoVodView onBack={() => setSubView({ kind: 'hub' })} />;
  }

  return (
    <div className="flex-1 w-full max-w-[1400px] mx-auto px-3 sm:px-5 py-5 space-y-6">
      {/* Cabeçalho da Área Privada */}
      <div className="bg-zinc-900/70 border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-red-500" />
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white">
              Área Privada · Hub de Canais & Fontes
            </h1>
          </div>
          <p className="text-xs text-zinc-400">
            Reprodução isolada da aba Ao Vivo principal. Suporta listas M3U/M3U8, TXT, .m3u8.gz, +18 e catálogo VOD do Saimo.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setShowPinEditor((v) => !v);
              setPinMsg(null);
            }}
            className="h-9 px-3.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-200 flex items-center gap-1.5 transition-all active:scale-95"
          >
            <KeyRound className="w-3.5 h-3.5 text-zinc-400" />
            <span>Alterar PIN</span>
          </button>

          <button
            type="button"
            onClick={handleLock}
            className="h-9 px-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white flex items-center gap-1.5 shadow-sm shadow-red-600/20 transition-all active:scale-95"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Trancar</span>
          </button>
        </div>
      </div>

      {/* Painel de alteração de PIN */}
      {showPinEditor && (
        <form
          onSubmit={(e) => void handleChangePin(e)}
          className="bg-zinc-900/80 border border-white/[0.08] rounded-2xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
              Alterar PIN deste dispositivo (4 a 8 dígitos)
            </h2>
            <button
              type="button"
              onClick={() => setShowPinEditor(false)}
              className="text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="password"
              inputMode="numeric"
              value={currentPinInput}
              onChange={(e) => setCurrentPinInput(e.target.value.replace(/\D/g, '').slice(0, 8))}
              placeholder="PIN atual"
              className="h-10 px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:ring-2 focus:ring-red-600"
            />
            <input
              type="password"
              inputMode="numeric"
              value={newPinInput}
              onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 8))}
              placeholder="Novo PIN (4 a 8 dígitos)"
              className="h-10 px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          {pinMsg && (
            <p
              className={`text-xs flex items-center gap-1.5 ${
                pinMsg.type === 'ok' ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {pinMsg.type === 'ok' && <Check className="w-3.5 h-3.5" />}
              <span>{pinMsg.text}</span>
            </p>
          )}

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="submit"
              className="h-9 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white"
            >
              Salvar novo PIN
            </button>
            {privateAuthService.hasCustomPin() && (
              <button
                type="button"
                onClick={() => void handleResetPin()}
                className="h-9 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-200"
              >
                Restaurar PIN padrão
              </button>
            )}
          </div>
        </form>
      )}

      {/* SEÇÃO 1: SITES */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-red-500" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300">Sites</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {PRIVATE_SITE_SOURCES.map((site) => (
            <div
              key={site.id}
              className="bg-zinc-900/60 border border-white/[0.08] rounded-2xl p-4 flex items-center justify-between gap-4"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white">{site.name}</h3>
                  <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-[10px] font-medium text-zinc-300">
                    {site.badge}
                  </span>
                </div>
                <p className="text-xs text-zinc-400">{site.description}</p>
                <p className="text-[11px] font-mono text-zinc-500 truncate">{site.url}</p>
              </div>

              <a
                href={site.url}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5 shrink-0 transition-all"
              >
                <span>Abrir</span>
                <ExternalLink className="w-3.5 h-3.5 text-red-500" />
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* SEÇÃO 2: SAIMO */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Tv className="w-4 h-4 text-red-500" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300">Saimo</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {PRIVATE_SAIMO_SOURCES.map((item) => (
            <div
              key={item.id}
              className="bg-zinc-900/60 border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  {item.kind === 'downloads' && <Download className="w-4 h-4 text-red-500" />}
                  {item.kind === 'channels' && <Tv className="w-4 h-4 text-red-500" />}
                  {item.kind === 'vod' && <Film className="w-4 h-4 text-red-500" />}
                  <h3 className="text-sm font-bold text-white">{item.name}</h3>
                </div>
                <p className="text-xs text-zinc-400">{item.description}</p>
                <p className="text-[11px] font-mono text-zinc-500 truncate">{item.url}</p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {item.kind === 'channels' && item.playlist && (
                  <button
                    type="button"
                    onClick={() =>
                      setSubView({
                        kind: 'playlist',
                        sourceName: item.name,
                        playlist: item.playlist!,
                      })
                    }
                    className="h-9 px-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-all active:scale-95"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Assistir Canais</span>
                  </button>
                )}

                {item.kind === 'vod' && (
                  <button
                    type="button"
                    onClick={() => setSubView({ kind: 'saimo-vod' })}
                    className="h-9 px-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-all active:scale-95"
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>Abrir Filmes & Séries</span>
                  </button>
                )}

                {item.secondaryUrl && (
                  <a
                    href={item.secondaryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-9 px-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-all"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{item.secondaryLabel || 'Releases'}</span>
                  </a>
                )}

                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-300 inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Link</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SEÇÃO 3: GITHUB */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <FolderGit2 className="w-4 h-4 text-red-500" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
              GitHub · Listas IPTV ({PRIVATE_GITHUB_SOURCES.length} fontes)
            </h2>
          </div>
        </div>

        {/* Carregamento rápido por URL avulsa */}
        <form
          onSubmit={handleOpenCustomUrl}
          className="bg-zinc-900/50 border border-white/[0.08] rounded-2xl p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
        >
          <div className="relative flex-1">
            <Link2 className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="url"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="Cole qualquer URL .m3u, .m3u8, .m3u8.gz ou .txt para reproduzir na área privada..."
              className="w-full h-10 pl-9 pr-3 bg-zinc-950 border border-zinc-800 rounded-xl text-xs text-zinc-100 font-mono placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>
          <button
            type="submit"
            disabled={!customUrl.trim().startsWith('http')}
            className="h-10 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
          >
            <Play className="w-3.5 h-3.5 text-red-500" />
            <span>Abrir URL</span>
          </button>
        </form>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {PRIVATE_GITHUB_SOURCES.map((source) => (
            <div
              key={source.id}
              className="bg-zinc-900/60 border border-white/[0.08] rounded-2xl p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <h3 className="text-sm font-bold text-white">{source.name}</h3>
                  <p className="text-xs text-zinc-400">{source.description}</p>
                </div>
                <a
                  href={source.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-2.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-white/[0.08] text-[11px] font-semibold text-zinc-300 inline-flex items-center gap-1 shrink-0"
                >
                  <span>GitHub</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                {source.playlists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() =>
                      setSubView({
                        kind: 'playlist',
                        sourceName: source.name,
                        playlist: pl,
                      })
                    }
                    className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1.5 transition-all active:scale-95 ${
                      pl.isAdult
                        ? 'bg-red-950/50 hover:bg-red-900/60 border-red-500/40 text-red-200'
                        : 'bg-zinc-950 hover:bg-zinc-800 border-white/[0.08] text-zinc-200 hover:border-red-500/40'
                    }`}
                  >
                    <Play className="w-3 h-3 text-red-500 shrink-0" />
                    <span>{pl.label}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
