import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import type { Channel } from '../../types';
import { useTvFullscreen } from '../../hooks/useTvFullscreen';
import { afterRender, focusItem } from '../../hooks/useSpatialNav';
import {
  FAVORITES_CATEGORY,
  MAIN_CATEGORY,
  channelsOf,
  listCategories,
  searchChannels,
} from '../../services/channelFilter';
import { epgService } from '../../services/epgService';
import { Icon } from '../common/Icon';
import { RoundAction } from '../layout/RoundAction';
import { ChannelRow } from './ChannelRow';
import { WatchPanel } from './WatchPanel';

interface LiveTvViewProps {
  channels: Channel[];
  selectedChannel: Channel | null;
  onSelectChannel: (channel: Channel) => void;
  favorites: string[];
  recentChannelIds: string[];
  onToggleFavorite: (channelId: string) => void;
  epgVersion: number;
}

const PAGE_SIZE = 48;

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
  const [showCategories, setShowCategories] = useState(false);
  const [category, setCategory] = useState(MAIN_CATEGORY);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [inputNumber, setInputNumber] = useState<string | null>(null);
  const numberTimerRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const currentIndex = useMemo(() => {
    if (!selectedChannel) return 0;
    return Math.max(0, channels.findIndex((c) => c.id === selectedChannel.id));
  }, [channels, selectedChannel]);

  const activeChannel = selectedChannel || channels[0] || null;

  const tuneByIndex = useCallback(
    (index: number) => {
      if (channels.length === 0) return;
      onSelectChannel(channels[(index + channels.length) % channels.length]);
      setSourcesOpen(false);
    },
    [channels, onSelectChannel]
  );
  const handlePrev = useCallback(() => tuneByIndex(currentIndex - 1), [currentIndex, tuneByIndex]);
  const handleNext = useCallback(() => tuneByIndex(currentIndex + 1), [currentIndex, tuneByIndex]);

  const focusList = useCallback(() => {
    afterRender(() => {
      const list = listRef.current;
      focusItem(
        list?.querySelector<HTMLElement>('[data-active="true"]') || list?.querySelector('button')
      );
    });
  }, []);

  const chooseCategory = useCallback((next: string) => {
    setCategory(next);
    setVisibleCount(PAGE_SIZE);
    setShowCategories(false);
    setShowSearch(false);
    setSearchQuery('');
  }, []);

  const closeSearch = useCallback(() => {
    setShowSearch(false);
    setSearchQuery('');
  }, []);

  const toggleSearch = useCallback(() => {
    if (showSearch) {
      closeSearch();
      return;
    }
    setShowCategories(false);
    setShowSearch(true);
    window.setTimeout(() => searchInputRef.current?.focus(), 40);
  }, [closeSearch, showSearch]);

  const handleBack = useCallback(() => {
    if (sourcesOpen) {
      setSourcesOpen(false);
      return true;
    }
    if (showCategories || showSearch) {
      setShowCategories(false);
      closeSearch();
      focusList();
      return true;
    }
    if (category !== MAIN_CATEGORY) {
      chooseCategory(MAIN_CATEGORY);
      focusList();
      return true;
    }
    return false;
  }, [sourcesOpen, showCategories, showSearch, category, chooseCategory, closeSearch, focusList]);

  const screen = useTvFullscreen(handleBack);
  const { isFullscreen, drawerOpen, setDrawerOpen, toggleFullscreen } = screen;

  // Primeiro OK sintoniza, segundo OK no mesmo canal abre em tela cheia.
  const handleRowSelect = useCallback(
    (ch: Channel) => {
      if (activeChannel?.id === ch.id) {
        toggleFullscreen();
        return;
      }
      onSelectChannel(ch);
      setSourcesOpen(false);
    },
    [activeChannel?.id, toggleFullscreen, onSelectChannel]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.tagName === 'INPUT') {
        if (e.key === 'Escape') {
          closeSearch();
          focusList();
        }
        return;
      }

      if (e.key === 'PageUp' || e.key === 'ChannelUp') {
        e.preventDefault();
        handleNext();
        return;
      }
      if (e.key === 'PageDown' || e.key === 'ChannelDown') {
        e.preventDefault();
        handlePrev();
        return;
      }

      if (e.key.toLowerCase() === 'g' || e.key === '/') {
        e.preventDefault();
        if (isFullscreen) setDrawerOpen(!drawerOpen);
        else toggleSearch();
        return;
      }

      if (/^[0-9]$/.test(e.key)) {
        const digits = ((inputNumber || '') + e.key).slice(-3);
        setInputNumber(digits);
        if (numberTimerRef.current) window.clearTimeout(numberTimerRef.current);
        numberTimerRef.current = window.setTimeout(() => {
          const wanted = parseInt(digits, 10);
          if (wanted > 0) {
            const idx = channels.findIndex((c, i) => (c.number || i + 1) === wanted);
            if (idx >= 0) tuneByIndex(idx);
            else if (wanted <= channels.length) tuneByIndex(wanted - 1);
          }
          setInputNumber(null);
        }, 1200);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    channels,
    closeSearch,
    drawerOpen,
    focusList,
    handleNext,
    handlePrev,
    inputNumber,
    isFullscreen,
    setDrawerOpen,
    toggleSearch,
    tuneByIndex,
  ]);

  useEffect(
    () => () => {
      if (numberTimerRef.current) window.clearTimeout(numberTimerRef.current);
    },
    []
  );

  const categories = useMemo(() => listCategories(channels), [channels]);
  const filtered = useMemo(
    () =>
      searchQuery.trim()
        ? searchChannels(channels, searchQuery)
        : channelsOf(category, channels, favorites, recentChannelIds),
    [channels, favorites, recentChannelIds, category, searchQuery]
  );

  const rows = useMemo(() => {
    void epgVersion;
    return filtered.slice(0, visibleCount).map((ch, idx) => ({
      ch,
      number: ch.number || idx + 1,
      program: epgService.getChannelProgram(ch.name).current?.title,
    }));
  }, [filtered, visibleCount, epgVersion]);

  // Seta para a esquerda na lista abre as categorias; para a direita volta aos canais.
  const handleListKeys = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft' && !showCategories) {
      e.preventDefault();
      setShowCategories(true);
      focusList();
    } else if (e.key === 'ArrowRight' && showCategories) {
      e.preventDefault();
      setShowCategories(false);
      focusList();
    }
  };

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-[1760px] flex-1 flex-col tv:flex-row tv:gap-6 tv:px-6 tv:pb-5 xl:gap-8 xl:px-10 xl:pb-8">
      <aside className="order-2 flex min-h-0 min-w-0 flex-1 flex-col pt-3 tv:order-1 tv:w-[310px] tv:flex-none tv:overflow-hidden tv:rounded-[20px] tv:border tv:border-hair tv:bg-surface tv:pt-0 xl:w-[400px] low:w-[270px]">
        {/* Celular: categorias em faixa */}
        {!showSearch && (
          <div className="scrollbar-none flex shrink-0 gap-2 overflow-x-auto px-4 pb-3 tv:hidden">
            {categories.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={category === name}
                onClick={() => chooseCategory(name)}
                className={`h-10 shrink-0 rounded-full px-4 text-[15px] font-medium transition-colors duration-150 ${
                  category === name ? 'bg-primary text-white' : 'border border-hair bg-pill text-label'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        )}

        {/* TV: categoria atual e busca */}
        <div className="hidden shrink-0 items-center gap-2 border-b border-hair p-2.5 tv:flex">
          <button
            type="button"
            aria-expanded={showCategories}
            onClick={() => {
              closeSearch();
              setShowCategories((v) => !v);
              focusList();
            }}
            className="row min-h-[44px] min-w-0 flex-1 px-3"
          >
            <Icon name="list" className="h-6 w-6" />
            <span className="min-w-0 flex-1 truncate text-[17px] font-medium">
              {showCategories ? 'Categorias' : searchQuery.trim() ? 'Busca' : category}
            </span>
            {!showCategories && <span className="sub tnum text-[14px]">{filtered.length}</span>}
          </button>
          <button
            type="button"
            onClick={toggleSearch}
            aria-label={showSearch ? 'Fechar busca' : 'Buscar canal'}
            className="btn-round"
          >
            <Icon name={showSearch ? 'close' : 'search'} className="h-[22px] w-[22px]" />
          </button>
        </div>

        {showSearch && (
          <div className="relative shrink-0 px-4 pb-3 tv:p-2.5 tv:pb-0">
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder="Canal ou número"
              aria-label="Buscar canal"
              className="field"
            />
          </div>
        )}

        <div
          ref={listRef}
          data-channel-list="true"
          data-nav-group
          data-nav-start
          data-nav-scroll
          onKeyDown={handleListKeys}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-28 tv:p-2 tv:pb-2"
        >
          {showCategories ? (
            categories.map((name) => (
              <button
                key={name}
                type="button"
                data-active={category === name}
                onClick={() => {
                  chooseCategory(name);
                  focusList();
                }}
                className="row min-h-[52px] px-4"
              >
                <span className="key min-w-0 flex-1 truncate text-[16px] font-medium">{name}</span>
                <span className="sub tnum text-[14px]">
                  {channelsOf(name, channels, favorites, recentChannelIds).length}
                </span>
              </button>
            ))
          ) : rows.length === 0 ? (
            <p className="px-4 py-12 text-center text-[15px] text-label-2">
              {category === FAVORITES_CATEGORY && !searchQuery ? 'Nenhum favorito' : 'Nenhum canal'}
            </p>
          ) : (
            <>
              {rows.map(({ ch, number, program }) => (
                <ChannelRow
                  key={ch.id}
                  channel={ch}
                  number={number}
                  program={program}
                  isActive={activeChannel?.id === ch.id}
                  onSelect={handleRowSelect}
                />
              ))}
              {visibleCount < filtered.length && (
                <button
                  type="button"
                  onFocus={() => setVisibleCount((n) => n + PAGE_SIZE)}
                  onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                  className="row min-h-[52px] justify-center text-[15px] font-medium"
                >
                  Mostrar mais
                </button>
              )}
            </>
          )}
        </div>
      </aside>

      <WatchPanel
        channel={activeChannel}
        channelNumber={activeChannel?.number || currentIndex + 1}
        channels={channels}
        favorites={favorites}
        recentChannelIds={recentChannelIds}
        epgVersion={epgVersion}
        inputNumber={inputNumber}
        screen={screen}
        sourcesOpen={sourcesOpen}
        onSourcesOpenChange={setSourcesOpen}
        onPrev={handlePrev}
        onNext={handleNext}
        onSelectChannel={onSelectChannel}
        onToggleFavorite={onToggleFavorite}
      />

      <RoundAction
        icon={showSearch ? 'close' : 'search'}
        label={showSearch ? 'Fechar busca' : 'Buscar canal'}
        onClick={toggleSearch}
      />
    </div>
  );
};
