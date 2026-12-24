import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Search,
  X,
  Star,
  ChevronLeft,
  ChevronRight,
  Tv,
  Maximize2,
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
    <div className="flex-1 min-h-0 w-full max-w-[1680px] mx-auto px-0 md:px-6 xl:px-8 pt-1 md:pt-2 md:pb-5 flex flex-col md:flex-row md:items-stretch md:gap-5 xl:gap-7 overflow-hidden">
      {/* Esquerda (30% na TV): cartão agrupado macio #1C1C1E SEM bordas duras (fiel ao Tuiuiú / Coruja) */}
      <aside className="order-2 md:order-1 flex-1 md:flex-none md:w-[30%] xl:w-[27%] min-h-0 min-w-0 flex flex-col overflow-hidden bg-black md:bg-[#1c1c1e] md:rounded-[22px] px-4 md:px-0 pt-3 md:pt-0">
        {/* Topo da lista: seletor suave + lupa */}
        <div className="shrink-0 h-11 xl:h-12 md:px-2.5 flex items-center justify-between gap-1 mb-1 md:mb-0">
          <button
            type="button"
            onClick={handlePrevCategory}
            aria-label="Categoria anterior"
            className="w-8 h-8 rounded-full hover:bg-[#2c2c2e] text-[#98989f] hover:text-white flex items-center justify-center shrink-0 transition-colors duration-150"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <span className="text-[13px] xl:text-sm font-semibold text-white truncate text-center flex-1">
            {selectedCategory}{' '}
            <span className="text-[#98989f] font-normal tnum">{filteredChannels.length}</span>
          </span>

          <button
            type="button"
            onClick={handleNextCategory}
            aria-label="Próxima categoria"
            className="w-8 h-8 rounded-full hover:bg-[#2c2c2e] text-[#98989f] hover:text-white flex items-center justify-center shrink-0 transition-colors duration-150"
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
                ? 'bg-[#3a3a3c] text-white'
                : 'text-[#98989f] hover:text-white hover:bg-[#2c2c2e]'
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
          <div className="shrink-0 md:px-3 pb-2">
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder="Buscar canal ou número"
              className="w-full h-10 px-3.5 rounded-xl bg-[#1c1c1e] md:bg-[#2c2c2e] text-xs xl:text-sm text-white placeholder-[#98989f]"
            />
          </div>
        )}

        {/* Lista limpa: item selecionado em grafite elevado #2C2C2E/#3A3A3C + ponto verde sutil (sem faixa branca cegante!) */}
        <div
          data-channel-list="true"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[#1c1c1e] rounded-[22px] md:rounded-none p-2 space-y-0.5"
        >
          {visibleRows.length === 0 ? (
            <div className="py-12 px-4 text-center text-xs text-[#98989f]">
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
                    className={`w-full text-left px-2.5 py-2.5 rounded-[14px] flex items-center gap-3 transition-colors duration-150 ${
                      isSelected ? 'bg-[#2c2c2e] md:bg-[#3a3a3c] text-white' : 'text-white/90 hover:bg-[#2c2c2e]/70'
                    }`}
                  >
                    <div className="w-10 h-7 xl:w-11 xl:h-8 rounded-lg bg-[#2c2c2e] flex items-center justify-center shrink-0 overflow-hidden p-1">
                      {ch.logo ? (
                        <img
                          src={ch.logo}
                          alt=""
                          loading="lazy"
                          className="max-w-full max-h-full object-contain"
                        />
                      ) : (
                        <Tv className="w-4 h-4 text-[#98989f]" aria-hidden="true" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 flex items-center gap-2">
                      <span
                        className={`text-[11px] xl:text-xs tnum shrink-0 min-w-[18px] ${
                          isSelected ? 'text-white font-semibold' : 'text-[#6e6e74]'
                        }`}
                      >
                        {chNum}
                      </span>
                      <span
                        className={`text-[13px] xl:text-[15px] truncate ${
                          isSelected ? 'font-semibold text-white' : 'font-medium text-white/85'
                        }`}
                      >
                        {ch.name}
                      </span>
                    </div>

                    {isSelected && (
                      <span
                        className="w-2 h-2 rounded-full bg-[#30d158] shrink-0 mr-1"
                        aria-label="No ar"
                      />
                    )}
                  </button>
                );
              })}

              {visibleCount < filteredChannels.length && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                  className="w-full py-3 rounded-[14px] text-xs font-semibold text-[#98989f] hover:text-white hover:bg-[#2c2c2e] transition-colors duration-150"
                >
                  Mostrar mais ({filteredChannels.length - visibleCount})
                </button>
              )}
            </>
          )}
        </div>
      </aside>

      {/* Direita (70% na TV): Large Title + status com ponto verde + vídeo puro rounded-[20px] SEM borda + controles suaves abaixo (igual Coruja!) */}
      <div className="order-1 md:order-2 shrink-0 md:flex-1 min-w-0 flex flex-col justify-center gap-3 xl:gap-4 px-4 md:px-0">
        {activeChannel && (
          <div className="flex items-end justify-between gap-3 px-0.5">
            <div className="min-w-0 flex-1">
              <h1 className="text-[24px] sm:text-[28px] xl:text-[34px] font-bold tracking-[-0.03em] leading-[1.1] text-white truncate">
                {activeChannel.name}
              </h1>
              <p className="mt-1 flex items-center gap-2 text-xs xl:text-sm text-[#98989f] truncate">
                <span className="inline-flex items-center gap-1.5 text-[#30d158] font-medium shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#30d158]" />
                  Ao vivo
                </span>
                <span>·</span>
                <span className="truncate">{activeChannel.category}</span>
                {activeEpg?.current && (
                  <>
                    <span className="hidden sm:inline">·</span>
                    <span className="hidden sm:inline tnum shrink-0">
                      {formatEpoch(activeEpg.current.start)}–{formatEpoch(activeEpg.current.end)}
                    </span>
                    <span className="hidden sm:inline text-white/80 truncate">
                      {activeEpg.current.title}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>
        )}

        <div
          ref={stageRef}
          className={
            isFullscreen
              ? 'fixed inset-0 z-50 bg-black w-screen h-screen'
              : 'w-full bg-black rounded-[20px] overflow-hidden'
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
              <div className="w-full aspect-video bg-[#1c1c1e] flex items-center justify-center text-[#98989f] text-xs">
                Nenhum canal carregado.
              </div>
            )}
          </div>
        </div>

        {/* Cápsula de ferramentas fora do vídeo à direita (fiel a mainCasa.png do Coruja!) */}
        {activeChannel && (
          <div className="flex items-center justify-end gap-2 relative">
            <div className="flex items-center gap-1 p-1 rounded-full bg-[#1c1c1e]">
              <button
                type="button"
                onClick={() => onToggleFavorite(activeChannel.id)}
                aria-label={isCurrentFav ? 'Remover dos favoritos' : 'Favoritar'}
                className={`h-9 w-9 rounded-full flex items-center justify-center transition-colors duration-150 ${
                  isCurrentFav ? 'bg-[#3a3a3c] text-white' : 'text-[#98989f] hover:text-white'
                }`}
              >
                <Star className={`w-4 h-4 ${isCurrentFav ? 'fill-white' : ''}`} aria-hidden="true" />
              </button>

              {sourceControl && sourceControl.total > 1 && (
                <button
                  type="button"
                  onClick={() => setShowSourcePicker((v) => !v)}
                  className="h-9 px-3 rounded-full text-xs font-semibold text-white hover:bg-[#2c2c2e] flex items-center gap-1.5 whitespace-nowrap tnum transition-colors duration-150"
                >
                  <Layers className="w-3.5 h-3.5 text-[#98989f]" aria-hidden="true" />
                  <span>
                    Fonte {sourceControl.currentIndex + 1}/{sourceControl.total}
                  </span>
                </button>
              )}
            </div>

            {showSourcePicker && sourceControl && (
              <div className="absolute right-0 bottom-12 w-56 max-h-56 overflow-y-auto rounded-[18px] bg-[#2c2c2e] p-1.5 space-y-0.5 z-40">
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
                        ? 'bg-[#3a3a3c] text-white font-semibold'
                        : 'text-white/85 hover:bg-[#3a3a3c]/60'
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

            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="h-11 px-5 rounded-full bg-white hover:bg-zinc-200 text-xs xl:text-sm font-bold text-black flex items-center gap-1.5 whitespace-nowrap transition-transform duration-150 active:scale-95"
            >
              <Maximize2 className="w-3.5 h-3.5 xl:w-4 xl:h-4" aria-hidden="true" />
              <span>Tela cheia</span>
            </button>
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
