import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  List,
  Star,
  Clock,
  Search,
  Play,
  X,
  ChevronLeft,
  ChevronRight,
  Tv,
} from 'lucide-react';
import type { Channel } from '../../types';
import { epgService } from '../../services/epgService';

type DrawerTab = 'channels' | 'favorites' | 'recent' | 'search';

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

const CATEGORY_ORDER = [
  'Todos',
  'TV Aberta',
  'Esportes',
  'Filmes e Séries',
  'Notícias',
  'Infantil',
  'Músicas',
  'Documentários',
  'Variedades',
];

function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export const FullscreenChannelDrawer: React.FC<FullscreenChannelDrawerProps> = ({
  open,
  onClose,
  channels,
  activeChannelId,
  favorites,
  recentChannelIds,
  epgVersion = 0,
  onSelectChannel,
  onToggleFavorite,
}) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>('channels');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [focusedIdx, setFocusedIdx] = useState(0);

  const listRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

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
    return ['Todos', ...sorted];
  }, [channels]);

  const visibleChannels = useMemo(() => {
    let list = channels;

    if (activeTab === 'favorites') {
      const favSet = new Set(favorites);
      list = channels.filter((c) => favSet.has(c.id));
    } else if (activeTab === 'recent') {
      const byId = new Map(channels.map((c) => [c.id, c]));
      list = recentChannelIds
        .map((id) => byId.get(id))
        .filter((c): c is Channel => Boolean(c));
    } else if (activeTab === 'search') {
      if (searchQuery.trim()) {
        const q = normalizeText(searchQuery);
        list = channels.filter(
          (c, idx) =>
            normalizeText(c.name).includes(q) ||
            normalizeText(c.category).includes(q) ||
            String(c.number || idx + 1) === q
        );
      }
    } else if (selectedCategory !== 'Todos') {
      list = channels.filter((c) => c.category === selectedCategory);
    }

    return list.slice(0, 60);
  }, [channels, activeTab, favorites, recentChannelIds, searchQuery, selectedCategory]);

  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => {
      const idx = visibleChannels.findIndex((c) => c.id === activeChannelId);
      setFocusedIdx(idx >= 0 ? idx : 0);
      if (activeTab === 'search') {
        searchInputRef.current?.focus();
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [open, activeTab, selectedCategory, activeChannelId, visibleChannels]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(`[data-drawer-idx="${focusedIdx}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [open, focusedIdx]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const inInput = tag === 'INPUT';

      if (e.key === 'Escape' || (e.key === 'Backspace' && !inInput)) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }

      if (inInput) {
        if (e.key === 'ArrowDown' && visibleChannels.length > 0) {
          e.preventDefault();
          (e.target as HTMLElement).blur();
          setFocusedIdx(0);
        }
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        setFocusedIdx((prev) =>
          visibleChannels.length > 0 ? (prev + 1) % visibleChannels.length : 0
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setFocusedIdx((prev) =>
          visibleChannels.length > 0
            ? (prev - 1 + visibleChannels.length) % visibleChannels.length
            : 0
        );
      } else if (e.key === 'ArrowRight' && activeTab === 'channels' && categories.length > 1) {
        e.preventDefault();
        e.stopPropagation();
        const curr = categories.indexOf(selectedCategory);
        setSelectedCategory(categories[(curr + 1) % categories.length]);
      } else if (e.key === 'ArrowLeft' && activeTab === 'channels' && categories.length > 1) {
        e.preventDefault();
        e.stopPropagation();
        const curr = categories.indexOf(selectedCategory);
        setSelectedCategory(categories[(curr - 1 + categories.length) % categories.length]);
      } else if (e.key === 'Enter' || e.key === ' ') {
        const ch = visibleChannels[focusedIdx];
        if (ch) {
          e.preventDefault();
          e.stopPropagation();
          onSelectChannel(ch);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [
    open,
    onClose,
    visibleChannels,
    focusedIdx,
    activeTab,
    categories,
    selectedCategory,
    onSelectChannel,
  ]);

  if (!open) return null;

  const currentCatIdx = categories.indexOf(selectedCategory);
  const handlePrevCat = () => {
    if (categories.length <= 1) return;
    setSelectedCategory(categories[(currentCatIdx - 1 + categories.length) % categories.length]);
  };
  const handleNextCat = () => {
    if (categories.length <= 1) return;
    setSelectedCategory(categories[(currentCatIdx + 1) % categories.length]);
  };

  void epgVersion;

  return (
    <div
      className="absolute inset-0 z-40 flex bg-black/45"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Superfície sólida #1C1C1E sem blur (60fps na Android TV) */}
      <div
        className="h-full flex bg-[#1c1c1e] border-r border-[#38383a] max-w-[85vw]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-13 xl:w-14 shrink-0 px-2 border-r border-[#38383a]/70 bg-black flex flex-col items-center py-3 gap-2">
          {(
            [
              { id: 'channels', label: 'Canais', Icon: List },
              { id: 'favorites', label: 'Favoritos', Icon: Star },
              { id: 'recent', label: 'Recentes', Icon: Clock },
              { id: 'search', label: 'Buscar', Icon: Search },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                title={label}
                aria-label={label}
                onClick={() => setActiveTab(id)}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors duration-150 ${
                  active ? 'bg-white text-black' : 'text-[#a1a1a8] hover:text-white hover:bg-[#2c2c2e]'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </button>
            );
          })}

          <button
            type="button"
            onClick={onClose}
            title="Fechar"
            aria-label="Fechar"
            className="mt-auto w-9 h-9 rounded-full text-[#a1a1a8] hover:text-white hover:bg-[#2c2c2e] flex items-center justify-center transition-colors duration-150"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="w-[260px] sm:w-[310px] xl:w-[360px] flex flex-col min-h-0">
          <div className="shrink-0 h-12 px-3 border-b border-[#38383a]/70 flex items-center justify-between gap-2">
            {activeTab === 'channels' ? (
              <>
                <button
                  type="button"
                  onClick={handlePrevCat}
                  aria-label="Categoria anterior"
                  className="w-8 h-8 rounded-full hover:bg-[#2c2c2e] text-[#a1a1a8] hover:text-white flex items-center justify-center transition-colors duration-150"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="text-xs xl:text-sm font-semibold text-white truncate">
                  {selectedCategory}
                </span>
                <button
                  type="button"
                  onClick={handleNextCat}
                  aria-label="Próxima categoria"
                  className="w-8 h-8 rounded-full hover:bg-[#2c2c2e] text-[#a1a1a8] hover:text-white flex items-center justify-center transition-colors duration-150"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </>
            ) : (
              <span className="text-xs xl:text-sm font-semibold text-white px-1">
                {activeTab === 'favorites'
                  ? 'Favoritos'
                  : activeTab === 'recent'
                  ? 'Recentes'
                  : 'Buscar canal'}
              </span>
            )}
          </div>

          {activeTab === 'search' && (
            <div className="shrink-0 p-2.5 border-b border-[#38383a]/70">
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nome ou número"
                className="w-full h-9 px-3 rounded-xl bg-[#2c2c2e] border border-[#38383a] text-xs text-white placeholder-[#a1a1a8]"
              />
            </div>
          )}

          <div
            ref={listRef}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 space-y-1"
          >
            {visibleChannels.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-[#a1a1a8]">
                Nenhum canal encontrado.
              </div>
            ) : (
              visibleChannels.map((ch, idx) => {
                const isPlayingChannel = ch.id === activeChannelId;
                const isFocused = idx === focusedIdx;
                const isFav = favorites.includes(ch.id);
                const epg = epgService.getChannelProgram(ch.name);

                return (
                  <div
                    key={ch.id}
                    data-drawer-idx={idx}
                    role="button"
                    tabIndex={0}
                    onMouseEnter={() => setFocusedIdx(idx)}
                    onClick={() => onSelectChannel(ch)}
                    className={`px-2.5 py-2 rounded-[14px] flex items-center gap-2.5 cursor-pointer transition-colors duration-150 ${
                      isFocused
                        ? 'bg-white text-black'
                        : isPlayingChannel
                        ? 'bg-[#2c2c2e] text-white'
                        : 'text-white hover:bg-[#2c2c2e]'
                    }`}
                  >
                    <div
                      className={`w-9 h-6 rounded-lg flex items-center justify-center shrink-0 overflow-hidden p-0.5 ${
                        isFocused ? 'bg-black/10' : 'bg-[#2c2c2e]'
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
                          className={`w-3.5 h-3.5 ${isFocused ? 'text-black/60' : 'text-[#a1a1a8]'}`}
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {isPlayingChannel && (
                          <Play
                            className={`w-3 h-3 shrink-0 ${
                              isFocused ? 'fill-black text-black' : 'fill-[#30d158] text-[#30d158]'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className={`text-xs xl:text-sm truncate ${
                            isFocused ? 'font-bold text-black' : 'font-semibold text-white'
                          }`}
                        >
                          {ch.name}
                        </span>
                      </div>
                      {epg?.current?.title && (
                        <div
                          className={`text-[11px] truncate ${
                            isFocused ? 'text-black/70' : 'text-[#a1a1a8]'
                          }`}
                        >
                          {epg.current.title}
                        </div>
                      )}
                    </div>

                    {onToggleFavorite && (
                      <button
                        type="button"
                        aria-label={isFav ? 'Desfavoritar' : 'Favoritar'}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(ch.id);
                        }}
                        className={`p-1 shrink-0 ${
                          isFav
                            ? isFocused
                              ? 'text-black'
                              : 'text-white'
                            : isFocused
                            ? 'text-black/35 hover:text-black'
                            : 'text-[#6e6e74] hover:text-white'
                        }`}
                      >
                        <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="shrink-0 px-3 py-2 border-t border-[#38383a]/70 bg-black text-[11px] text-[#a1a1a8] flex justify-between">
            <span>Setas canal · OK abrir</span>
            <span>Voltar fechar</span>
          </div>
        </div>
      </div>
    </div>
  );
};
