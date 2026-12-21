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

    // Limite enxuto para 60fps instantâneo na Mi Box 3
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
      className="absolute inset-0 z-40 flex bg-black/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Superfície sólida sem backdrop-blur = 60fps constante em Android TV */}
      <div
        className="h-full flex bg-[#11131b] border-r border-white/10 max-w-[85vw]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Rail esquerdo com 4 ícones */}
        <div className="w-12 xl:w-14 shrink-0 border-r border-white/[0.08] bg-[#0b0d13] flex flex-col items-center py-3 gap-2">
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
                className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                  active ? 'bg-[#e50914] text-white' : 'text-zinc-400 hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}

          <button
            type="button"
            onClick={onClose}
            title="Fechar"
            aria-label="Fechar"
            className="mt-auto w-9 h-9 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Coluna de canais */}
        <div className="w-[260px] sm:w-[310px] xl:w-[360px] flex flex-col min-h-0">
          <div className="shrink-0 px-3 py-2.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
            {activeTab === 'channels' ? (
              <>
                <button
                  type="button"
                  onClick={handlePrevCat}
                  aria-label="Categoria anterior"
                  className="p-1 rounded-md text-zinc-400 hover:text-white"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs xl:text-sm font-bold text-white truncate">
                  {selectedCategory}
                </span>
                <button
                  type="button"
                  onClick={handleNextCat}
                  aria-label="Próxima categoria"
                  className="p-1 rounded-md text-zinc-400 hover:text-white"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            ) : (
              <span className="text-xs xl:text-sm font-bold text-white px-1">
                {activeTab === 'favorites'
                  ? 'Favoritos'
                  : activeTab === 'recent'
                  ? 'Recentes'
                  : 'Buscar canal'}
              </span>
            )}
          </div>

          {activeTab === 'search' && (
            <div className="shrink-0 p-2 border-b border-white/[0.08]">
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nome ou número..."
                className="w-full h-8 px-2.5 rounded-lg bg-[#0b0d13] border border-white/15 text-xs text-white placeholder-zinc-500"
              />
            </div>
          )}

          <div
            ref={listRef}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-white/[0.05]"
          >
            {visibleChannels.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-zinc-500">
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
                    className={`px-3 py-2 flex items-center gap-2.5 cursor-pointer ${
                      isFocused
                        ? 'bg-[#e50914] text-white'
                        : isPlayingChannel
                        ? 'bg-white/[0.08] text-white'
                        : 'text-zinc-200 hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="w-9 h-6 rounded bg-white/[0.07] flex items-center justify-center shrink-0 overflow-hidden p-0.5">
                      {ch.logo ? (
                        <img
                          src={ch.logo}
                          alt=""
                          loading="lazy"
                          className="max-w-full max-h-full object-contain"
                        />
                      ) : (
                        <Tv className="w-3.5 h-3.5 opacity-60" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {isPlayingChannel && <Play className="w-3 h-3 fill-current shrink-0" />}
                        <span className="text-xs xl:text-sm font-semibold truncate">{ch.name}</span>
                      </div>
                      {epg?.current?.title && (
                        <div
                          className={`text-[10px] truncate ${
                            isFocused ? 'text-white/80' : 'text-zinc-400'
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
                          isFav ? 'text-amber-300' : 'text-zinc-600 hover:text-zinc-300'
                        }`}
                      >
                        <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="shrink-0 px-3 py-1.5 border-t border-white/[0.08] bg-[#0b0d13] text-[10px] text-zinc-400 flex justify-between">
            <span>▲▼ Canal · OK Assistir</span>
            <span>Voltar Fechar</span>
          </div>
        </div>
      </div>
    </div>
  );
};
