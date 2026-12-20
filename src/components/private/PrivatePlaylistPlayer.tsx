import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ArrowLeft,
  RefreshCw,
  ExternalLink,
  Search,
  X,
  AlertTriangle,
  Tv,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
} from 'lucide-react';
import type { PrivatePlaylistItem } from '../../services/privateSourcesRegistry';
import {
  privateCatalogService,
  type PrivateChannel,
  type PrivatePlaylistResult,
} from '../../services/privateCatalogService';
import { VideoPlayer } from '../player/VideoPlayer';

interface PrivatePlaylistPlayerProps {
  playlist: PrivatePlaylistItem;
  sourceName: string;
  onBack: () => void;
}

const RENDER_CHUNK = 300;

function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export const PrivatePlaylistPlayer: React.FC<PrivatePlaylistPlayerProps> = ({
  playlist,
  sourceName,
  onBack,
}) => {
  const [data, setData] = useState<PrivatePlaylistResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedChannel, setSelectedChannel] = useState<PrivateChannel | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [visibleLimit, setVisibleLimit] = useState(RENDER_CHUNK);

  const loadList = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      setError(null);
      try {
        const res = await privateCatalogService.fetchPlaylist(playlist.url, forceRefresh);
        setData(res);
        setSelectedChannel((prev) => {
          if (prev) {
            const match = res.channels.find((c) => c.id === prev.id);
            if (match) return match;
          }
          return res.channels[0] || null;
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao carregar playlist.');
      } finally {
        setLoading(false);
      }
    },
    [playlist.url]
  );

  useEffect(() => {
    let cancelled = false;
    privateCatalogService
      .fetchPlaylist(playlist.url, false)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setSelectedChannel(res.channels[0] || null);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Erro ao carregar playlist.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [playlist.url]);

  const channels = useMemo(() => data?.channels || [], [data]);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ch of channels) {
      counts.set(ch.category, (counts.get(ch.category) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [channels]);

  const filteredChannels = useMemo(() => {
    let list = channels;
    if (selectedCategory !== 'Todos') {
      list = list.filter((c) => c.category === selectedCategory);
    }
    if (searchQuery.trim()) {
      const q = normalizeText(searchQuery);
      list = list.filter((c) => {
        return (
          normalizeText(c.name).includes(q) ||
          normalizeText(c.category).includes(q) ||
          String(c.number || '') === q
        );
      });
    }
    return list;
  }, [channels, selectedCategory, searchQuery]);

  const visibleRows = useMemo(() => {
    if (searchQuery.trim()) return filteredChannels.slice(0, RENDER_CHUNK);
    return filteredChannels.slice(0, visibleLimit);
  }, [filteredChannels, searchQuery, visibleLimit]);

  const activeChannel = selectedChannel || filteredChannels[0] || null;

  const currentIdx = useMemo(() => {
    if (!activeChannel) return 0;
    const idx = filteredChannels.findIndex((c) => c.id === activeChannel.id);
    return idx >= 0 ? idx : 0;
  }, [activeChannel, filteredChannels]);

  const handlePrev = useCallback(() => {
    if (filteredChannels.length === 0) return;
    const prevIdx = (currentIdx - 1 + filteredChannels.length) % filteredChannels.length;
    setSelectedChannel(filteredChannels[prevIdx]);
  }, [currentIdx, filteredChannels]);

  const handleNext = useCallback(() => {
    if (filteredChannels.length === 0) return;
    const nextIdx = (currentIdx + 1) % filteredChannels.length;
    setSelectedChannel(filteredChannels[nextIdx]);
  }, [currentIdx, filteredChannels]);

  return (
    <div className="flex-1 w-full max-w-[1600px] mx-auto px-3 sm:px-5 py-4 space-y-4">
      {/* Barra superior da playlist privada */}
      <div className="flex items-center justify-between gap-3 flex-wrap bg-zinc-900/70 border border-white/[0.08] rounded-2xl px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="h-9 px-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-200 flex items-center gap-1.5 transition-all active:scale-95 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Hub</span>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold text-white truncate">
                {sourceName} · {playlist.label}
              </h2>
              {playlist.isAdult && (
                <span className="px-2 py-0.5 rounded-md bg-red-600/20 border border-red-500/40 text-[10px] font-bold text-red-300">
                  +18
                </span>
              )}
              {playlist.isGzip && (
                <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-[10px] font-mono text-zinc-300">
                  GZIP
                </span>
              )}
            </div>
            <p className="text-[11px] text-zinc-400 truncate">
              {loading
                ? 'Carregando playlist...'
                : `${channels.length} itens encontrados · sessão privada isolada`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadList(true)}
            disabled={loading}
            className="h-9 px-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-200 flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </button>

          <a
            href={playlist.repoUrl || playlist.url}
            target="_blank"
            rel="noopener noreferrer"
            className="h-9 px-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-300 flex items-center gap-1.5 transition-all"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Fonte</span>
          </a>
        </div>
      </div>

      {/* Estado de Loading */}
      {loading && (
        <div className="bg-zinc-900/50 border border-white/[0.08] rounded-2xl p-10 flex flex-col items-center justify-center gap-3 text-center">
          <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-medium text-zinc-300">
            Baixando {playlist.isGzip ? 'e descomprimindo (.gz) ' : ''}a playlist...
          </p>
        </div>
      )}

      {/* Estado de Erro */}
      {!loading && error && (
        <div className="bg-red-950/30 border border-red-500/30 rounded-2xl p-6 text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-red-400 mx-auto" />
          <p className="text-sm font-semibold text-white">Falha ao carregar playlist</p>
          <p className="text-xs text-red-200/80 max-w-lg mx-auto">{error}</p>
          <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
            <button
              type="button"
              onClick={() => void loadList(true)}
              className="h-9 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white transition-all"
            >
              Tentar novamente
            </button>
            <a
              href={playlist.url}
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Abrir URL direta
            </a>
          </div>
        </div>
      )}

      {/* Estado Vazio */}
      {!loading && !error && channels.length === 0 && (
        <div className="bg-zinc-900/50 border border-white/[0.08] rounded-2xl p-8 text-center space-y-2">
          <Tv className="w-8 h-8 text-zinc-500 mx-auto" />
          <p className="text-sm font-semibold text-zinc-200">
            Nenhum stream reproduzível encontrado nesta lista.
          </p>
          <p className="text-xs text-zinc-400">
            Verifique se o arquivo continua disponível no repositório ou tente outra lista.
          </p>
        </div>
      )}

      {/* Player + Lista de canais privados */}
      {!loading && !error && channels.length > 0 && (
        <div className="flex flex-col lg:flex-row gap-4">
          {/* Player */}
          <div className="flex-1 min-w-0 flex flex-col lg:order-2 space-y-3">
            <div className="sticky top-12 lg:static z-30 bg-[#09090b]">
              {activeChannel && (
                <VideoPlayer
                  key={`${playlist.id}_${activeChannel.id}`}
                  title={activeChannel.name}
                  sources={activeChannel.sources}
                  isLive={!playlist.isVod}
                  onPrevChannel={handlePrev}
                  onNextChannel={handleNext}
                />
              )}
            </div>

            {activeChannel && (
              <div className="bg-zinc-900/70 border border-white/[0.08] rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-red-600/15 border border-red-600/30 text-[11px] font-mono font-bold text-red-400">
                      #{String(activeChannel.number || currentIdx + 1).padStart(3, '0')}
                    </span>
                    <h3 className="text-sm font-bold text-white truncate">{activeChannel.name}</h3>
                    <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-[11px] text-zinc-300">
                      {activeChannel.category}
                    </span>
                  </div>

                  {activeChannel.requiresProxy && (
                    <div className="flex items-center gap-1.5 text-[11px] text-amber-400">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Stream HTTP/headers em página HTTPS — se não reproduzir direto, ative um Proxy CORS em Ajustes.
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="h-9 px-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-200 flex items-center gap-1"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Anterior</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="h-9 px-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-200 flex items-center gap-1"
                  >
                    <span>Próximo</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Guia lateral */}
          <aside className="lg:order-1 lg:w-[360px] xl:w-[390px] shrink-0 flex flex-col bg-zinc-900/50 border border-white/[0.08] rounded-2xl lg:h-[calc(100vh-11rem)] lg:sticky lg:top-[4.5rem] p-3.5">
            <div className="relative mb-2.5">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar nesta lista..."
                className="w-full h-10 pl-9 pr-8 bg-zinc-950 border border-zinc-800 rounded-xl text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-2.5 shrink-0">
              {['Todos', ...categories.slice(0, 40).map(([cat]) => cat)].map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat);
                      setVisibleLimit(RENDER_CHUNK);
                    }}
                    className={`h-8 px-3 rounded-xl text-xs font-medium whitespace-nowrap transition-all ${
                      active
                        ? 'bg-red-600 text-white'
                        : 'bg-zinc-950 text-zinc-400 hover:text-zinc-100 border border-white/[0.08]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5 max-h-[60vh] lg:max-h-none">
              {visibleRows.map((ch) => {
                const isSelected = activeChannel?.id === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setSelectedChannel(ch)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all flex items-center gap-2.5 ${
                      isSelected
                        ? 'bg-red-600/15 border-red-500/50 text-white'
                        : 'bg-zinc-950/80 hover:bg-zinc-800/80 border-white/[0.06] text-zinc-200'
                    }`}
                  >
                    <span className="text-[11px] font-mono text-zinc-500 w-7 shrink-0 tabular-nums">
                      {ch.number}
                    </span>

                    {ch.logo ? (
                      <img
                        src={ch.logo}
                        alt=""
                        loading="lazy"
                        className="w-7 h-7 rounded-lg object-contain bg-zinc-900 p-0.5 shrink-0"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-lg bg-zinc-900 border border-white/[0.06] flex items-center justify-center text-zinc-500 shrink-0">
                        <Tv className="w-3.5 h-3.5" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold truncate">{ch.name}</p>
                      <p className="text-[10px] text-zinc-400 truncate">{ch.category}</p>
                    </div>

                    {ch.requiresProxy && (
                      <span
                        title="HTTP/Proxy"
                        className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[9px] font-mono shrink-0"
                      >
                        HTTP
                      </span>
                    )}
                  </button>
                );
              })}

              {!searchQuery.trim() && filteredChannels.length > visibleLimit && (
                <button
                  type="button"
                  onClick={() => setVisibleLimit((v) => v + RENDER_CHUNK)}
                  className="w-full h-10 mt-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-300"
                >
                  Carregar mais ({visibleLimit} de {filteredChannels.length})
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
