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

// Renderização enxuta para manter 60fps constantes na TV Box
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
    <div className="flex-1 min-h-0 w-full max-w-[1680px] mx-auto md:px-6 xl:px-8 md:py-3 xl:py-4 flex flex-col md:flex-row md:items-stretch md:gap-4 xl:gap-6 overflow-hidden">
      {/* Esquerda (31% na TV): lista agrupada grafite #1C1C1E com cantos 22px e ativo branco/preto */}
      <aside className="order-2 md:order-1 flex-1 md:flex-none md:w-[31%] xl:w-[28%] min-h-0 min-w-0 flex flex-col overflow-hidden bg-[#1c1c1e] md:rounded-[22px] border-t md:border border-[#38383a]">
        <div className="shrink-0 h-11 xl:h-12 px-2.5 border-b border-[#38383a]/70 flex items-center justify-between gap-1">
          <button
            type="button"
            onClick={handlePrevCategory}
            aria-label="Categoria anterior"
            className="w-8 h-8 rounded-full hover:bg-[#2c2c2e] text-[#a1a1a8] hover:text-white flex items-center justify-center shrink-0 transition-colors duration-150"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <span className="text-xs xl:text-sm font-semibold text-white truncate text-center flex-1">
            {selectedCategory}{' '}
            <span className="text-[#a1a1a8] text-[11px] font-medium tnum">
              {filteredChannels.length}
            </span>
          </span>

          <button
            type="button"
            onClick={handleNextCategory}
            aria-label="Próxima categoria"
            className="w-8 h-8 rounded-full hover:bg-[#2c2c2e] text-[#a1a1a8] hover:text-white flex items-center justify-center shrink-0 transition-colors duration-150"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setShowSearch((v) => !v);
              setTimeout(() => searchInputRef.current?.focus(), 40);
            }}
            aria-label="Buscar canal"
            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors duration-150 ${
              showSearch
                ? 'bg-white text-black'
                : 'text-[#a1a1a8] hover:text-white hover:bg-[#2c2c2e]'
            }`}
          >
            {showSearch ? (
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {showSearch && (
          <div className="shrink-0 p-2.5 border-b border-[#38383a]/70">
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder="Buscar canal ou número"
              className="w-full h-9 px-3 rounded-xl bg-[#2c2c2e] border border-[#38383a] text-xs xl:text-sm text-white placeholder-[#a1a1a8]"
            />
          </div>
        )}

        <div
          data-channel-list="true"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 space-y-1"
        >
          {visibleRows.length === 0 ? (
            <div className="py-12 px-4 text-center text-xs text-[#a1a1a8]">
              {selectedCategory === 'Favoritos'
                ? 'Nenhum canal favoritado.'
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
                    className={`w-full text-left px-2.5 py-2 xl:py-2.5 rounded-[14px] flex items-center gap-2.5 transition-colors duration-150 ${
                      isSelected
                        ? 'bg-white text-black'
                        : 'text-white hover:bg-[#2c2c2e]'
                    }`}
                  >
                    <div
                      className={`w-10 h-7 xl:w-11 xl:h-8 rounded-lg flex items-center justify-center shrink-0 overflow-hidden p-1 ${
                        isSelected ? 'bg-black/10' : 'bg-[#2c2c2e]'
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
                        <Tv
                          className={`w-4 h-4 ${isSelected ? 'text-black/60' : 'text-[#a1a1a8]'}`}
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 flex items-center gap-2">
                      {isSelected ? (
                        <Play className="w-3 h-3 fill-black text-black shrink-0" aria-hidden="true" />
                      ) : (
                        <span className="text-[11px] xl:text-xs font-medium text-[#6e6e74] tnum shrink-0 min-w-[18px]">
                          {chNum}
                        </span>
                      )}
                      <span
                        className={`text-xs xl:text-sm truncate ${
                          isSelected ? 'font-bold text-black' : 'font-medium text-white'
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
                  className="w-full py-2.5 rounded-[14px] text-xs font-semibold text-[#a1a1a8] hover:text-white hover:bg-[#2c2c2e] transition-colors duration-150"
                >
                  Mostrar mais ({filteredChannels.length - visibleCount})
                </button>
              )}
            </>
          )}
        </div>
      </aside>

      {/* Direita (69% na TV): cartão de vídeo 20px puro + faixa #1C1C1E limpa */}
      <div className="order-1 md:order-2 shrink-0 md:flex-1 min-w-0 flex flex-col justify-center gap-2.5 xl:gap-3.5">
        <div
          ref={stageRef}
          className={
            isFullscreen
              ? 'fixed inset-0 z-50 bg-black w-screen h-screen'
              : 'w-full bg-black md:rounded-[20px] overflow-hidden md:border md:border-[#38383a]'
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
              <div className="w-full aspect-video bg-[#1c1c1e] flex items-center justify-center text-[#a1a1a8] text-xs">
                Nenhum canal carregado.
              </div>
            )}
          </div>
        </div>

        {/* Faixa de ação limpa estilo Coruja / Tuiuiú */}
        {activeChannel && (
          <div className="shrink-0 bg-[#1c1c1e] border-b md:border border-[#38383a] md:rounded-[20px] px-4 xl:px-5 py-3 xl:py-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <h1 className="text-base sm:text-lg xl:text-2xl font-bold tracking-[-0.025em] text-white truncate">
                  {activeChannel.name}
                </h1>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#30d158] shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#30d158]" />
                  Ao vivo
                </span>
              </div>

              {activeEpg?.current && (
                <div className="hidden sm:flex items-center gap-2 mt-0.5 text-xs text-[#a1a1a8]">
                  <span className="tnum shrink-0">
                    {formatEpoch(activeEpg.current.start)}–{formatEpoch(activeEpg.current.end)}
                  </span>
                  <span className="text-white/90 truncate">{activeEpg.current.title}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0 relative">
              <button
                type="button"
                onClick={() => onToggleFavorite(activeChannel.id)}
                aria-label={isCurrentFav ? 'Remover dos favoritos' : 'Favoritar'}
                className={`h-9 xl:h-10 w-9 xl:w-10 rounded-full border flex items-center justify-center transition-colors duration-150 ${
                  isCurrentFav
                    ? 'bg-white border-white text-black'
                    : 'bg-[#2c2c2e] hover:bg-[#3a3a3c] border-[#38383a] text-white'
                }`}
              >
                <Star className={`w-4 h-4 ${isCurrentFav ? 'fill-black' : ''}`} aria-hidden="true" />
              </button>

              {sourceControl && sourceControl.total > 1 && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowSourcePicker((v) => !v)}
                    className="h-9 xl:h-10 px-3 xl:px-3.5 rounded-full bg-[#2c2c2e] hover:bg-[#3a3a3c] border border-[#38383a] text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap transition-colors duration-150"
                  >
                    <Layers className="w-3.5 h-3.5 text-[#a1a1a8]" aria-hidden="true" />
                    <span className="tnum">
                      Fonte {sourceControl.currentIndex + 1}/{sourceControl.total}
                    </span>
                  </button>

                  {showSourcePicker && (
                    <div className="absolute right-0 bottom-12 w-56 max-h-56 overflow-y-auto rounded-[18px] bg-[#1c1c1e] border border-[#38383a] p-1.5 space-y-1 z-40">
                      {sourceControl.sources.map((src, idx) => (
                        <button
                          key={`${src.name}_${idx}`}
                          type="button"
                          onClick={() => {
                            sourceControl.selectSource(idx);
                            setShowSourcePicker(false);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2 transition-colors duration-150 ${
                            idx === sourceControl.currentIndex
                              ? 'bg-white text-black font-semibold'
                              : 'text-white hover:bg-[#2c2c2e]'
                          }`}
                        >
                          <span className="truncate">{src.name}</span>
                          {idx === sourceControl.currentIndex && (
                            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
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
                className="h-9 xl:h-10 px-3.5 xl:px-4 rounded-full bg-white hover:bg-zinc-200 text-xs xl:text-sm font-bold text-black flex items-center gap-1.5 whitespace-nowrap transition-transform duration-150 active:scale-95"
              >
                <Maximize2 className="w-3.5 h-3.5 xl:w-4 xl:h-4" aria-hidden="true" />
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
