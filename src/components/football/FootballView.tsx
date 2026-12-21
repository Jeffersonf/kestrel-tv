import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Trophy,
  Calendar,
  Tv,
  Plus,
  Bell,
  Trash2,
  Play,
  RefreshCw,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  Heart,
  Maximize2,
  LayoutList,
  Radio,
  PanelLeft,
} from 'lucide-react';
import type { Channel } from '../../types';
import {
  footballService,
  footballScheduleStorage,
  filterSportsChannels,
  filterActiveAndUpcomingMatches,
  getBroadcastSelectableChannels,
  findChannelForMatch,
  type FootballMatch,
} from '../../services/footballService';
import { VideoPlayer } from '../player/VideoPlayer';
import { HorizontalScrollStrip } from '../common/HorizontalScrollStrip';
import { ChannelCard } from '../tv/ChannelCard';
import { useTvFullscreen } from '../../hooks/useTvFullscreen';

interface FootballViewProps {
  channels: Channel[];
  favorites: string[];
  recentChannelIds?: string[];
  onToggleFavorite: (channelId: string) => void;
  epgVersion?: number;
}

type FootballPanelTab = 'agenda' | 'channels';
type AgendaFilter = 'all' | 'marked' | 'live' | 'br' | 'continental' | 'europe';

function getDefaultDateTimeInput(): string {
  const now = new Date();
  now.setMinutes(0, 0, 0);
  if (now.getHours() < 20) {
    now.setHours(21, 30);
  } else {
    now.setHours(now.getHours() + 1, 0);
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function formatMatchTimeParts(rawDate: string): { time: string; date: string } {
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) {
    return { time: '--:--', date: '' };
  }
  const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const date = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  return { time, date };
}

export const FootballView: React.FC<FootballViewProps> = ({
  channels,
  favorites,
  recentChannelIds = [],
  onToggleFavorite,
  epgVersion = 0,
}) => {
  const sportsChannels = useMemo(() => filterSportsChannels(channels), [channels]);
  const selectableBroadcastChannels = useMemo(
    () => getBroadcastSelectableChannels(channels, sportsChannels),
    [channels, sportsChannels]
  );

  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(
    () => sportsChannels[0] || channels[0] || null
  );
  const [panelTab, setPanelTab] = useState<FootballPanelTab>('agenda');
  const [agendaFilter, setAgendaFilter] = useState<AgendaFilter>('all');
  const [guideExpanded, setGuideExpanded] = useState(false);
  const [channelSearch, setChannelSearch] = useState('');

  const [liveMatches, setLiveMatches] = useState<FootballMatch[]>([]);
  const [loadingAgenda, setLoadingAgenda] = useState(true);
  const [customMatches, setCustomMatches] = useState<FootballMatch[]>(() =>
    footballScheduleStorage.getCustomMatches()
  );
  const [pinnedIds, setPinnedIds] = useState<string[]>(() =>
    footballScheduleStorage.getPinnedIds()
  );
  const [channelOverrides, setChannelOverrides] = useState<Record<string, string>>(() =>
    footballScheduleStorage.getChannelOverrides()
  );

  // Formulário de marcar jogo na agenda
  const [showAddForm, setShowAddForm] = useState(false);
  const [homeInput, setHomeInput] = useState('');
  const [awayInput, setAwayInput] = useState('');
  const [leagueInput, setLeagueInput] = useState('');
  const [dateTimeInput, setDateTimeInput] = useState(getDefaultDateTimeInput);
  const [selectedChannelIdInput, setSelectedChannelIdInput] = useState('');

  const handleBackFallback = useCallback(() => {
    if (showAddForm) {
      setShowAddForm(false);
      return true;
    }
    if (guideExpanded) {
      setGuideExpanded(false);
      return true;
    }
    return false;
  }, [guideExpanded, showAddForm]);

  const {
    stageRef,
    isFullscreen,
    drawerOpen,
    setDrawerOpen,
    toggleFullscreen: handleToggleFullscreen,
  } = useTvFullscreen(handleBackFallback);

  const activeChannel = useMemo(() => {
    if (selectedChannel) {
      const updated =
        sportsChannels.find((c) => c.id === selectedChannel.id) ||
        channels.find((c) => c.id === selectedChannel.id);
      if (updated) return updated;
    }
    return sportsChannels[0] || channels[0] || null;
  }, [selectedChannel, sportsChannels, channels]);

  useEffect(() => {
    let cancelled = false;
    footballService
      .fetchSchedule(false)
      .then((list) => {
        if (!cancelled) setLiveMatches(list);
      })
      .finally(() => {
        if (!cancelled) setLoadingAgenda(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleRefreshAgenda = useCallback(() => {
    setLoadingAgenda(true);
    footballService
      .fetchSchedule(true)
      .then((list) => setLiveMatches(list))
      .finally(() => setLoadingAgenda(false));
  }, []);

  const currentIndex = useMemo(() => {
    if (!activeChannel || sportsChannels.length === 0) return 0;
    const idx = sportsChannels.findIndex((c) => c.id === activeChannel.id);
    return idx >= 0 ? idx : 0;
  }, [activeChannel, sportsChannels]);

  const handlePrevChannel = useCallback(() => {
    if (sportsChannels.length === 0) return;
    const prevIdx = (currentIndex - 1 + sportsChannels.length) % sportsChannels.length;
    setSelectedChannel(sportsChannels[prevIdx]);
  }, [currentIndex, sportsChannels]);

  const handleNextChannel = useCallback(() => {
    if (sportsChannels.length === 0) return;
    const nextIdx = (currentIndex + 1) % sportsChannels.length;
    setSelectedChannel(sportsChannels[nextIdx]);
  }, [currentIndex, sportsChannels]);

  const handleTuneMatch = useCallback(
    (match: FootballMatch) => {
      const target = findChannelForMatch(
        match,
        channels,
        sportsChannels,
        channelOverrides[match.id]
      );
      if (target) {
        setSelectedChannel(target);
        setGuideExpanded(false);
      }
    },
    [channels, sportsChannels, channelOverrides]
  );

  const handleAddCustomMatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!homeInput.trim() || !awayInput.trim()) return;
    const chosenId = selectedChannelIdInput || selectableBroadcastChannels[0]?.id || '';
    const chosenChannel = selectableBroadcastChannels.find((c) => c.id === chosenId);
    const next = footballScheduleStorage.addCustomMatch({
      homeTeam: homeInput.trim(),
      awayTeam: awayInput.trim(),
      dateTime: dateTimeInput,
      league: leagueInput.trim() || 'Jogo Marcado',
      channelId: chosenChannel?.id || chosenId,
      channelName: chosenChannel?.name || 'Esportes',
    });
    setCustomMatches(next);
    setHomeInput('');
    setAwayInput('');
    setLeagueInput('');
    setShowAddForm(false);
    setPanelTab('agenda');
  };

  const handleRemoveCustomMatch = (id: string) => {
    setCustomMatches(footballScheduleStorage.removeCustomMatch(id));
  };

  const handleTogglePin = (id: string) => {
    setPinnedIds(footballScheduleStorage.togglePinnedId(id));
  };

  const handleOverrideChannel = (matchId: string, channelId: string) => {
    setChannelOverrides(footballScheduleStorage.setChannelOverride(matchId, channelId));
  };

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

  const allMatches = useMemo(() => {
    const pinnedSet = new Set(pinnedIds);
    const activeCustom = filterActiveAndUpcomingMatches(customMatches);
    const activeLive = filterActiveAndUpcomingMatches(liveMatches);
    const merged = [...activeCustom, ...activeLive];
    return merged.sort((a, b) => {
      const aMarked = a.isCustom || pinnedSet.has(a.id);
      const bMarked = b.isCustom || pinnedSet.has(b.id);
      if (aMarked && !bMarked) return -1;
      if (!aMarked && bMarked) return 1;
      if (a.status === 'LIVE' && b.status !== 'LIVE') return -1;
      if (a.status !== 'LIVE' && b.status === 'LIVE') return 1;
      return new Date(a.rawDate).getTime() - new Date(b.rawDate).getTime();
    });
  }, [customMatches, liveMatches, pinnedIds]);

  const filteredMatches = useMemo(() => {
    const pinnedSet = new Set(pinnedIds);
    return allMatches.filter((m) => {
      if (agendaFilter === 'marked') return Boolean(m.isCustom || pinnedSet.has(m.id));
      if (agendaFilter === 'live') return m.status === 'LIVE';
      if (agendaFilter === 'br') return m.leagueKey.startsWith('bra.');
      if (agendaFilter === 'continental')
        return (
          m.leagueKey.startsWith('conmebol.') ||
          m.leagueKey === 'uefa.champions' ||
          m.leagueKey === 'uefa.europa'
        );
      if (agendaFilter === 'europe')
        return (
          m.leagueKey === 'eng.1' ||
          m.leagueKey === 'esp.1' ||
          m.leagueKey === 'ita.1' ||
          m.leagueKey === 'ger.1' ||
          m.leagueKey === 'fra.1' ||
          m.leagueKey === 'por.1'
        );
      return true;
    });
  }, [allMatches, agendaFilter, pinnedIds]);

  const filteredSportsChannels = useMemo(() => {
    if (!channelSearch.trim()) return sportsChannels;
    const q = normalizeText(channelSearch);
    return sportsChannels.filter((c) => normalizeText(c.name).includes(q));
  }, [sportsChannels, channelSearch]);

  const isCurrentFav = activeChannel ? favorites.includes(activeChannel.id) : false;
  const markedCount = allMatches.filter((m) => m.isCustom || pinnedIds.includes(m.id)).length;
  const liveCount = allMatches.filter((m) => m.status === 'LIVE').length;

  // MODO GUIA AMPLO DE JOGOS EM TELA CHEIA (inspirado no Guia de Jogos do UniTV)
  if (guideExpanded && !isFullscreen) {
    return (
      <div className="flex-1 min-h-0 w-full max-w-[1720px] mx-auto px-3 sm:px-4 md:px-5 xl:px-6 py-2.5 xl:py-4 flex flex-col overflow-hidden">
        {/* Cabeçalho do Guia de Jogos */}
        <div className="shrink-0 flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center">
              <Trophy className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-sm xl:text-lg font-bold text-white leading-tight">
                Guia de Jogos
              </h1>
              <p className="hidden sm:block text-[11px] text-zinc-400">
                Clique em qualquer confronto para sintonizar direto no canal que vai passar
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRefreshAgenda}
              className="h-8 xl:h-9 px-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingAgenda ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Atualizar</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setGuideExpanded(false);
                setPanelTab('agenda');
                setShowAddForm(true);
              }}
              className="h-8 xl:h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Marcar jogo</span>
            </button>

            <button
              type="button"
              onClick={() => setGuideExpanded(false)}
              className="h-8 xl:h-9 px-3 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white inline-flex items-center gap-1.5"
            >
              <PanelLeft className="w-3.5 h-3.5" />
              <span>Voltar ao Player</span>
            </button>
          </div>
        </div>

        {/* Corpo estilo UniTV: 3 blocos coloridos grandes à esquerda + faixas horizontais largas à direita */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-3 xl:gap-4 overflow-hidden">
          <div className="shrink-0 md:w-36 xl:w-44 grid grid-cols-3 md:grid-cols-1 gap-2 xl:gap-3">
            <button
              type="button"
              onClick={() => setAgendaFilter('all')}
              className={`rounded-2xl p-2.5 md:p-4 flex md:flex-col items-center justify-center gap-2 border transition-all text-white font-bold ${
                agendaFilter === 'all'
                  ? 'bg-gradient-to-br from-emerald-500 to-emerald-700 border-amber-300 ring-2 ring-amber-300/60 shadow-lg shadow-emerald-900/40'
                  : 'bg-emerald-950/60 border-emerald-500/30 text-emerald-200 hover:bg-emerald-900/60'
              }`}
            >
              <Calendar className="w-5 h-5 md:w-7 md:h-7" />
              <span className="text-xs xl:text-sm">Todos ({allMatches.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setAgendaFilter('live')}
              className={`rounded-2xl p-2.5 md:p-4 flex md:flex-col items-center justify-center gap-2 border transition-all text-white font-bold ${
                agendaFilter === 'live'
                  ? 'bg-gradient-to-br from-red-500 to-red-700 border-amber-300 ring-2 ring-amber-300/60 shadow-lg shadow-red-900/40'
                  : 'bg-red-950/50 border-red-500/30 text-red-200 hover:bg-red-900/50'
              }`}
            >
              <Radio className="w-5 h-5 md:w-7 md:h-7" />
              <span className="text-xs xl:text-sm">Ao Vivo ({liveCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setAgendaFilter('marked')}
              className={`rounded-2xl p-2.5 md:p-4 flex md:flex-col items-center justify-center gap-2 border transition-all text-white font-bold ${
                agendaFilter === 'marked'
                  ? 'bg-gradient-to-br from-amber-500 to-orange-600 border-white ring-2 ring-amber-300/60 shadow-lg shadow-amber-900/40'
                  : 'bg-amber-950/50 border-amber-500/30 text-amber-200 hover:bg-amber-900/50'
              }`}
            >
              <Bell className="w-5 h-5 md:w-7 md:h-7" />
              <span className="text-xs xl:text-sm">Marcados ({markedCount})</span>
            </button>
          </div>

          {/* Lista em faixas largas de alta leitura para TV */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-2 xl:space-y-2.5 pr-1">
            {filteredMatches.length === 0 ? (
              <div className="h-full min-h-[200px] flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/10 text-zinc-400 text-sm">
                <Calendar className="w-8 h-8 text-zinc-600" />
                <span>Nenhum jogo futuro ou ao vivo neste filtro.</span>
              </div>
            ) : (
              filteredMatches.map((match) => {
                const matchedChannel = findChannelForMatch(
                  match,
                  channels,
                  sportsChannels,
                  channelOverrides[match.id]
                );
                const isPinned = match.isCustom || pinnedIds.includes(match.id);
                const isLiveMatch = match.status === 'LIVE';
                const { time, date } = formatMatchTimeParts(match.rawDate);

                return (
                  <div
                    key={match.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleTuneMatch(match)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleTuneMatch(match);
                      }
                    }}
                    className={`rounded-2xl px-4 py-3 xl:py-4 border cursor-pointer transition-all grid grid-cols-[120px_1fr_auto] xl:grid-cols-[170px_1fr_auto] items-center gap-3 xl:gap-5 focus-visible:border-amber-400 ${
                      isLiveMatch
                        ? 'bg-gradient-to-r from-red-950/55 via-zinc-900/95 to-zinc-900/95 border-red-500/50 hover:border-amber-400'
                        : 'bg-zinc-900/85 border-white/10 hover:bg-zinc-800/90 hover:border-amber-400/70'
                    }`}
                  >
                    {/* Coluna 1: Liga + Canal */}
                    <div className="min-w-0 space-y-1">
                      <div className="text-[11px] xl:text-xs font-semibold text-zinc-300 truncate">
                        {match.league}
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-600/20 border border-red-500/35 text-[10px] xl:text-[11px] font-bold text-red-300 max-w-full truncate">
                        <Play className="w-2.5 h-2.5 fill-current shrink-0" />
                        <span className="truncate">
                          {matchedChannel?.name || match.broadcastLabel}
                        </span>
                      </span>
                    </div>

                    {/* Coluna 2: Mandante + Horário/Placar Gigante + Visitante */}
                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 xl:gap-5 min-w-0">
                      <div className="flex items-center justify-end gap-2.5 min-w-0">
                        <span className="text-xs sm:text-sm xl:text-base font-bold text-white truncate text-right">
                          {match.homeTeam.name}
                        </span>
                        {match.homeTeam.logo && (
                          <img
                            src={match.homeTeam.logo}
                            alt=""
                            loading="lazy"
                            className="w-8 h-8 xl:w-10 xl:h-10 object-contain shrink-0"
                          />
                        )}
                      </div>

                      <div className="text-center min-w-[74px] xl:min-w-[92px]">
                        {isLiveMatch ? (
                          <>
                            <div className="text-base xl:text-xl font-black font-mono text-white tabular-nums leading-none">
                              {match.homeTeam.score ?? 0} - {match.awayTeam.score ?? 0}
                            </div>
                            <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded bg-red-600 text-[10px] font-bold text-white uppercase">
                              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                              {match.statusText}
                            </span>
                          </>
                        ) : (
                          <>
                            <div className="text-base xl:text-xl font-black font-mono text-white tabular-nums leading-none">
                              {time}
                            </div>
                            <div className="text-[11px] xl:text-xs font-mono text-zinc-400 mt-1 tabular-nums">
                              {date}
                            </div>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5 min-w-0">
                        {match.awayTeam.logo && (
                          <img
                            src={match.awayTeam.logo}
                            alt=""
                            loading="lazy"
                            className="w-8 h-8 xl:w-10 xl:h-10 object-contain shrink-0"
                          />
                        )}
                        <span className="text-xs sm:text-sm xl:text-base font-bold text-white truncate">
                          {match.awayTeam.name}
                        </span>
                      </div>
                    </div>

                    {/* Coluna 3: Lembrete / Remover */}
                    <div
                      className="flex items-center gap-1.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {!match.isCustom ? (
                        <button
                          type="button"
                          onClick={() => handleTogglePin(match.id)}
                          title={isPinned ? 'Remover lembrete' : 'Marcar jogo'}
                          className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors ${
                            isPinned
                              ? 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                              : 'bg-zinc-950/70 border-white/10 text-zinc-400 hover:text-amber-300'
                          }`}
                        >
                          <Bell className={`w-4 h-4 ${isPinned ? 'fill-amber-300' : ''}`} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomMatch(match.id)}
                          title="Remover jogo marcado"
                          className="w-9 h-9 rounded-xl bg-zinc-950/70 border border-white/10 text-zinc-400 hover:text-red-400 flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 w-full max-w-[1720px] mx-auto md:px-4 xl:px-6 md:py-2.5 xl:py-4 flex flex-col md:flex-row md:items-stretch md:gap-4 xl:gap-6 overflow-hidden">
      {/* Palco Principal do Player de Futebol (56% na TV 960x540, 60% em 1440+) */}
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
                key={`foot_${activeChannel.id}`}
                title={activeChannel.name}
                sources={activeChannel.sources}
                isLive={true}
                onPrevChannel={handlePrevChannel}
                onNextChannel={handleNextChannel}
                isFullscreen={isFullscreen}
                onToggleFullscreen={handleToggleFullscreen}
                drawerOpen={drawerOpen}
                onDrawerOpenChange={setDrawerOpen}
                channels={sportsChannels}
                activeChannelId={activeChannel.id}
                favorites={favorites}
                recentChannelIds={recentChannelIds}
                epgVersion={epgVersion}
                onSelectChannel={setSelectedChannel}
                onToggleFavorite={onToggleFavorite}
              />
            ) : (
              <div className="w-full aspect-video bg-zinc-950 border-b md:border border-white/[0.1] md:rounded-2xl flex flex-col items-center justify-center gap-2 text-zinc-500">
                <Trophy className="w-8 h-8" strokeWidth={1.5} />
                <p className="text-xs font-medium">Nenhum canal de esportes carregado</p>
              </div>
            )}
          </div>
        </div>

        {/* Faixa do canal esportivo atual */}
        {activeChannel && (
          <div className="shrink-0 px-3 sm:px-4 md:px-0 py-2 md:pt-2.5 xl:pt-3.5 border-b md:border-b-0 border-white/[0.08] bg-[#09090b] md:bg-transparent">
            <div className="md:bg-zinc-900/75 md:border md:border-white/[0.09] md:rounded-2xl md:p-2.5 xl:p-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 xl:gap-3 min-w-0 flex-1">
                <div className="px-2 py-0.5 xl:px-2.5 xl:py-1 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-400 font-mono font-bold text-[10px] xl:text-xs tabular-nums shrink-0 flex items-center gap-1">
                  <Trophy className="w-3 h-3" />
                  <span>ESP</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h1 className="text-xs sm:text-sm xl:text-lg font-bold tracking-tight text-white truncate">
                      {activeChannel.name}
                    </h1>
                    <span className="hidden sm:inline-flex items-center gap-1 px-1.5 xl:px-2 py-0.5 rounded-md bg-red-600/15 border border-red-500/30 text-[9px] xl:text-[10px] font-bold uppercase tracking-wider text-red-300 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                      Ao vivo
                    </span>
                  </div>
                  <p className="hidden xl:block text-xs text-zinc-400 mt-0.5">
                    Clique em qualquer jogo da agenda ao lado para sintonizar direto no canal.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handlePrevChannel}
                  disabled={sportsChannels.length === 0}
                  className="h-8 xl:h-9 px-2 xl:px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/[0.09] text-xs font-semibold text-zinc-200 flex items-center gap-0.5 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span className="hidden xl:inline">CH-</span>
                </button>
                <button
                  type="button"
                  onClick={handleNextChannel}
                  disabled={sportsChannels.length === 0}
                  className="h-8 xl:h-9 px-2 xl:px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/[0.09] text-xs font-semibold text-zinc-200 flex items-center gap-0.5 disabled:opacity-40"
                >
                  <span className="hidden xl:inline">CH+</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(activeChannel.id)}
                  aria-label={isCurrentFav ? 'Remover dos favoritos' : 'Favoritar canal'}
                  className={`h-8 xl:h-9 px-2 xl:px-3 rounded-xl border text-xs font-semibold flex items-center gap-1 ${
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
                  className="hidden md:inline-flex h-8 xl:h-9 px-2.5 xl:px-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-[11px] xl:text-xs font-semibold text-white items-center gap-1.5 shadow-sm shadow-red-600/25"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Tela cheia</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Painel Direito TV: Agenda em Faixas Simétricas (YouCine/UniTV) + Canais de Esportes */}
      <aside className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden bg-zinc-950 md:bg-zinc-900/55 md:border md:border-white/[0.09] md:rounded-2xl px-3 sm:px-4 md:p-2.5 xl:p-4 pt-2.5">
        {/* Abas internas + Guia Amplo + Marcar jogo */}
        <div className="flex items-center justify-between gap-1.5 mb-2 shrink-0 flex-wrap">
          <div className="flex items-center gap-1 bg-zinc-900/90 border border-white/[0.08] p-0.5 rounded-xl">
            <button
              type="button"
              onClick={() => setPanelTab('agenda')}
              className={`h-7 xl:h-8 px-2.5 xl:px-3 rounded-lg text-[11px] xl:text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                panelTab === 'agenda'
                  ? 'bg-red-600 text-white'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Jogos</span>
              {liveCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-black/25 text-[10px] font-mono tabular-nums">
                  {liveCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setPanelTab('channels')}
              className={`h-7 xl:h-8 px-2.5 xl:px-3 rounded-lg text-[11px] xl:text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                panelTab === 'channels'
                  ? 'bg-red-600 text-white'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <Tv className="w-3.5 h-3.5" />
              <span>Canais ({sportsChannels.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {panelTab === 'agenda' && (
              <>
                <button
                  type="button"
                  onClick={() => setGuideExpanded(true)}
                  title="Abrir Guia de Jogos em Tela Cheia"
                  className="hidden md:inline-flex h-7 xl:h-8 px-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-[11px] xl:text-xs font-semibold text-zinc-200 items-center gap-1"
                >
                  <LayoutList className="w-3.5 h-3.5 text-amber-400" />
                  <span>Guia</span>
                </button>
                <button
                  type="button"
                  onClick={handleRefreshAgenda}
                  title="Atualizar agenda"
                  className="h-7 w-7 xl:h-8 xl:w-8 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-zinc-300 flex items-center justify-center"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingAgenda ? 'animate-spin' : ''}`} />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                setPanelTab('agenda');
                setShowAddForm((v) => !v);
                if (!selectedChannelIdInput && selectableBroadcastChannels[0]) {
                  setSelectedChannelIdInput(selectableBroadcastChannels[0].id);
                }
              }}
              className="h-7 xl:h-8 px-2.5 xl:px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-[11px] xl:text-xs font-semibold text-white inline-flex items-center gap-1 shadow-sm shadow-emerald-600/20 transition-all active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Marcar</span>
            </button>
          </div>
        </div>

        {/* Formulário rápido para marcar jogo na agenda */}
        {showAddForm && (
          <form
            onSubmit={handleAddCustomMatch}
            className="mb-2.5 p-2.5 rounded-xl bg-zinc-900 border border-emerald-500/35 space-y-2 shrink-0"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                Marcar jogo na agenda
              </span>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={homeInput}
                onChange={(e) => setHomeInput(e.target.value)}
                placeholder="Mandante (ex: Santos)"
                className="h-8 px-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500"
              />
              <input
                type="text"
                required
                value={awayInput}
                onChange={(e) => setAwayInput(e.target.value)}
                placeholder="Visitante (ex: Palmeiras)"
                className="h-8 px-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="datetime-local"
                value={dateTimeInput}
                onChange={(e) => setDateTimeInput(e.target.value)}
                className="h-8 px-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
              />
              <input
                type="text"
                value={leagueInput}
                onChange={(e) => setLeagueInput(e.target.value)}
                placeholder="Campeonato (opcional)"
                className="h-8 px-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedChannelIdInput || selectableBroadcastChannels[0]?.id || ''}
                onChange={(e) => setSelectedChannelIdInput(e.target.value)}
                aria-label="Canal que vai passar o jogo"
                className="flex-1 h-8 px-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
              >
                {selectableBroadcastChannels.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.name}
                  </option>
                ))}
              </select>

              <button
                type="submit"
                className="h-8 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white shrink-0"
              >
                Salvar
              </button>
            </div>
          </form>
        )}

        {/* SUB-ABA 1: AGENDA DE JOGOS EM FAIXAS LARGAS PARA TV */}
        {panelTab === 'agenda' ? (
          <>
            <HorizontalScrollStrip className="pb-2">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'live', label: `Ao Vivo (${liveCount})` },
                  { id: 'marked', label: `Marcados (${markedCount})` },
                  { id: 'br', label: 'Brasil' },
                  { id: 'continental', label: 'Liberta & Champions' },
                  { id: 'europe', label: 'Europa' },
                ] as const
              ).map((pill) => {
                const active = agendaFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setAgendaFilter(pill.id)}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-all ${
                      active
                        ? 'bg-red-600 text-white'
                        : 'bg-zinc-900 text-zinc-400 hover:text-zinc-100 border border-white/[0.08]'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </HorizontalScrollStrip>

            <div
              data-channel-list="true"
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-2 pr-0.5 pb-4"
            >
              {loadingAgenda && filteredMatches.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-zinc-400">
                  <div className="w-6 h-6 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                  <span>Carregando agenda de jogos...</span>
                </div>
              ) : filteredMatches.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-2 border border-dashed border-white/[0.08] rounded-xl">
                  <Calendar className="w-7 h-7 text-zinc-600 mx-auto" />
                  <p className="text-xs font-medium text-zinc-300">
                    Nenhum jogo futuro ou ao vivo neste filtro.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowAddForm(true)}
                    className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Marcar um jogo agora</span>
                  </button>
                </div>
              ) : (
                filteredMatches.map((match) => {
                  const matchedChannel = findChannelForMatch(
                    match,
                    channels,
                    sportsChannels,
                    channelOverrides[match.id]
                  );
                  const isPinned = match.isCustom || pinnedIds.includes(match.id);
                  const isLiveMatch = match.status === 'LIVE';
                  const isTuned = Boolean(matchedChannel && activeChannel?.id === matchedChannel.id);
                  const { time, date } = formatMatchTimeParts(match.rawDate);

                  return (
                    <div
                      key={match.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleTuneMatch(match)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleTuneMatch(match);
                        }
                      }}
                      className={`group rounded-2xl p-2.5 xl:p-3.5 border cursor-pointer transition-all space-y-2 focus-visible:border-amber-400 ${
                        isLiveMatch
                          ? 'bg-gradient-to-r from-red-950/45 to-zinc-900/95 border-red-500/50 hover:border-amber-400'
                          : isPinned
                          ? 'bg-amber-950/20 border-amber-500/40 hover:border-amber-400'
                          : 'bg-zinc-900/80 border-white/[0.09] hover:bg-zinc-800/85 hover:border-amber-400/70'
                      }`}
                    >
                      {/* Cabeçalho: Liga centralizada / status + sino de lembrete */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] xl:text-xs font-semibold text-zinc-300 truncate">
                          {match.league}
                        </span>

                        <div
                          className="flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {isLiveMatch && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-600 text-[9px] font-bold uppercase text-white">
                              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                              {match.statusText}
                            </span>
                          )}

                          {!match.isCustom ? (
                            <button
                              type="button"
                              onClick={() => handleTogglePin(match.id)}
                              title={isPinned ? 'Remover lembrete' : 'Marcar jogo na agenda'}
                              className={`p-1 rounded-lg transition-colors ${
                                isPinned
                                  ? 'text-amber-300 bg-amber-500/20'
                                  : 'text-zinc-500 hover:text-amber-300 hover:bg-white/5'
                              }`}
                            >
                              <Bell className={`w-3.5 h-3.5 ${isPinned ? 'fill-amber-300' : ''}`} />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleRemoveCustomMatch(match.id)}
                              title="Remover jogo marcado"
                              className="p-1 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-white/5"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Confronto simétrico estilo YouCine/UniTV: Escudos grandes + Horário gigante central */}
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                        <div className="flex flex-col items-center text-center gap-1 min-w-0">
                          {match.homeTeam.logo && (
                            <img
                              src={match.homeTeam.logo}
                              alt=""
                              loading="lazy"
                              className="w-8 h-8 xl:w-10 xl:h-10 object-contain"
                            />
                          )}
                          <span className="text-[11px] xl:text-xs font-bold text-white leading-tight line-clamp-1 w-full">
                            {match.homeTeam.name}
                          </span>
                        </div>

                        <div className="px-2 text-center shrink-0">
                          {isLiveMatch ? (
                            <div className="px-2.5 py-1 rounded-xl bg-zinc-950 border border-red-500/40 font-mono text-sm xl:text-base font-black text-white tabular-nums">
                              {match.homeTeam.score ?? 0} - {match.awayTeam.score ?? 0}
                            </div>
                          ) : (
                            <>
                              <div className="font-mono text-base xl:text-lg font-black text-white tabular-nums leading-none">
                                {time}
                              </div>
                              <div className="font-mono text-[10px] xl:text-[11px] text-zinc-400 mt-1 tabular-nums">
                                {date}
                              </div>
                            </>
                          )}
                        </div>

                        <div className="flex flex-col items-center text-center gap-1 min-w-0">
                          {match.awayTeam.logo && (
                            <img
                              src={match.awayTeam.logo}
                              alt=""
                              loading="lazy"
                              className="w-8 h-8 xl:w-10 xl:h-10 object-contain"
                            />
                          )}
                          <span className="text-[11px] xl:text-xs font-bold text-white leading-tight line-clamp-1 w-full">
                            {match.awayTeam.name}
                          </span>
                        </div>
                      </div>

                      {/* Rodapé: Canal que vai passar + seletor rápido */}
                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/[0.07]">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-bold truncate ${
                            isTuned ? 'text-emerald-400' : 'text-red-400 group-hover:text-red-300'
                          }`}
                        >
                          <Play className="w-3 h-3 fill-current shrink-0" />
                          <span className="truncate">
                            {isTuned
                              ? `No ar: ${matchedChannel?.name}`
                              : matchedChannel?.name || match.broadcastLabel}
                          </span>
                        </span>

                        <div onClick={(e) => e.stopPropagation()} className="shrink-0">
                          <select
                            aria-label={`Trocar canal de ${match.homeTeam.name} x ${match.awayTeam.name}`}
                            value={matchedChannel?.id || ''}
                            onChange={(e) => {
                              handleOverrideChannel(match.id, e.target.value);
                              const nextCh = selectableBroadcastChannels.find(
                                (c) => c.id === e.target.value
                              );
                              if (nextCh) setSelectedChannel(nextCh);
                            }}
                            className="h-6 max-w-[120px] px-1.5 rounded-lg bg-zinc-950 border border-white/[0.08] text-[10px] text-zinc-300 focus:outline-none focus:ring-1 focus:ring-amber-400"
                          >
                            {selectableBroadcastChannels.map((ch) => (
                              <option key={ch.id} value={ch.id}>
                                {ch.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        ) : (
          /* SUB-ABA 2: TODOS OS CANAIS DE ESPORTES */
          <>
            <div className="relative mb-2 shrink-0">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={channelSearch}
                onChange={(e) => setChannelSearch(e.target.value)}
                placeholder="Buscar canal de esportes (SporTV, ESPN, Premiere...)"
                className="w-full h-8 xl:h-9 pl-9 pr-8 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-red-600"
              />
              {channelSearch && (
                <button
                  type="button"
                  onClick={() => setChannelSearch('')}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div
              data-channel-list="true"
              onKeyDown={handleCardGridKeyDown}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-0.5 pb-4"
            >
              {filteredSportsChannels.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500 border border-dashed border-white/[0.08] rounded-xl">
                  Nenhum canal de esportes encontrado.
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-1.5 xl:gap-2.5">
                  {filteredSportsChannels.map((ch, idx) => (
                    <ChannelCard
                      key={ch.id}
                      channel={ch}
                      channelNumber={ch.number || idx + 1}
                      cardIndex={idx}
                      isSelected={activeChannel?.id === ch.id}
                      isFavorite={favorites.includes(ch.id)}
                      onSelect={setSelectedChannel}
                      onToggleFavorite={onToggleFavorite}
                    />
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </aside>
    </div>
  );
};
