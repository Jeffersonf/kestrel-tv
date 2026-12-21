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

    return list.slice(0, 250);
  }, [channels, activeTab, favorites, recentChannelIds, searchQuery, selectedCategory]);

  // Ao abrir, centraliza o foco no canal atual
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

  // Mantém o item focado sempre visível no scroll (D-pad TV)
  useEffect(() => {
    if (!open || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(`[data-drawer-idx="${focusedIdx}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [open, focusedIdx]);

  // Navegação D-pad estilo UniTV enquanto o drawer está aberto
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
      className="absolute inset-0 z-40 flex"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Container esquerdo semitransparente estilo UniTV */}
      <div
        className="h-full flex bg-zinc-950/92 backdrop-blur-md border-r border-white/15 shadow-2xl shadow-black/90 max-w-[85vw]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Rail vertical de 4 ícones à esquerda (Busca, Recentes, Favoritos, Canais) */}
        <div className="w-12 xl:w-14 shrink-0 border-r border-white/10 bg-black/50 flex flex-col items-center py-3 gap-2">
          {(
            [
              { id: 'search', label: 'Buscar', Icon: Search },
              { id: 'recent', label: 'Recentes', Icon: Clock },
              { id: 'favorites', label: 'Favoritos', Icon: Star },
              { id: 'channels', label: 'Canais', Icon: List },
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
                className={`w-9 h-9 xl:w-10 xl:h-10 rounded-xl flex items-center justify-center transition-all ${
                  active
                    ? 'bg-red-600 text-white shadow-md shadow-red-600/35'
                    : 'text-zinc-400 hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 xl:w-5 xl:h-5" />
              </button>
            );
          })}

          <div className="mt-auto">
            <button
              type="button"
              onClick={onClose}
              title="Fechar lista"
              aria-label="Fechar lista"
              className="w-9 h-9 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Coluna de lista de canais */}
        <div className="w-[270px] sm:w-[320px] xl:w-[380px] flex flex-col min-h-0">
          {/* Cabeçalho da categoria / aba */}
          <div className="shrink-0 px-3 py-2.5 border-b border-white/10 flex items-center justify-between gap-2 bg-white/[0.02]">
            {activeTab === 'channels' ? (
              <>
                <button
                  type="button"
                  onClick={handlePrevCat}
                  aria-label="Categoria anterior"
                  className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="min-w-0 text-center flex-1">
                  <div className="text-xs xl:text-sm font-bold text-white truncate">
                    {selectedCategory}
                  </div>
                  <div className="text-[10px] text-zinc-400 tabular-nums">
                    {visibleChannels.length} canais
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleNextCat}
                  aria-label="Próxima categoria"
                  className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            ) : (
              <div className="flex items-center justify-between w-full px-1">
                <span className="text-xs xl:text-sm font-bold text-white">
                  {activeTab === 'favorites'
                    ? 'Favoritos'
                    : activeTab === 'recent'
                    ? 'Assistidos Recentemente'
                    : 'Buscar Canal'}
                </span>
                <span className="text-[10px] font-mono text-zinc-400 tabular-nums">
                  {visibleChannels.length}
                </span>
              </div>
            )}
          </div>

          {/* Campo de busca quando na aba Buscar */}
          {activeTab === 'search' && (
            <div className="shrink-0 p-2.5 border-b border-white/10">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Nome ou número do canal..."
                  className="w-full h-8 pl-8 pr-7 rounded-lg bg-zinc-900 border border-white/15 text-xs text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-red-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Lista de canais com faixa vermelha sólida no selecionado/focado */}
          <div
            ref={listRef}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-white/[0.06]"
          >
            {visibleChannels.length === 0 ? (
              <div className="py-12 px-4 text-center text-xs text-zinc-400 flex flex-col items-center gap-2">
                <Tv className="w-6 h-6 text-zinc-600" />
                <span>
                  {activeTab === 'favorites'
                    ? 'Nenhum canal favorito ainda.'
                    : activeTab === 'recent'
                    ? 'Os canais assistidos aparecerão aqui.'
                    : 'Nenhum canal encontrado.'}
                </span>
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
                    className={`px-3 py-2 xl:py-2.5 flex items-center gap-2.5 cursor-pointer transition-colors ${
                      isFocused
                        ? 'bg-red-600 text-white'
                        : isPlayingChannel
                        ? 'bg-red-600/20 text-white'
                        : 'text-zinc-100 hover:bg-white/[0.06]'
                    }`}
                  >
                    {/* Logo do canal */}
                    <div
                      className={`w-10 h-7 xl:w-12 xl:h-8 rounded-md flex items-center justify-center shrink-0 overflow-hidden p-0.5 ${
                        isFocused ? 'bg-black/25' : 'bg-white/[0.06]'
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

                    {/* Número + Nome + Programa EPG */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {isPlayingChannel && (
                          <Play className="w-3 h-3 fill-current shrink-0" />
                        )}
                        <span
                          className={`text-[11px] xl:text-xs font-mono font-bold tabular-nums shrink-0 ${
                            isFocused ? 'text-white/90' : 'text-zinc-400'
                          }`}
                        >
                          {ch.number || idx + 1}
                        </span>
                        <span className="text-xs xl:text-sm font-bold truncate">
                          {ch.name}
                        </span>
                      </div>
                      <div
                        className={`text-[10px] xl:text-[11px] truncate ${
                          isFocused ? 'text-white/85' : 'text-zinc-400'
                        }`}
                      >
                        {epg?.current?.title || ch.category}
                      </div>
                    </div>

                    {/* Estrela rápida de favorito */}
                    {onToggleFavorite && (
                      <button
                        type="button"
                        aria-label={isFav ? 'Remover dos favoritos' : 'Favoritar'}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(ch.id);
                        }}
                        className={`p-1 rounded-md shrink-0 ${
                          isFav
                            ? isFocused
                              ? 'text-amber-300'
                              : 'text-amber-400'
                            : isFocused
                            ? 'text-white/60 hover:text-white'
                            : 'text-zinc-600 hover:text-zinc-300'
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

          {/* Rodapé com dica de controle remoto estilo UniTV */}
          <div className="shrink-0 px-3 py-2 border-t border-white/10 bg-black/55 text-[10px] text-zinc-400 flex items-center justify-between gap-2">
            <span>▲▼ Canal · OK Assistir</span>
            <span>{activeTab === 'channels' ? '◄► Categoria' : 'Voltar Fechar'}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
