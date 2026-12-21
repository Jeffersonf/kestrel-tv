import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Search,
  X,
  Star,
  ChevronLeft,
  ChevronRight,
  Tv,
  Maximize2,
  Play,
  Layers,
  Check,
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
}

interface SourceControlState {
  currentIndex: number;
  total: number;
  sources: { name: string }[];
  selectSource: (idx: number) => void;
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

// Renderização enxuta para manter 60fps constantes na Mi Box 3
const PAGE_SIZE = 48;

const CATEGORY_ORDER = [
  'TV Aberta',
  'Esportes',
  'Filmes e Séries',
  'Notícias',
  'Infantil',
  'Músicas',
  'Documentários',
  'Variedades',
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
  const [showSearch, setShowSearch] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('Principais');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [sourceControl, setSourceControl] = useState<SourceControlState | null>(null);
  const [showSourcePicker, setShowSourcePicker] = useState(false);

  // OSD e zapping numérico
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
    osdTimerRef.current = window.setTimeout(() => setShowOSD(false), 2600);
  }, []);

  const tuneByIndex = useCallback(
    (index: number) => {
      if (channels.length === 0) return;
      const safeIdx = (index + channels.length) % channels.length;
      onSelectChannel(channels[safeIdx]);
      setShowSourcePicker(false);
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
    if (showSourcePicker) {
      setShowSourcePicker(false);
      return true;
    }
    if (showSearch) {
      setShowSearch(false);
      setSearchQuery('');
      return true;
    }
    if (selectedCategory !== 'Principais') {
      setSelectedCategory('Principais');
      setVisibleCount(PAGE_SIZE);
      return true;
    }
    return false;
  }, [showSourcePicker, showSearch, selectedCategory]);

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
        handleToggleFullscreen();
        return;
      }
      onSelectChannel(ch);
      setShowSourcePicker(false);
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
    return ['Principais', 'Todos', 'Favoritos', ...sorted];
  }, [channels]);

  const currentCatIndex = categories.indexOf(selectedCategory);
  const handlePrevCategory = useCallback(() => {
    if (categories.length <= 1) return;
    const prev = categories[(currentCatIndex - 1 + categories.length) % categories.length];
    setSelectedCategory(prev);
    setVisibleCount(PAGE_SIZE);
  }, [categories, currentCatIndex]);

  const handleNextCategory = useCallback(() => {
    if (categories.length <= 1) return;
    const next = categories[(currentCatIndex + 1) % categories.length];
    setSelectedCategory(next);
    setVisibleCount(PAGE_SIZE);
  }, [categories, currentCatIndex]);

  // Atalhos de controle remoto / teclado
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
          setTimeout(() => searchInputRef.current?.focus(), 40);
        }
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
    tuneByIndex,
  ]);

  useEffect(() => {
    return () => {
      if (osdTimerRef.current) window.clearTimeout(osdTimerRef.current);
      if (numberTimerRef.current) window.clearTimeout(numberTimerRef.current);
    };
  }, []);

  const filteredChannels = useMemo(() => {
    if (searchQuery.trim()) {
      const q = normalizeText(searchQuery);
      return channels.filter((c, idx) => {
        const num = String(c.number || idx + 1);
        return (
          normalizeText(c.name).includes(q) ||
          normalizeText(c.category).includes(q) ||
          num === q
        );
      });
    }

    if (selectedCategory === 'Principais') {
      return channels.slice(0, 24);
    }
    if (selectedCategory === 'Favoritos') {
      const favSet = new Set(favorites);
      return channels.filter((c) => favSet.has(c.id));
    }
    if (selectedCategory !== 'Todos') {
      return channels.filter((c) => c.category === selectedCategory);
    }
    return channels;
  }, [channels, favorites, selectedCategory, searchQuery]);

  const visibleRows = useMemo(
    () => filteredChannels.slice(0, visibleCount),
    [filteredChannels, visibleCount]
  );

  const activeEpg = useMemo(() => {
    void epgVersion;
    return activeChannel ? epgService.getChannelProgram(activeChannel.name) : undefined;
  }, [activeChannel, epgVersion]);

  const isCurrentFav = activeChannel ? favorites.includes(activeChannel.id) : false;

  return (
    <div className="flex-1 min-h-0 w-full max-w-[1720px] mx-auto md:px-4 xl:px-7 md:py-3 xl:py-4 flex flex-col md:flex-row md:items-stretch md:gap-4 xl:gap-6 overflow-hidden">
      {/* ESQUERDA (31% na TV): Lista limpa e leve de canais */}
      <aside className="order-2 md:order-1 flex-1 md:flex-none md:w-[31%] xl:w-[28%] min-h-0 min-w-0 flex flex-col overflow-hidden bg-[#11131b] md:rounded-xl border-t md:border border-white/[0.08]">
        {/* Seletor de categoria + lupa em 1 única linha limpa */}
        <div className="shrink-0 h-10 xl:h-11 px-2 border-b border-white/[0.08] flex items-center justify-between gap-1">
          <button
            type="button"
            onClick={handlePrevCategory}
            aria-label="Categoria anterior"
            className="w-7 h-7 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white flex items-center justify-center shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="text-xs xl:text-sm font-bold text-white truncate text-center flex-1">
            {selectedCategory}{' '}
            <span className="text-zinc-500 font-mono text-[11px] font-normal">
              ({filteredChannels.length})
            </span>
          </span>

          <button
            type="button"
            onClick={handleNextCategory}
            aria-label="Próxima categoria"
            className="w-7 h-7 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white flex items-center justify-center shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setShowSearch((v) => !v);
              setTimeout(() => searchInputRef.current?.focus(), 40);
            }}
            aria-label="Buscar canal"
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
              showSearch ? 'bg-[#e50914] text-white' : 'text-zinc-400 hover:text-white hover:bg-white/10'
            }`}
          >
            {showSearch ? <X className="w-3.5 h-3.5" /> : <Search className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Busca rápida (só aparece quando ativada) */}
        {showSearch && (
          <div className="shrink-0 p-2 border-b border-white/[0.08] bg-[#0b0d13]">
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder="Buscar canal..."
              className="w-full h-8 px-2.5 rounded-lg bg-[#161822] border border-white/15 text-xs text-white placeholder-zinc-500"
            />
          </div>
        )}

        {/* Lista de canais (máx 48 nós DOM por página = ultra leve na Mi Box 3) */}
        <div
          data-channel-list="true"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-white/[0.05]"
        >
          {visibleRows.length === 0 ? (
            <div className="py-12 px-4 text-center text-xs text-zinc-500">
              {selectedCategory === 'Favoritos'
                ? 'Nenhum canal favoritado ainda.'
                : 'Nenhum canal encontrado.'}
            </div>
          ) : (
            <>
              {visibleRows.map((ch, idx) => {
                const isSelected = activeChannel?.id === ch.id;
                const chNum = ch.number || idx + 1;

                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleChannelSelect(ch)}
                    className={`w-full text-left px-3 py-2 xl:py-2.5 flex items-center gap-2.5 ${
                      isSelected
                        ? 'bg-[#e50914] text-white'
                        : 'text-zinc-200 hover:bg-white/[0.05]'
                    }`}
                  >
                    <div
                      className={`w-10 h-7 xl:w-11 xl:h-8 rounded-md flex items-center justify-center shrink-0 overflow-hidden p-0.5 ${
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
                        <Tv className="w-4 h-4 opacity-60" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 flex items-center gap-2">
                      {isSelected ? (
                        <Play className="w-3 h-3 fill-white shrink-0" />
                      ) : (
                        <span className="text-[11px] xl:text-xs font-mono text-zinc-500 tabular-nums shrink-0 min-w-[18px]">
                          {chNum}
                        </span>
                      )}
                      <span
                        className={`text-xs xl:text-sm truncate ${
                          isSelected ? 'font-bold text-white' : 'font-medium text-zinc-100'
                        }`}
                      >
                        {ch.name}
                      </span>
                    </div>
                  </button>
                );
              })}

              {visibleCount < filteredChannels.length && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                  className="w-full py-2.5 text-xs font-semibold text-zinc-300 hover:text-white hover:bg-white/[0.05]"
                >
                  Mostrar mais ({filteredChannels.length - visibleCount} restantes)
                </button>
              )}
            </>
          )}
        </div>
      </aside>

      {/* DIREITA (69% na TV): Vídeo puro + 1 faixa limpa embaixo sem controles duplicados */}
      <div className="order-1 md:order-2 shrink-0 md:flex-1 min-w-0 flex flex-col justify-center gap-2 xl:gap-3">
        <div
          ref={stageRef}
          className={
            isFullscreen
              ? 'fixed inset-0 z-50 bg-black w-screen h-screen'
              : 'w-full bg-black md:rounded-xl overflow-hidden md:border border-white/[0.08]'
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
                onSourceStateChange={setSourceControl}
              />
            ) : (
              <div className="w-full aspect-video bg-[#11131b] flex items-center justify-center text-zinc-500 text-xs">
                Nenhum canal carregado
              </div>
            )}
          </div>
        </div>

        {/* Faixa limpa abaixo do vídeo: Nome + EPG à esquerda | Apenas Favorito, Fonte e Tela cheia à direita */}
        {activeChannel && (
          <div className="shrink-0 bg-[#11131b] border-b md:border border-white/[0.08] md:rounded-xl px-3.5 xl:px-5 py-2.5 xl:py-3 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="text-sm sm:text-base xl:text-xl font-bold text-white truncate">
                  {activeChannel.name}
                </h1>
                <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#e50914]/20 text-red-400 shrink-0">
                  Ao vivo
                </span>
              </div>

              {activeEpg?.current && (
                <div className="hidden sm:flex items-center gap-2 mt-0.5 text-[11px] xl:text-xs text-zinc-400">
                  <span className="font-mono tabular-nums shrink-0">
                    {formatEpoch(activeEpg.current.start)}–{formatEpoch(activeEpg.current.end)}
                  </span>
                  <span className="text-zinc-200 truncate">{activeEpg.current.title}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0 relative">
              <button
                type="button"
                onClick={() => onToggleFavorite(activeChannel.id)}
                aria-label={isCurrentFav ? 'Remover dos favoritos' : 'Favoritar'}
                className={`h-8 xl:h-9 w-8 xl:w-9 rounded-lg border flex items-center justify-center ${
                  isCurrentFav
                    ? 'bg-amber-400/15 border-amber-400/60 text-amber-300'
                    : 'bg-[#1a1d28] hover:bg-[#232736] border-white/10 text-zinc-300'
                }`}
              >
                <Star className={`w-4 h-4 ${isCurrentFav ? 'fill-amber-300' : ''}`} />
              </button>

              {sourceControl && sourceControl.total > 1 && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowSourcePicker((v) => !v)}
                    className="h-8 xl:h-9 px-2.5 xl:px-3 rounded-lg bg-[#1a1d28] hover:bg-[#232736] border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Layers className="w-3.5 h-3.5 text-[#e50914]" />
                    <span className="tabular-nums">
                      Fonte {sourceControl.currentIndex + 1}/{sourceControl.total}
                    </span>
                  </button>

                  {showSourcePicker && (
                    <div className="absolute right-0 bottom-11 w-56 max-h-52 overflow-y-auto rounded-xl bg-[#161822] border border-white/15 p-1.5 space-y-1 z-40">
                      {sourceControl.sources.map((src, idx) => (
                        <button
                          key={`${src.name}_${idx}`}
                          type="button"
                          onClick={() => {
                            sourceControl.selectSource(idx);
                            setShowSourcePicker(false);
                          }}
                          className={`w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center justify-between gap-2 ${
                            idx === sourceControl.currentIndex
                              ? 'bg-[#e50914] text-white font-semibold'
                              : 'text-zinc-300 hover:bg-white/10'
                          }`}
                        >
                          <span className="truncate">{src.name}</span>
                          {idx === sourceControl.currentIndex && (
                            <Check className="w-3.5 h-3.5 shrink-0" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={handleToggleFullscreen}
                className="h-8 xl:h-9 px-3 xl:px-4 rounded-lg bg-[#e50914] hover:bg-red-600 text-xs xl:text-sm font-bold text-white flex items-center gap-1.5 whitespace-nowrap"
              >
                <Maximize2 className="w-3.5 h-3.5 xl:w-4 xl:h-4" />
                <span>Tela cheia</span>
              </button>
            </div>
          </div>
        )}
      </div>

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
