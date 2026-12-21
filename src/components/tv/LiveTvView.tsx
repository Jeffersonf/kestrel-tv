import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Search,
  X,
  Star,
  ChevronLeft,
  ChevronRight,
  Clock,
  Tv,
  Maximize2,
  Play,
} from 'lucide-react';
import type { Channel } from '../../types';
import { epgService } from '../../services/epgService';
import { VideoPlayer } from '../player/VideoPlayer';
import { TvOSDBanner } from './TvOSDBanner';
import { useTvFullscreen } from '../../hooks/useTvFullscreen';

interface LiveTvViewProps {
  channels: Channel[];
  selectedChannel: Channel | null;
  onSelectChannel: (channel: Channel) => void;
  favorites: string[];
  recentChannelIds: string[];
  onToggleFavorite: (channelId: string) => void;
  epgVersion: number;
  searchTriggerTick?: number;
  listTitle?: string;
}

function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function formatEpoch(sec: number): string {
  return new Date(sec * 1000).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

const INITIAL_RENDER_LIMIT = 300;

const CATEGORY_ORDER = [
  'TV Aberta',
  'Esportes',
  'Filmes e Séries',
  'Notícias',
  'Infantil',
  'Músicas',
  'Documentários',
  'Variedades',
  '24 Horas',
  'Abertos BR & FAST',
];

export const LiveTvView: React.FC<LiveTvViewProps> = ({
  channels,
  selectedChannel,
  onSelectChannel,
  favorites,
  recentChannelIds,
  onToggleFavorite,
  epgVersion,
  searchTriggerTick = 0,
  listTitle = 'Lista de Canais',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [showAllRows, setShowAllRows] = useState(false);

  // OSD e zapping numérico para TV
  const [showOSD, setShowOSD] = useState(false);
  const [inputNumber, setInputNumber] = useState<string | null>(null);
  const osdTimerRef = useRef<number | null>(null);
  const numberTimerRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Ativa busca quando o usuário clica na lupa do header UniTV
  useEffect(() => {
    if (searchTriggerTick > 0) {
      const id = window.setTimeout(() => {
        setShowSearch(true);
        searchInputRef.current?.focus();
      }, 0);
      return () => window.clearTimeout(id);
    }
  }, [searchTriggerTick]);

  const currentIndex = useMemo(() => {
    if (!selectedChannel || channels.length === 0) return 0;
    const idx = channels.findIndex((c) => c.id === selectedChannel.id);
    return idx >= 0 ? idx : 0;
  }, [channels, selectedChannel]);

  const activeChannel = selectedChannel || channels[0] || null;
  const activeChannelNumber = activeChannel?.number || currentIndex + 1;

  const triggerOSD = useCallback(() => {
    setShowOSD(true);
    if (osdTimerRef.current) window.clearTimeout(osdTimerRef.current);
    osdTimerRef.current = window.setTimeout(() => setShowOSD(false), 3200);
  }, []);

  const tuneByIndex = useCallback(
    (index: number) => {
      if (channels.length === 0) return;
      const safeIdx = (index + channels.length) % channels.length;
      onSelectChannel(channels[safeIdx]);
      triggerOSD();
    },
    [channels, onSelectChannel, triggerOSD]
  );

  const handlePrevChannel = useCallback(() => {
    tuneByIndex(currentIndex - 1);
  }, [currentIndex, tuneByIndex]);

  const handleNextChannel = useCallback(() => {
    tuneByIndex(currentIndex + 1);
  }, [currentIndex, tuneByIndex]);

  const handleBackFallback = useCallback(() => {
    if (showSearch) {
      setShowSearch(false);
      setSearchQuery('');
      return true;
    }
    if (selectedCategory !== 'Todos') {
      setSelectedCategory('Todos');
      return true;
    }
    return false;
  }, [showSearch, selectedCategory]);

  const {
    stageRef,
    isFullscreen,
    drawerOpen,
    setDrawerOpen,
    toggleFullscreen: handleToggleFullscreen,
  } = useTvFullscreen(handleBackFallback);

  const handleChannelSelect = useCallback(
    (ch: Channel) => {
      if (activeChannel?.id === ch.id && !isFullscreen) {
        // Clicar novamente no canal já selecionado abre em Tela Cheia igual ao UniTV
        handleToggleFullscreen();
        return;
      }
      onSelectChannel(ch);
      triggerOSD();
    },
    [activeChannel?.id, isFullscreen, handleToggleFullscreen, onSelectChannel, triggerOSD]
  );

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ch of channels) {
      counts.set(ch.category, (counts.get(ch.category) || 0) + 1);
    }
    const sorted = Array.from(counts.keys()).sort((a, b) => {
      const ia = CATEGORY_ORDER.indexOf(a);
      const ib = CATEGORY_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return (counts.get(b) || 0) - (counts.get(a) || 0);
    });
    return ['Todos', 'Favoritos', ...sorted];
  }, [channels]);

  const currentCatIndex = categories.indexOf(selectedCategory);
  const handlePrevCategory = useCallback(() => {
    if (categories.length <= 1) return;
    const prev = categories[(currentCatIndex - 1 + categories.length) % categories.length];
    setSelectedCategory(prev);
    setShowAllRows(false);
  }, [categories, currentCatIndex]);

  const handleNextCategory = useCallback(() => {
    if (categories.length <= 1) return;
    const next = categories[(currentCatIndex + 1) % categories.length];
    setSelectedCategory(next);
    setShowAllRows(false);
  }, [categories, currentCatIndex]);

  // Atalhos de TV (controle remoto / teclado)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        if (e.key === 'Escape') {
          target?.blur();
          setShowSearch(false);
        }
        return;
      }

      if (e.key === 'PageUp' || e.key === 'ChannelUp') {
        e.preventDefault();
        handleNextChannel();
        return;
      }
      if (e.key === 'PageDown' || e.key === 'ChannelDown') {
        e.preventDefault();
        handlePrevChannel();
        return;
      }

      const insideList = Boolean(target?.closest('[data-channel-list="true"]'));
      if (!insideList && !drawerOpen && e.key === 'ArrowUp') {
        e.preventDefault();
        handlePrevChannel();
        return;
      }
      if (!insideList && !drawerOpen && e.key === 'ArrowDown') {
        e.preventDefault();
        handleNextChannel();
        return;
      }

      if (e.key.toLowerCase() === 'g' || e.key === '/') {
        e.preventDefault();
        if (isFullscreen) {
          setDrawerOpen(!drawerOpen);
        } else {
          setShowSearch((v) => !v);
          setTimeout(() => searchInputRef.current?.focus(), 50);
        }
        return;
      }
      if (e.key.toLowerCase() === 'i') {
        e.preventDefault();
        triggerOSD();
        return;
      }

      if (/^[0-9]$/.test(e.key)) {
        const nextDigits = ((inputNumber || '') + e.key).slice(-3);
        setInputNumber(nextDigits);
        if (numberTimerRef.current) window.clearTimeout(numberTimerRef.current);
        numberTimerRef.current = window.setTimeout(() => {
          const targetNum = parseInt(nextDigits, 10);
          if (!Number.isNaN(targetNum) && targetNum > 0) {
            const idx = channels.findIndex((c, i) => (c.number || i + 1) === targetNum);
            if (idx >= 0) tuneByIndex(idx);
            else if (targetNum <= channels.length) tuneByIndex(targetNum - 1);
          }
          setInputNumber(null);
        }, 1000);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    channels,
    drawerOpen,
    handleNextChannel,
    handlePrevChannel,
    inputNumber,
    isFullscreen,
    setDrawerOpen,
    triggerOSD,
    tuneByIndex,
  ]);

  useEffect(() => {
    return () => {
      if (osdTimerRef.current) window.clearTimeout(osdTimerRef.current);
      if (numberTimerRef.current) window.clearTimeout(numberTimerRef.current);
    };
  }, []);

  const filteredChannels = useMemo(() => {
    let list = channels;

    if (selectedCategory === 'Favoritos') {
      const favSet = new Set(favorites);
      list = list.filter((c) => favSet.has(c.id));
    } else if (selectedCategory !== 'Todos') {
      list = list.filter((c) => c.category === selectedCategory);
    }

    if (searchQuery.trim()) {
      const q = normalizeText(searchQuery);
      list = list.filter((c, idx) => {
        const num = String(c.number || idx + 1);
        return (
          normalizeText(c.name).includes(q) ||
          normalizeText(c.category).includes(q) ||
          num === q
        );
      });
    }

    return list;
  }, [channels, favorites, selectedCategory, searchQuery]);

  const visibleRows = useMemo(() => {
    if (showAllRows || searchQuery.trim() || filteredChannels.length <= INITIAL_RENDER_LIMIT) {
      return filteredChannels;
    }
    return filteredChannels.slice(0, INITIAL_RENDER_LIMIT);
  }, [filteredChannels, showAllRows, searchQuery]);

  const activeEpg = useMemo(() => {
    void epgVersion;
    return activeChannel ? epgService.getChannelProgram(activeChannel.name) : undefined;
  }, [activeChannel, epgVersion]);

  const isCurrentFav = activeChannel ? favorites.includes(activeChannel.id) : false;

  return (
    <div className="flex-1 min-h-0 w-full max-w-[1720px] mx-auto md:px-4 xl:px-7 md:pb-3 xl:pb-5 md:pt-1 flex flex-col md:flex-row md:items-stretch md:gap-4 xl:gap-6 overflow-hidden">
      {/* COLUNA ESQUERDA (~31% na TV): LISTA DE CANAIS ESTILO UNITV (no mobile aparece abaixo do player via order-2 md:order-1) */}
      <aside className="order-2 md:order-1 flex-1 md:flex-none md:w-[32%] xl:w-[29%] min-h-0 min-w-0 flex flex-col overflow-hidden md:rounded-xl bg-[#0b1322]/85 backdrop-blur-md border-t md:border border-white/[0.1] shadow-2xl shadow-black/60">
        {/* Cabeçalho vinho/vermelho-escuro sólido idêntico ao UniTV */}
        <div className="shrink-0 bg-gradient-to-r from-[#5d151b] via-[#4f1318] to-[#3f0f15] border-b border-white/[0.1] px-2.5 py-2 xl:py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handlePrevCategory}
            aria-label="Categoria anterior"
            className="w-6 h-6 xl:w-7 xl:h-7 rounded-lg hover:bg-black/25 text-white/80 hover:text-white flex items-center justify-center shrink-0 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="min-w-0 text-center flex-1">
            <h2 className="text-xs xl:text-base font-bold text-white tracking-tight truncate">
              {selectedCategory === 'Todos' ? listTitle : selectedCategory}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleNextCategory}
            aria-label="Próxima categoria"
            className="w-6 h-6 xl:w-7 xl:h-7 rounded-lg hover:bg-black/25 text-white/80 hover:text-white flex items-center justify-center shrink-0 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Barra de pesquisa rápida (expansível) */}
        {showSearch && (
          <div className="shrink-0 p-2 bg-black/35 border-b border-white/[0.08]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowAllRows(false);
                }}
                placeholder="Pesquisar canal ou número..."
                className="w-full h-8 pl-8 pr-7 rounded-lg bg-zinc-950/90 border border-white/15 text-xs text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setShowSearch(false);
                }}
                aria-label="Fechar busca"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Lista de canais limpa em linhas grandes com logos nítidos (igual UniTV) */}
        <div
          data-channel-list="true"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-white/[0.07]"
        >
          {visibleRows.length === 0 ? (
            <div className="py-12 px-4 text-center text-xs text-zinc-400">
              Nenhum canal encontrado.
            </div>
          ) : (
            <>
              {visibleRows.map((ch, idx) => {
                const isSelected = activeChannel?.id === ch.id;
                const isFav = favorites.includes(ch.id);
                const chNum = ch.number || idx + 1;

                return (
                  <div
                    key={ch.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleChannelSelect(ch)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleChannelSelect(ch);
                      }
                    }}
                    className={`group px-3 xl:px-4 py-2 xl:py-2.5 flex items-center gap-2.5 xl:gap-3 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-gradient-to-r from-red-600/85 via-red-600/65 to-red-900/40 text-white'
                        : 'text-zinc-100 hover:bg-white/[0.07]'
                    }`}
                  >
                    {/* Logo grande e nítido do canal */}
                    <div
                      className={`w-10 h-7 xl:w-12 xl:h-8 rounded-md flex items-center justify-center shrink-0 overflow-hidden p-0.5 ${
                        isSelected ? 'bg-black/25' : 'bg-white/[0.06]'
                      }`}
                    >
                      {ch.logo ? (
                        <img
                          src={ch.logo}
                          alt=""
                          loading="lazy"
                          className="max-w-full max-h-full object-contain"
                        />
                      ) : (
                        <Tv className="w-4 h-4 text-zinc-400" />
                      )}
                    </div>

                    {/* Número + Nome em fonte grande legível na TV */}
                    <div className="min-w-0 flex-1 flex items-center gap-2">
                      {isSelected ? (
                        <Play className="w-3 h-3 fill-white text-white shrink-0" />
                      ) : (
                        <span className="text-xs xl:text-sm font-mono font-semibold text-zinc-400 tabular-nums shrink-0 min-w-[20px]">
                          {chNum}
                        </span>
                      )}
                      <span
                        className={`text-xs xl:text-base truncate ${
                          isSelected ? 'font-bold text-white' : 'font-medium text-zinc-100'
                        }`}
                      >
                        {ch.name}
                      </span>
                    </div>

                    {/* Favorito discreto */}
                    <button
                      type="button"
                      aria-label={isFav ? 'Remover dos favoritos' : 'Favoritar canal'}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(ch.id);
                      }}
                      className={`p-1 rounded-md shrink-0 transition-opacity ${
                        isFav
                          ? 'text-amber-300 opacity-100'
                          : 'text-zinc-500 opacity-0 group-hover:opacity-100 hover:text-amber-300'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-300' : ''}`} />
                    </button>
                  </div>
                );
              })}

              {!showAllRows && !searchQuery.trim() && filteredChannels.length > INITIAL_RENDER_LIMIT && (
                <button
                  type="button"
                  onClick={() => setShowAllRows(true)}
                  className="w-full py-2.5 text-xs font-semibold text-amber-300 hover:bg-white/[0.05] transition-colors"
                >
                  Carregar todos os {filteredChannels.length} canais
                </button>
              )}
            </>
          )}
        </div>

        {/* Rodapé da lista estilo UniTV: "Pressione [BUSCA] para pesquisar canais" */}
        <button
          type="button"
          onClick={() => {
            setShowSearch((v) => !v);
            setTimeout(() => searchInputRef.current?.focus(), 50);
          }}
          className="shrink-0 px-3 py-2 xl:py-2.5 bg-black/50 hover:bg-black/65 border-t border-white/[0.08] text-[10px] xl:text-xs text-zinc-300 flex items-center justify-center gap-1.5 transition-colors"
        >
          <span>Clique</span>
          <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/60 text-amber-300 font-bold text-[9px] xl:text-[10px] uppercase tracking-wider">
            BUSCA
          </span>
          <span className="truncate">para pesquisar ({channels.length})</span>
        </button>
      </aside>

      {/* COLUNA DIREITA (~68% na TV): PLAYER GRANDE AO VIVO ESTILO UNITV (no mobile fica fixo no topo via order-1 md:order-2) */}
      <div className="order-1 md:order-2 shrink-0 md:flex-1 min-w-0 flex flex-col justify-center">
        <div
          ref={stageRef}
          className={
            isFullscreen
              ? 'fixed inset-0 z-50 bg-black w-screen h-screen'
              : 'w-full bg-black md:rounded-t-xl overflow-hidden md:border-x md:border-t border-white/[0.1] shadow-2xl shadow-black/75'
          }
        >
          <div className={isFullscreen ? 'w-full h-full' : 'w-full'}>
            {activeChannel ? (
              <VideoPlayer
                key={activeChannel.id}
                title={activeChannel.name}
                sources={activeChannel.sources}
                isLive={true}
                onPrevChannel={handlePrevChannel}
                onNextChannel={handleNextChannel}
                isFullscreen={isFullscreen}
                onToggleFullscreen={handleToggleFullscreen}
                drawerOpen={drawerOpen}
                onDrawerOpenChange={setDrawerOpen}
                channels={channels}
                activeChannelId={activeChannel.id}
                favorites={favorites}
                recentChannelIds={recentChannelIds}
                epgVersion={epgVersion}
                onSelectChannel={onSelectChannel}
                onToggleFavorite={onToggleFavorite}
              />
            ) : (
              <div className="w-full aspect-video bg-zinc-950 flex flex-col items-center justify-center gap-2 text-zinc-500">
                <Tv className="w-8 h-8" strokeWidth={1.5} />
                <p className="text-xs font-medium">Nenhum canal carregado</p>
              </div>
            )}
          </div>
        </div>

        {/* Faixa translúcida logo abaixo do vídeo estilo UniTV ("Globo SP" grande + EPG + Tela cheia) */}
        {activeChannel && (
          <div className="shrink-0 bg-black/50 backdrop-blur-md border-b md:border-x md:border-b border-white/[0.1] md:rounded-b-xl px-3.5 xl:px-5 py-2 xl:py-3 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <h1 className="text-sm sm:text-base xl:text-2xl font-bold tracking-tight text-white truncate">
                  {activeChannel.name}
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-600/20 border border-red-500/40 text-[9px] xl:text-[10px] font-bold uppercase tracking-wider text-red-300 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                  Ao vivo
                </span>
              </div>

              {activeEpg?.current && (
                <div className="hidden sm:flex items-center gap-2 mt-1 text-[11px] xl:text-xs text-zinc-300">
                  <Clock className="w-3 h-3 text-amber-400 shrink-0" />
                  <span className="font-mono text-zinc-400 tabular-nums shrink-0">
                    {formatEpoch(activeEpg.current.start)}–{formatEpoch(activeEpg.current.end)}
                  </span>
                  <span className="font-medium truncate">{activeEpg.current.title}</span>
                  <div className="hidden lg:block w-24 h-1 bg-white/10 rounded-full overflow-hidden shrink-0 ml-1">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${activeEpg.progressPercent}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handlePrevChannel}
                aria-label="Canal anterior"
                className="h-8 xl:h-9 px-2 xl:px-2.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 text-zinc-200 flex items-center justify-center transition-all"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleNextChannel}
                aria-label="Próximo canal"
                className="h-8 xl:h-9 px-2 xl:px-2.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 text-zinc-200 flex items-center justify-center transition-all"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onToggleFavorite(activeChannel.id)}
                aria-label={isCurrentFav ? 'Remover dos favoritos' : 'Favoritar canal'}
                className={`h-8 xl:h-9 px-2 xl:px-2.5 rounded-lg border flex items-center justify-center transition-all ${
                  isCurrentFav
                    ? 'bg-amber-400/20 border-amber-400/70 text-amber-300'
                    : 'bg-white/[0.08] hover:bg-white/[0.15] border-white/10 text-zinc-200'
                }`}
              >
                <Star className={`w-4 h-4 ${isCurrentFav ? 'fill-amber-300' : ''}`} />
              </button>

              <button
                type="button"
                onClick={handleToggleFullscreen}
                title="Tela cheia (F)"
                className="h-8 xl:h-9 px-3 xl:px-4 rounded-lg bg-red-600 hover:bg-red-500 text-xs xl:text-sm font-bold text-white flex items-center gap-1.5 shadow-md shadow-red-600/30 transition-all active:scale-95"
              >
                <Maximize2 className="w-3.5 h-3.5 xl:w-4 xl:h-4" />
                <span className="hidden sm:inline">Tela cheia</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Banner OSD discreto para TV */}
      <TvOSDBanner
        channel={activeChannel}
        channelNumber={activeChannelNumber}
        epg={activeEpg}
        visible={showOSD}
        inputNumber={inputNumber}
      />
    </div>
  );
};
