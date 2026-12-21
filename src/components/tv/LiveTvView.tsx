import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Search,
  X,
  Heart,
  ChevronLeft,
  ChevronRight,
  Clock,
  Tv,
  LayoutGrid,
  List,
  Maximize2,
} from 'lucide-react';
import type { Channel } from '../../types';
import { epgService } from '../../services/epgService';
import { VideoPlayer } from '../player/VideoPlayer';
import { HorizontalScrollStrip } from '../common/HorizontalScrollStrip';
import { ChannelRow } from './ChannelRow';
import { ChannelCard } from './ChannelCard';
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

const FEATURED_CARDS_LIMIT = 12;
const INITIAL_RENDER_LIMIT = 500;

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
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [showAllList, setShowAllList] = useState(false);
  const [showAllRows, setShowAllRows] = useState(false);

  // OSD e zapping numérico para uso na TV
  const [showOSD, setShowOSD] = useState(false);
  const [inputNumber, setInputNumber] = useState<string | null>(null);
  const osdTimerRef = useRef<number | null>(null);
  const numberTimerRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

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

  const handleChannelSelect = useCallback(
    (ch: Channel) => {
      onSelectChannel(ch);
      triggerOSD();
    },
    [onSelectChannel, triggerOSD]
  );

  const handleBackFallback = useCallback(() => {
    if (showAllList) {
      setShowAllList(false);
      return true;
    }
    return false;
  }, [showAllList]);

  const {
    stageRef,
    isFullscreen,
    drawerOpen,
    setDrawerOpen,
    toggleFullscreen: handleToggleFullscreen,
  } = useTvFullscreen(handleBackFallback);

  const handleCardGridKeyDown = useCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-tv-card]');
    if (!target) return;
    const idx = Number(target.dataset.tvCard);
    if (Number.isNaN(idx)) return;

    const cols = 3;
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = idx + 1;
    else if (e.key === 'ArrowLeft') nextIdx = idx - 1;
    else if (e.key === 'ArrowDown') nextIdx = idx + cols;
    else if (e.key === 'ArrowUp') nextIdx = idx - cols;

    if (nextIdx >= 0) {
      const nextEl = e.currentTarget.querySelector<HTMLElement>(`[data-tv-card="${nextIdx}"]`);
      if (nextEl) {
        e.preventDefault();
        nextEl.focus();
      }
    }
  }, []);

  // Atalhos de TV (controle remoto / teclado)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        if (e.key === 'Escape') target?.blur();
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

      if (e.key.toLowerCase() === 'g') {
        e.preventDefault();
        if (isFullscreen) {
          setDrawerOpen(!drawerOpen);
        } else {
          setShowAllList((v) => !v);
        }
        return;
      }
      if (e.key.toLowerCase() === 'i') {
        e.preventDefault();
        triggerOSD();
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        setShowAllList(true);
        setTimeout(() => searchInputRef.current?.focus(), 50);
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

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ch of channels) {
      counts.set(ch.category, (counts.get(ch.category) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => {
      const ia = CATEGORY_ORDER.indexOf(a[0]);
      const ib = CATEGORY_ORDER.indexOf(b[0]);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return b[1] - a[1];
    });
  }, [channels]);

  const featuredChannels = useMemo(() => channels.slice(0, FEATURED_CARDS_LIMIT), [channels]);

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
    <div className="flex-1 min-h-0 w-full max-w-[1720px] mx-auto md:px-4 xl:px-6 md:py-2.5 xl:py-4 flex flex-col md:flex-row md:items-stretch md:gap-4 xl:gap-6 overflow-hidden">
      {/* Palco Principal do Player TV (SEMPRE fixo: topo no mobile, esquerda ~56% na TV 960x540 e ~60% em 1440+) */}
      <div className="shrink-0 md:w-[56%] xl:w-[60%] min-w-0 flex flex-col md:justify-center bg-[#09090b] md:bg-transparent">
        <div
          ref={stageRef}
          className={
            isFullscreen
              ? 'fixed inset-0 z-50 bg-black w-screen h-screen'
              : 'shrink-0 w-full bg-black md:bg-transparent'
          }
        >
          <div
            className={
              isFullscreen
                ? 'w-full h-full'
                : 'w-full max-w-[320px] sm:max-w-[420px] md:max-w-full mx-auto'
            }
          >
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
                onSelectChannel={handleChannelSelect}
                onToggleFavorite={onToggleFavorite}
              />
            ) : (
              <div className="w-full aspect-video bg-zinc-950 border-b md:border border-white/[0.1] md:rounded-2xl flex flex-col items-center justify-center gap-2 text-zinc-500">
                <Tv className="w-8 h-8" strokeWidth={1.5} />
                <p className="text-xs font-medium">Nenhum canal carregado</p>
              </div>
            )}
          </div>
        </div>

        {/* Faixa Agora no Ar + Controles de TV */}
        {activeChannel && (
          <div className="shrink-0 px-3 sm:px-4 md:px-0 py-2 md:pt-2.5 xl:pt-3.5 border-b md:border-b-0 border-white/[0.08] bg-[#09090b] md:bg-transparent">
            <div className="md:bg-zinc-900/75 md:border md:border-white/[0.09] md:rounded-2xl md:p-2.5 xl:p-4 space-y-1.5 xl:space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center md:items-start gap-2 xl:gap-3 min-w-0 flex-1">
                  <div className="px-2 py-0.5 xl:px-2.5 xl:py-1 rounded-lg bg-red-600/20 border border-red-500/40 text-red-400 font-mono font-bold text-[10px] xl:text-xs tabular-nums shrink-0">
                    CH {String(activeChannelNumber).padStart(3, '0')}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 xl:gap-2 flex-wrap">
                      <h1 className="text-xs sm:text-sm xl:text-lg font-bold tracking-tight text-white truncate">
                        {activeChannel.name}
                      </h1>
                      <span className="hidden sm:inline-flex items-center gap-1 px-1.5 xl:px-2 py-0.5 rounded-md bg-red-600/15 border border-red-500/30 text-[9px] xl:text-[10px] font-bold uppercase tracking-wider text-red-300 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                        Ao vivo
                      </span>
                      <span className="hidden xl:inline-flex px-2 py-0.5 rounded-md bg-zinc-800/80 text-[11px] font-medium text-zinc-300 shrink-0">
                        {activeChannel.category}
                      </span>
                    </div>

                    {activeEpg?.current && (
                      <div className="hidden md:block mt-1 xl:mt-1.5 space-y-1">
                        <div className="flex items-center gap-1.5 text-[11px] xl:text-sm text-zinc-200">
                          <Clock className="w-3 h-3 xl:w-3.5 xl:h-3.5 text-zinc-400 shrink-0" />
                          <span className="font-mono text-[10px] xl:text-xs text-zinc-400 tabular-nums shrink-0">
                            {formatEpoch(activeEpg.current.start)}–{formatEpoch(activeEpg.current.end)}
                          </span>
                          <span className="font-semibold truncate">{activeEpg.current.title}</span>
                        </div>
                        <div className="h-1 xl:h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-red-600 transition-all"
                            style={{ width: `${activeEpg.progressPercent}%` }}
                          />
                        </div>
                        {activeEpg.next && (
                          <p className="hidden xl:block text-xs text-zinc-400 truncate">
                            A seguir ({formatEpoch(activeEpg.next.start)}): {activeEpg.next.title}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handlePrevChannel}
                    className="h-8 xl:h-9 px-2 xl:px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/[0.09] text-xs font-semibold text-zinc-200 flex items-center gap-0.5 transition-all active:scale-95"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span className="hidden xl:inline">CH-</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleNextChannel}
                    className="h-8 xl:h-9 px-2 xl:px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/[0.09] text-xs font-semibold text-zinc-200 flex items-center gap-0.5 transition-all active:scale-95"
                  >
                    <span className="hidden xl:inline">CH+</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleFavorite(activeChannel.id)}
                    aria-label={isCurrentFav ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
                    className={`h-8 xl:h-9 px-2 xl:px-3 rounded-xl border text-xs font-semibold flex items-center gap-1 transition-all active:scale-95 ${
                      isCurrentFav
                        ? 'bg-red-600/15 border-red-500/60 text-red-400'
                        : 'bg-zinc-900 hover:bg-zinc-800 border-white/[0.09] text-zinc-300'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isCurrentFav ? 'fill-red-500 text-red-500' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleFullscreen}
                    title="Tela cheia (F)"
                    className="hidden md:inline-flex h-8 xl:h-9 px-2.5 xl:px-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-[11px] xl:text-xs font-semibold text-white items-center gap-1.5 shadow-sm shadow-red-600/25 transition-all active:scale-95"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Tela cheia</span>
                  </button>
                </div>
              </div>

              {/* Dica discreta de atalhos do controle remoto na TV */}
              <div className="hidden xl:flex items-center justify-between pt-2 border-t border-white/[0.06] text-[11px] text-zinc-500">
                <span>Controle remoto / teclado: ▲▼ trocar canal · 0–9 número · F tela cheia · M mudo · G lista</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Painel Lateral TV: Grade 3×4 (12 cards principais) + Botão "Ver todos" */}
      <aside className="flex-1 min-h-0 min-w-0 flex flex-col md:justify-center overflow-hidden bg-zinc-950 md:bg-transparent px-3 sm:px-4 md:p-0 pt-2">
        <div className="flex-1 min-h-0 md:flex-none md:max-h-full flex flex-col overflow-hidden md:bg-zinc-900/55 md:border md:border-white/[0.09] md:rounded-2xl md:p-2.5 xl:p-4">
          {/* Cabeçalho com alternância Cards / Ver todos */}
          <div className="flex items-center justify-between gap-2 mb-2 xl:mb-3 shrink-0">
            <div className="flex items-center gap-1.5 xl:gap-2 min-w-0">
              <h2 className="text-[11px] xl:text-sm font-bold uppercase tracking-wider text-zinc-200 truncate">
                {showAllList ? 'Todos os Canais' : 'Principais Canais'}
              </h2>
              <span className="text-[11px] xl:text-xs font-mono text-zinc-500 tabular-nums shrink-0">
                ({showAllList ? filteredChannels.length : featuredChannels.length})
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowAllList((v) => !v)}
              className={`h-7 xl:h-9 px-2.5 xl:px-3.5 rounded-xl text-[11px] xl:text-xs font-semibold inline-flex items-center gap-1.5 transition-all active:scale-95 shrink-0 ${
                showAllList
                  ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-white/[0.09]'
                  : 'bg-red-600 hover:bg-red-500 text-white shadow-sm shadow-red-600/25'
              }`}
            >
              {showAllList ? (
                <>
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Principais</span>
                </>
              ) : (
                <>
                  <List className="w-3.5 h-3.5" />
                  <span>Ver todos ({channels.length})</span>
                </>
              )}
            </button>
          </div>

          {/* MODO 1: GRADE 3×4 DOS 12 PRINCIPAIS CANAIS */}
          {!showAllList ? (
            <div
              data-channel-list="true"
              onKeyDown={handleCardGridKeyDown}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-0.5 pb-3 md:pb-0 space-y-2 xl:space-y-3"
            >
              <div className="grid grid-cols-3 gap-1.5 xl:gap-2.5">
                {featuredChannels.map((ch, idx) => (
                  <ChannelCard
                    key={ch.id}
                    channel={ch}
                    channelNumber={ch.number || idx + 1}
                    cardIndex={idx}
                    isSelected={activeChannel?.id === ch.id}
                    isFavorite={favorites.includes(ch.id)}
                    onSelect={handleChannelSelect}
                    onToggleFavorite={onToggleFavorite}
                  />
                ))}
              </div>

              {channels.length > featuredChannels.length && (
                <button
                  type="button"
                  onClick={() => setShowAllList(true)}
                  className="w-full h-8 xl:h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/[0.09] text-[11px] xl:text-xs font-semibold text-zinc-200 inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <List className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-red-500" />
                  <span>Ver todos os {channels.length} canais na lista</span>
                </button>
              )}
            </div>
          ) : (
            /* MODO 2: LISTA COMPLETA COM BUSCA E CATEGORIAS */
            <>
              <div className="relative mb-2 shrink-0">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowAllRows(false);
                  }}
                  placeholder="Buscar canal ou número..."
                  className="w-full h-9 pl-9 pr-8 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent"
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

              <HorizontalScrollStrip className="pb-2.5">
                {['Todos', 'Favoritos', ...categories.map(([cat]) => cat)].map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat);
                        setShowAllRows(false);
                      }}
                      className={`h-8 px-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-all active:scale-95 ${
                        active
                          ? 'bg-red-600 text-white'
                          : 'bg-zinc-900 text-zinc-400 hover:text-zinc-100 border border-white/[0.08]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </HorizontalScrollStrip>

              <div
                data-channel-list="true"
                className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-1.5 pr-0.5 pb-4"
              >
                {visibleRows.length === 0 ? (
                  <div className="py-12 text-center text-xs text-zinc-500 border border-dashed border-white/[0.08] rounded-xl">
                    Nenhum canal encontrado para este filtro.
                  </div>
                ) : (
                  <>
                    {visibleRows.map((ch, idx) => {
                      const epg = epgService.getChannelProgram(ch.name);
                      return (
                        <ChannelRow
                          key={ch.id}
                          channel={ch}
                          channelNumber={ch.number || idx + 1}
                          isSelected={activeChannel?.id === ch.id}
                          isFavorite={favorites.includes(ch.id)}
                          epg={epg}
                          onSelect={handleChannelSelect}
                          onToggleFavorite={onToggleFavorite}
                        />
                      );
                    })}

                    {!showAllRows && !searchQuery.trim() && filteredChannels.length > INITIAL_RENDER_LIMIT && (
                      <button
                        type="button"
                        onClick={() => setShowAllRows(true)}
                        className="w-full h-10 mt-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-300 transition-colors"
                      >
                        Carregar todos os {filteredChannels.length} canais
                      </button>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </aside>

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
