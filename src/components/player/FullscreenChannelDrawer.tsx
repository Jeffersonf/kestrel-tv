import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Channel } from '../../types';
import { channelsOf, listCategories, searchChannels, ALL_CATEGORY } from '../../services/channelFilter';
import { epgService } from '../../services/epgService';
import { ChannelLogo } from '../common/ChannelLogo';
import { Icon } from '../common/Icon';

interface FullscreenChannelDrawerProps {
  open: boolean;
  onClose: () => void;
  channels: Channel[];
  activeChannelId?: string;
  favorites: string[];
  recentChannelIds: string[];
  epgVersion?: number;
  onSelectChannel: (channel: Channel) => void;
  onToggleFavorite?: (channelId: string) => void;
}

const SEARCH = 'Buscar';
const PAGE = 60;

/** Lista por cima do vídeo: categorias à esquerda, canais à direita. Tudo pelas setas e OK. */
export const FullscreenChannelDrawer: React.FC<FullscreenChannelDrawerProps> = (props) =>
  props.open ? <DrawerPanel {...props} /> : null;

const DrawerPanel: React.FC<FullscreenChannelDrawerProps> = ({
  onClose,
  channels,
  activeChannelId,
  favorites,
  recentChannelIds,
  epgVersion = 0,
  onSelectChannel,
  onToggleFavorite,
}) => {
  const categories = useMemo(() => [SEARCH, ...listCategories(channels)], [channels]);
  const [category, setCategory] = useState<string>(ALL_CATEGORY);
  const [column, setColumn] = useState<'categories' | 'channels'>('channels');
  const [query, setQuery] = useState('');
  const [focusedIdx, setFocusedIdx] = useState(() =>
    Math.max(0, channels.findIndex((c) => c.id === activeChannelId))
  );

  const panelRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const list = useMemo(
    () =>
      category === SEARCH
        ? searchChannels(channels, query)
        : channelsOf(category, channels, favorites, recentChannelIds),
    [channels, category, favorites, recentChannelIds, query]
  );
  const idx = Math.min(focusedIdx, Math.max(0, list.length - 1));

  const rows = useMemo(() => {
    void epgVersion;
    return list.slice(0, Math.ceil((idx + PAGE / 2) / PAGE) * PAGE).map((ch, i) => ({
      ch,
      number: ch.number || i + 1,
      program: epgService.getChannelProgram(ch.name).current?.title,
    }));
  }, [list, idx, epgVersion]);

  const chooseCategory = (next: string) => {
    setCategory(next);
    setQuery('');
    const inNext =
      next === SEARCH ? [] : channelsOf(next, channels, favorites, recentChannelIds);
    setFocusedIdx(Math.max(0, inNext.findIndex((c) => c.id === activeChannelId)));
  };

  useEffect(() => {
    panelRef.current
      ?.querySelectorAll<HTMLElement>('[data-focus="true"], [data-active="true"]')
      .forEach((el) => {
        if (el.dataset.focus === 'true' || el.closest('[data-col="categories"]')) {
          el.scrollIntoView({ block: 'nearest' });
        }
      });
  }, [idx, category, column, rows.length]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const inInput = (e.target as HTMLElement | null)?.tagName === 'INPUT';
      const handled = () => {
        e.preventDefault();
        e.stopPropagation();
      };

      if (e.key === 'Escape' || (e.key === 'Backspace' && !inInput)) {
        handled();
        onClose();
        return;
      }

      if (inInput) {
        if (e.key === 'ArrowDown' || e.key === 'Enter') {
          handled();
          searchInputRef.current?.blur();
          setColumn('channels');
          setFocusedIdx(0);
        }
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        handled();
        const by = e.key === 'ArrowDown' ? 1 : -1;
        if (column === 'categories') {
          const at = categories.indexOf(category);
          chooseCategory(categories[(at + by + categories.length) % categories.length]);
        } else if (category === SEARCH && by < 0 && idx === 0) {
          searchInputRef.current?.focus();
        } else if (list.length > 0) {
          setFocusedIdx((idx + by + list.length) % list.length);
        }
      } else if (e.key === 'ArrowLeft') {
        handled();
        setColumn('categories');
      } else if (e.key === 'ArrowRight') {
        handled();
        setColumn('channels');
      } else if (e.key === 'Enter' || e.key === ' ') {
        handled();
        if (column === 'categories') {
          setColumn('channels');
          if (category === SEARCH) searchInputRef.current?.focus();
          return;
        }
        const ch = list[idx];
        if (!ch) return;
        if (ch.id === activeChannelId) onClose();
        else onSelectChannel(ch);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  });

  return (
    <div
      className="absolute inset-0 z-40 flex"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={panelRef} className="flex h-full max-w-full border-r border-hair bg-bg text-label">
        <div
          data-col="categories"
          className="scrollbar-none w-[132px] shrink-0 overflow-y-auto border-r border-hair p-2 pt-[calc(8px+env(safe-area-inset-top))] tv:w-[190px] tv:py-6 tv:pl-4 xl:w-[230px]"
        >
          {categories.map((name) => (
            <button
              key={name}
              type="button"
              tabIndex={-1}
              data-active={category === name}
              data-focus={column === 'categories' && category === name}
              onClick={() => {
                chooseCategory(name);
                if (name === SEARCH) window.setTimeout(() => searchInputRef.current?.focus(), 40);
              }}
              className="row min-h-[46px] px-3"
            >
              <span className="key min-w-0 flex-1 truncate text-[15px] font-medium xl:text-[17px]">
                {name}
              </span>
            </button>
          ))}
        </div>

        <div className="flex w-[min(340px,calc(100vw-132px))] min-w-0 flex-col tv:w-[380px] xl:w-[460px]">
          {category === SEARCH && (
            <div className="shrink-0 p-3 pb-0 tv:pt-6">
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setFocusedIdx(0);
                }}
                placeholder="Canal ou número"
                aria-label="Buscar canal"
                className="field"
              />
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 tv:py-6">
            {rows.length === 0 ? (
              <p className="px-4 py-10 text-center text-[15px] text-label-2">Nenhum canal</p>
            ) : (
              rows.map(({ ch, number, program }, i) => {
                const isFav = favorites.includes(ch.id);
                const isActive = ch.id === activeChannelId;
                return (
                  <div
                    key={ch.id}
                    data-active={isActive}
                    data-focus={column === 'channels' && i === idx}
                    className="row pr-1"
                  >
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => {
                        setFocusedIdx(i);
                        if (isActive) onClose();
                        else onSelectChannel(ch);
                      }}
                      className="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 py-2 pl-2.5 text-left"
                    >
                      <ChannelLogo src={ch.logo} />
                      <span className="sub tnum min-w-[22px] text-right text-[14px]">{number}</span>
                      <span className="min-w-0 flex-1">
                        <span className="key block truncate text-[16px] font-medium leading-tight xl:text-[18px]">
                          {ch.name}
                        </span>
                        {program && (
                          <span className="sub mt-0.5 block truncate text-[13px] leading-tight xl:text-[14px]">
                            {program}
                          </span>
                        )}
                      </span>
                      {isActive && <Icon name="graphic_eq" className="key h-5 w-5" />}
                    </button>
                    {onToggleFavorite && (
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label={isFav ? 'Remover dos favoritos' : 'Favoritar'}
                        onClick={() => onToggleFavorite(ch.id)}
                        className="sub flex h-11 w-10 shrink-0 items-center justify-center"
                      >
                        <Icon name={isFav ? 'star' : 'star_border'} className="h-5 w-5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
