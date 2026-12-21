import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Trophy,
  Calendar,
  Plus,
  AlarmClock,
  Trash2,
  Play,
  RefreshCw,
  X,
  ChevronLeft,
  ChevronRight,
  Star,
  Maximize2,
  ArrowLeft,
  Radio,
  Tv,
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
import { useTvFullscreen } from '../../hooks/useTvFullscreen';

interface FootballViewProps {
  channels: Channel[];
  favorites: string[];
  recentChannelIds?: string[];
  onToggleFavorite: (channelId: string) => void;
  epgVersion?: number;
}

type GuideFilter = 'all' | 'live' | 'marked';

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
  // Por padrão abre direto no Guia de Jogos estilo UniTV; ao clicar num jogo entra no Player do jogo
  const [watchingMatch, setWatchingMatch] = useState<FootballMatch | null>(null);
  const [guideFilter, setGuideFilter] = useState<GuideFilter>('all');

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

  // Modal/formulário rápido de marcar jogo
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
    if (watchingMatch) {
      setWatchingMatch(null);
      return true;
    }
    return false;
  }, [watchingMatch, showAddForm]);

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
      }
      setWatchingMatch(match);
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
      if (guideFilter === 'marked') return Boolean(m.isCustom || pinnedSet.has(m.id));
      if (guideFilter === 'live') return m.status === 'LIVE';
      return true;
    });
  }, [allMatches, guideFilter, pinnedIds]);

  const isCurrentFav = activeChannel ? favorites.includes(activeChannel.id) : false;
  const markedCount = allMatches.filter((m) => m.isCustom || pinnedIds.includes(m.id)).length;
  const liveCount = allMatches.filter((m) => m.status === 'LIVE').length;

  // MODO PLAYER DO JOGO (quando clica em um confronto do Guia de Jogos — mesmo layout UniTV)
  if (watchingMatch) {
    return (
      <div className="flex-1 min-h-0 w-full max-w-[1720px] mx-auto md:px-4 xl:px-7 md:pb-3 xl:pb-5 md:pt-1 flex flex-col md:flex-row md:items-stretch md:gap-4 xl:gap-6 overflow-hidden">
        {/* Lista de Canais de Esportes à esquerda estilo UniTV */}
        <aside className="order-2 md:order-1 flex-1 md:flex-none md:w-[31%] xl:w-[28%] min-h-0 min-w-0 flex flex-col overflow-hidden md:rounded-xl bg-[#0b1322]/85 backdrop-blur-md border-t md:border border-white/[0.1] shadow-2xl">
          <div className="shrink-0 bg-gradient-to-r from-[#5d151b] via-[#4f1318] to-[#3f0f15] border-b border-white/[0.1] px-3 py-2 xl:py-2.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setWatchingMatch(null)}
              className="h-7 px-2.5 rounded-lg bg-black/30 hover:bg-black/50 text-xs font-bold text-amber-300 inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Guia de jogos</span>
            </button>
            <span className="text-xs font-bold text-white/90 truncate">
              Esportes ({sportsChannels.length})
            </span>
          </div>

          <div
            data-channel-list="true"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-white/[0.07]"
          >
            {sportsChannels.map((ch, idx) => {
              const isSelected = activeChannel?.id === ch.id;
              return (
                <div
                  key={ch.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (isSelected) {
                      handleToggleFullscreen();
                    } else {
                      setSelectedChannel(ch);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedChannel(ch);
                    }
                  }}
                  className={`px-3 py-2 xl:py-2.5 flex items-center gap-2.5 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-gradient-to-r from-red-600/85 via-red-600/65 to-red-900/40 text-white'
                      : 'text-zinc-100 hover:bg-white/[0.07]'
                  }`}
                >
                  <div className="w-10 h-7 rounded-md bg-white/[0.06] flex items-center justify-center shrink-0 overflow-hidden p-0.5">
                    {ch.logo ? (
                      <img
                        src={ch.logo}
                        alt=""
                        loading="lazy"
                        className="max-w-full max-h-full object-contain"
                      />
                    ) : (
                      <Tv className="w-4 h-4 text-zinc-400" />
                    )}
                  </div>
                  <span className="text-xs font-mono text-zinc-400 tabular-nums shrink-0">
                    {idx + 1}
                  </span>
                  <span className="text-xs xl:text-sm font-semibold truncate">{ch.name}</span>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Player gigante do jogo à direita */}
        <div className="order-1 md:order-2 shrink-0 md:flex-1 min-w-0 flex flex-col justify-center">
          <div
            ref={stageRef}
            className={
              isFullscreen
                ? 'fixed inset-0 z-50 bg-black w-screen h-screen'
                : 'w-full bg-black md:rounded-t-xl overflow-hidden md:border-x md:border-t border-white/[0.1] shadow-2xl'
            }
          >
            <div className={isFullscreen ? 'w-full h-full' : 'w-full'}>
              {activeChannel && (
                <VideoPlayer
                  key={`match_${activeChannel.id}`}
                  title={`${watchingMatch.homeTeam.name} × ${watchingMatch.awayTeam.name} — ${activeChannel.name}`}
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
              )}
            </div>
          </div>

          {activeChannel && (
            <div className="shrink-0 bg-black/50 backdrop-blur-md border-b md:border-x md:border-b border-white/[0.1] md:rounded-b-xl px-4 py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-xs text-amber-300 font-semibold truncate">
                  {watchingMatch.homeTeam.name} × {watchingMatch.awayTeam.name} ·{' '}
                  {watchingMatch.league}
                </div>
                <div className="text-sm xl:text-xl font-bold text-white truncate">
                  {activeChannel.name}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handlePrevChannel}
                  className="h-8 xl:h-9 px-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 text-zinc-200"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextChannel}
                  className="h-8 xl:h-9 px-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 text-zinc-200"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(activeChannel.id)}
                  className={`h-8 xl:h-9 px-2 rounded-lg border ${
                    isCurrentFav
                      ? 'bg-amber-400/20 border-amber-400/70 text-amber-300'
                      : 'bg-white/[0.08] border-white/10 text-zinc-200'
                  }`}
                >
                  <Star className={`w-4 h-4 ${isCurrentFav ? 'fill-amber-300' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  className="h-8 xl:h-9 px-3 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-bold text-white inline-flex items-center gap-1.5"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Tela cheia</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // MODO PADRÃO DA ABA JOGOS: GUIA DE JOGOS EXATO DO UNITV (3 blocos coloridos à esquerda + faixas largas à direita)
  return (
    <div className="flex-1 min-h-0 w-full max-w-[1720px] mx-auto px-3 sm:px-4 md:px-5 xl:px-7 pb-3 xl:pb-5 pt-0.5 flex flex-col overflow-hidden">
      {/* Cabeçalho estilo UniTV: "Guia de jogos" à esquerda + instrução e botões à direita */}
      <div className="shrink-0 flex items-center justify-between gap-3 mb-2.5 xl:mb-3.5">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 xl:w-8 xl:h-8 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-400 flex items-center justify-center">
            <Trophy className="w-3.5 h-3.5 xl:w-4 xl:h-4" />
          </div>
          <h1 className="text-sm sm:text-base xl:text-xl font-bold text-white tracking-tight">
            Guia de jogos
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden lg:inline text-xs text-zinc-300/80">
            Clique em um confronto para sintonizar · Use o despertador para marcar
          </span>

          <button
            type="button"
            onClick={handleRefreshAgenda}
            title="Atualizar jogos"
            className="h-8 xl:h-9 px-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingAgenda ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Atualizar</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowAddForm((v) => !v);
              if (!selectedChannelIdInput && selectableBroadcastChannels[0]) {
                setSelectedChannelIdInput(selectableBroadcastChannels[0].id);
              }
            }}
            className="h-8 xl:h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white inline-flex items-center gap-1.5 shadow-md shadow-emerald-900/40"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Marcar jogo</span>
          </button>
        </div>
      </div>

      {/* Formulário rápido para marcar jogo personalizado */}
      {showAddForm && (
        <form
          onSubmit={handleAddCustomMatch}
          className="shrink-0 mb-3 p-3 rounded-2xl bg-[#0e192d]/95 border border-emerald-400/45 grid grid-cols-1 md:grid-cols-6 gap-2 items-center"
        >
          <input
            type="text"
            required
            value={homeInput}
            onChange={(e) => setHomeInput(e.target.value)}
            placeholder="Mandante (ex: Santos)"
            className="h-9 px-3 rounded-xl bg-black/50 border border-white/15 text-xs text-white placeholder-zinc-400"
          />
          <input
            type="text"
            required
            value={awayInput}
            onChange={(e) => setAwayInput(e.target.value)}
            placeholder="Visitante (ex: Palmeiras)"
            className="h-9 px-3 rounded-xl bg-black/50 border border-white/15 text-xs text-white placeholder-zinc-400"
          />
          <input
            type="datetime-local"
            value={dateTimeInput}
            onChange={(e) => setDateTimeInput(e.target.value)}
            className="h-9 px-3 rounded-xl bg-black/50 border border-white/15 text-xs text-white"
          />
          <input
            type="text"
            value={leagueInput}
            onChange={(e) => setLeagueInput(e.target.value)}
            placeholder="Campeonato (opcional)"
            className="h-9 px-3 rounded-xl bg-black/50 border border-white/15 text-xs text-white placeholder-zinc-400"
          />
          <select
            value={selectedChannelIdInput || selectableBroadcastChannels[0]?.id || ''}
            onChange={(e) => setSelectedChannelIdInput(e.target.value)}
            aria-label="Canal do jogo"
            className="h-9 px-2.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white"
          >
            {selectableBroadcastChannels.map((ch) => (
              <option key={ch.id} value={ch.id} className="bg-zinc-950">
                {ch.name}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              className="flex-1 h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white"
            >
              Salvar
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="h-9 w-9 rounded-xl bg-white/10 hover:bg-white/20 text-zinc-200 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}

      {/* Corpo principal estilo UniTV: 3 blocos grandes coloridos à esquerda + faixas largas à direita */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-3 xl:gap-5 overflow-hidden">
        {/* 3 Blocos quadrados coloridos vibrantes (Verde = Todos, Laranja = Ao Vivo, Azul = Marcados) */}
        <div className="shrink-0 md:w-32 xl:w-44 grid grid-cols-3 md:grid-cols-1 md:grid-rows-3 gap-2 xl:gap-3">
          <button
            type="button"
            onClick={() => setGuideFilter('all')}
            className={`rounded-xl p-2.5 md:p-3 flex md:flex-col items-center justify-center gap-1.5 md:gap-2 transition-all text-white font-bold shadow-lg ${
              guideFilter === 'all'
                ? 'bg-gradient-to-br from-[#29d163] to-[#128f42] ring-2 ring-amber-300 scale-[1.01]'
                : 'bg-gradient-to-br from-[#1b9c4a]/80 to-[#0e6b32]/80 opacity-85 hover:opacity-100'
            }`}
          >
            <Calendar className="w-5 h-5 md:w-9 md:h-9 xl:w-12 xl:h-12 drop-shadow" strokeWidth={2} />
            <span className="text-xs xl:text-base tracking-tight">
              Todos <span className="opacity-80 font-mono text-[10px] xl:text-xs">({allMatches.length})</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setGuideFilter('live')}
            className={`rounded-xl p-2.5 md:p-3 flex md:flex-col items-center justify-center gap-1.5 md:gap-2 transition-all text-white font-bold shadow-lg ${
              guideFilter === 'live'
                ? 'bg-gradient-to-br from-[#ffa51f] to-[#ea580c] ring-2 ring-amber-200 scale-[1.01]'
                : 'bg-gradient-to-br from-[#d97706]/80 to-[#b45309]/80 opacity-85 hover:opacity-100'
            }`}
          >
            <Radio className="w-5 h-5 md:w-9 md:h-9 xl:w-12 xl:h-12 drop-shadow" strokeWidth={2} />
            <span className="text-xs xl:text-base tracking-tight">
              Ao Vivo <span className="opacity-85 font-mono text-[10px] xl:text-xs">({liveCount})</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setGuideFilter('marked')}
            className={`rounded-xl p-2.5 md:p-3 flex md:flex-col items-center justify-center gap-1.5 md:gap-2 transition-all text-white font-bold shadow-lg ${
              guideFilter === 'marked'
                ? 'bg-gradient-to-br from-[#22b8f0] to-[#0284c7] ring-2 ring-amber-200 scale-[1.01]'
                : 'bg-gradient-to-br from-[#0284c7]/80 to-[#0369a1]/80 opacity-85 hover:opacity-100'
            }`}
          >
            <AlarmClock className="w-5 h-5 md:w-9 md:h-9 xl:w-12 xl:h-12 drop-shadow" strokeWidth={2} />
            <span className="text-xs xl:text-base tracking-tight">
              Marcados <span className="opacity-85 font-mono text-[10px] xl:text-xs">({markedCount})</span>
            </span>
          </button>
        </div>

        {/* Faixas horizontais largas de jogos (idênticas ao Guia de Jogos do UniTV) */}
        <div
          data-channel-list="true"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-2 xl:space-y-3 pr-0.5 pb-4"
        >
          {loadingAgenda && filteredMatches.length === 0 ? (
            <div className="h-full min-h-[220px] flex flex-col items-center justify-center gap-3 text-sm text-zinc-300 bg-white/[0.04] rounded-2xl border border-white/[0.08]">
              <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
              <span>Carregando jogos ao vivo e próximos...</span>
            </div>
          ) : filteredMatches.length === 0 ? (
            <div className="h-full min-h-[220px] flex flex-col items-center justify-center gap-3 text-center px-6 bg-white/[0.04] rounded-2xl border border-dashed border-white/[0.12]">
              <Calendar className="w-9 h-9 text-zinc-500" />
              <p className="text-sm font-medium text-zinc-200">
                {guideFilter === 'live'
                  ? 'Nenhum jogo rolando neste exato momento.'
                  : guideFilter === 'marked'
                  ? 'Você ainda não marcou nenhum jogo.'
                  : 'Nenhum jogo encontrado.'}
              </p>
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Marcar um jogo</span>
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
                  className={`group relative rounded-xl overflow-hidden border cursor-pointer transition-all grid grid-cols-[118px_1fr_auto] sm:grid-cols-[150px_1fr_auto] xl:grid-cols-[200px_1fr_auto] items-stretch focus-visible:border-amber-400 ${
                    isLiveMatch
                      ? 'bg-gradient-to-r from-[#3a121b]/95 via-[#181f33]/92 to-[#141b2d]/92 border-red-500/55 hover:border-amber-400'
                      : 'bg-[#1a2234]/80 hover:bg-[#222d44]/90 border-white/[0.09] hover:border-amber-400/80'
                  }`}
                >
                  {/* Bloco esquerdo da faixa: Campeonato + Canal que vai passar */}
                  <div className="bg-white/[0.05] border-r border-white/[0.07] px-2.5 xl:px-4 py-2.5 xl:py-3.5 flex flex-col items-center justify-center text-center gap-1.5">
                    <span className="text-[11px] xl:text-sm font-semibold text-zinc-200 leading-tight line-clamp-2">
                      {match.league}
                    </span>

                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="w-full flex items-center justify-center"
                    >
                      <select
                        aria-label={`Canal de ${match.homeTeam.name} x ${match.awayTeam.name}`}
                        value={matchedChannel?.id || ''}
                        onChange={(e) => handleOverrideChannel(match.id, e.target.value)}
                        className="max-w-full h-6 px-1.5 rounded-md bg-black/45 border border-red-500/35 text-[10px] xl:text-[11px] font-bold text-amber-300 focus:outline-none focus:ring-1 focus:ring-amber-400 truncate"
                      >
                        {selectableBroadcastChannels.map((ch) => (
                          <option key={ch.id} value={ch.id} className="bg-zinc-950 text-white">
                            ▶ {ch.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Centro da faixa: Time A + Escudo | Horário GIGANTE + Data | Escudo + Time B */}
                  <div className="px-3 xl:px-6 py-2.5 xl:py-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2.5 sm:gap-4 xl:gap-6 min-w-0">
                    {/* Mandante */}
                    <div className="flex items-center justify-end gap-2 xl:gap-3.5 min-w-0">
                      <span className="text-xs sm:text-sm xl:text-lg font-semibold text-white truncate text-right">
                        {match.homeTeam.name}
                      </span>
                      {match.homeTeam.logo && (
                        <img
                          src={match.homeTeam.logo}
                          alt=""
                          loading="lazy"
                          className="w-8 h-8 sm:w-9 sm:h-9 xl:w-12 xl:h-12 object-contain shrink-0 drop-shadow"
                        />
                      )}
                    </div>

                    {/* Horário / Placar grande ao centro (igual UniTV) */}
                    <div className="text-center min-w-[66px] sm:min-w-[82px] xl:min-w-[100px] shrink-0">
                      {isLiveMatch ? (
                        <>
                          <div className="text-base sm:text-lg xl:text-2xl font-black font-mono text-white tabular-nums leading-none">
                            {match.homeTeam.score ?? 0} - {match.awayTeam.score ?? 0}
                          </div>
                          <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded bg-red-600 text-[9px] xl:text-[11px] font-bold text-white uppercase">
                            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                            {match.statusText}
                          </span>
                        </>
                      ) : (
                        <>
                          <div className="text-base sm:text-lg xl:text-2xl font-extrabold font-mono text-white tabular-nums leading-none">
                            {time}
                          </div>
                          <div className="text-[11px] xl:text-sm font-mono text-zinc-300 mt-1 tabular-nums">
                            {date}
                          </div>
                        </>
                      )}
                    </div>

                    {/* Visitante */}
                    <div className="flex items-center justify-start gap-2 xl:gap-3.5 min-w-0">
                      {match.awayTeam.logo && (
                        <img
                          src={match.awayTeam.logo}
                          alt=""
                          loading="lazy"
                          className="w-8 h-8 sm:w-9 sm:h-9 xl:w-12 xl:h-12 object-contain shrink-0 drop-shadow"
                        />
                      )}
                      <span className="text-xs sm:text-sm xl:text-lg font-semibold text-white truncate">
                        {match.awayTeam.name}
                      </span>
                    </div>
                  </div>

                  {/* Direita da faixa: Despertador (igual UniTV) + ícone play */}
                  <div
                    className="pr-2.5 xl:pr-4 py-2 flex flex-col items-end justify-between shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {!match.isCustom ? (
                      <button
                        type="button"
                        onClick={() => handleTogglePin(match.id)}
                        title={isPinned ? 'Cancelar lembrete' : 'Agendar lembrete'}
                        className={`p-1.5 rounded-lg transition-colors ${
                          isPinned
                            ? 'text-amber-300 bg-amber-400/20'
                            : 'text-zinc-300/75 hover:text-amber-300 hover:bg-white/10'
                        }`}
                      >
                        <AlarmClock className="w-4 h-4 xl:w-5 xl:h-5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomMatch(match.id)}
                        title="Remover jogo"
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-white/10"
                      >
                        <Trash2 className="w-4 h-4 xl:w-5 xl:h-5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleTuneMatch(match)}
                      title={`Assistir em ${matchedChannel?.name || match.broadcastLabel}`}
                      className="h-7 px-2 xl:px-2.5 rounded-lg bg-red-600/85 hover:bg-red-500 text-white text-[10px] xl:text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Play className="w-3 h-3 fill-white" />
                      <span className="hidden xl:inline">Assistir</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
