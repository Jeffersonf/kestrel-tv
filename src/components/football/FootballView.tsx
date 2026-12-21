import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Calendar,
  Plus,
  Bell,
  Trash2,
  Play,
  RefreshCw,
  X,
  Star,
  Maximize2,
  ArrowLeft,
  Tv,
  Layers,
  Check,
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

interface SourceControlState {
  currentIndex: number;
  total: number;
  sources: { name: string }[];
  selectSource: (idx: number) => void;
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
  const [watchingMatch, setWatchingMatch] = useState<FootballMatch | null>(null);
  const [guideFilter, setGuideFilter] = useState<GuideFilter>('all');
  const [sourceControl, setSourceControl] = useState<SourceControlState | null>(null);
  const [showSourcePicker, setShowSourcePicker] = useState(false);

  // Carregamento instantâneo via cache local + atualização rápida em 2 requests (~300ms)
  const [liveMatches, setLiveMatches] = useState<FootballMatch[]>(() =>
    footballService.getCachedScheduleSync()
  );
  const [loadingAgenda, setLoadingAgenda] = useState(
    () => footballService.getCachedScheduleSync().length === 0
  );
  const [customMatches, setCustomMatches] = useState<FootballMatch[]>(() =>
    footballScheduleStorage.getCustomMatches()
  );
  const [pinnedIds, setPinnedIds] = useState<string[]>(() =>
    footballScheduleStorage.getPinnedIds()
  );
  const [channelOverrides, setChannelOverrides] = useState<Record<string, string>>(() =>
    footballScheduleStorage.getChannelOverrides()
  );

  // Formulário de marcar jogo
  const [showAddForm, setShowAddForm] = useState(false);
  const [homeInput, setHomeInput] = useState('');
  const [awayInput, setAwayInput] = useState('');
  const [leagueInput, setLeagueInput] = useState('');
  const [dateTimeInput, setDateTimeInput] = useState(getDefaultDateTimeInput);
  const [selectedChannelIdInput, setSelectedChannelIdInput] = useState('');

  const handleBackFallback = useCallback(() => {
    if (showSourcePicker) {
      setShowSourcePicker(false);
      return true;
    }
    if (showAddForm) {
      setShowAddForm(false);
      return true;
    }
    if (watchingMatch) {
      setWatchingMatch(null);
      return true;
    }
    return false;
  }, [showSourcePicker, watchingMatch, showAddForm]);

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

  // MODO ASSISTIR JOGO (Player limpo à direita + canais de esportes à esquerda)
  if (watchingMatch) {
    return (
      <div className="flex-1 min-h-0 w-full max-w-[1720px] mx-auto md:px-4 xl:px-7 md:py-3 xl:py-4 flex flex-col md:flex-row md:items-stretch md:gap-4 xl:gap-6 overflow-hidden">
        <aside className="order-2 md:order-1 flex-1 md:flex-none md:w-[31%] xl:w-[28%] min-h-0 min-w-0 flex flex-col overflow-hidden bg-[#11131b] md:rounded-xl border-t md:border border-white/[0.08]">
          <div className="shrink-0 h-10 xl:h-11 px-2.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setWatchingMatch(null)}
              className="h-7 px-2.5 rounded-lg bg-[#1a1d28] hover:bg-[#232736] text-xs font-semibold text-white inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Jogos</span>
            </button>
            <span className="text-xs font-semibold text-zinc-400">
              Esportes ({sportsChannels.length})
            </span>
          </div>

          <div
            data-channel-list="true"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-white/[0.05]"
          >
            {sportsChannels.slice(0, 60).map((ch, idx) => {
              const isSelected = activeChannel?.id === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    if (isSelected) handleToggleFullscreen();
                    else setSelectedChannel(ch);
                  }}
                  className={`w-full text-left px-3 py-2 flex items-center gap-2.5 ${
                    isSelected ? 'bg-[#e50914] text-white' : 'text-zinc-200 hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="w-9 h-6 rounded bg-white/[0.06] flex items-center justify-center shrink-0 overflow-hidden p-0.5">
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
                  <span className="text-[11px] font-mono text-zinc-400 tabular-nums shrink-0">
                    {idx + 1}
                  </span>
                  <span className="text-xs xl:text-sm font-semibold truncate">{ch.name}</span>
                </button>
              );
            })}
          </div>
        </aside>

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
                  onSourceStateChange={setSourceControl}
                />
              )}
            </div>
          </div>

          {activeChannel && (
            <div className="shrink-0 bg-[#11131b] border-b md:border border-white/[0.08] md:rounded-xl px-4 py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] text-zinc-400 truncate">
                  {watchingMatch.homeTeam.name} × {watchingMatch.awayTeam.name} ·{' '}
                  {watchingMatch.league}
                </div>
                <div className="text-sm xl:text-lg font-bold text-white truncate">
                  {activeChannel.name}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 relative">
                <button
                  type="button"
                  onClick={() => onToggleFavorite(activeChannel.id)}
                  className={`h-8 xl:h-9 w-8 xl:w-9 rounded-lg border flex items-center justify-center ${
                    isCurrentFav
                      ? 'bg-amber-400/15 border-amber-400/60 text-amber-300'
                      : 'bg-[#1a1d28] border-white/10 text-zinc-300'
                  }`}
                >
                  <Star className={`w-4 h-4 ${isCurrentFav ? 'fill-amber-300' : ''}`} />
                </button>

                {sourceControl && sourceControl.total > 1 && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowSourcePicker((v) => !v)}
                      className="h-8 xl:h-9 px-2.5 rounded-lg bg-[#1a1d28] border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5"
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
                  className="h-8 xl:h-9 px-3 rounded-lg bg-[#e50914] hover:bg-red-600 text-xs font-bold text-white inline-flex items-center gap-1.5"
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

  // AGENDA DE JOGOS LIMPA E RÁPIDA (Grid 2 colunas legível na TV)
  return (
    <div className="flex-1 min-h-0 w-full max-w-[1720px] mx-auto px-3 sm:px-5 xl:px-7 py-3 xl:py-4 flex flex-col overflow-hidden">
      {/* Barra superior limpa */}
      <div className="shrink-0 flex items-center justify-between gap-3 mb-3 flex-wrap">
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'all', label: `Todos (${allMatches.length})` },
              { id: 'live', label: `Ao Vivo (${liveCount})` },
              { id: 'marked', label: `Marcados (${markedCount})` },
            ] as const
          ).map((pill) => {
            const active = guideFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setGuideFilter(pill.id)}
                className={`h-8 xl:h-9 px-3.5 rounded-lg text-xs xl:text-sm font-semibold ${
                  active
                    ? 'bg-[#e50914] text-white'
                    : 'bg-[#141620] text-zinc-400 hover:text-white border border-white/[0.08]'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRefreshAgenda}
            aria-label="Atualizar jogos"
            className="h-8 xl:h-9 w-8 xl:w-9 rounded-lg bg-[#141620] hover:bg-[#1e2130] border border-white/[0.08] text-zinc-300 flex items-center justify-center"
          >
            <RefreshCw className={`w-4 h-4 ${loadingAgenda ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => {
              setShowAddForm((v) => !v);
              if (!selectedChannelIdInput && selectableBroadcastChannels[0]) {
                setSelectedChannelIdInput(selectableBroadcastChannels[0].id);
              }
            }}
            className="h-8 xl:h-9 px-3 rounded-lg bg-[#1a1d28] hover:bg-[#252938] border border-white/15 text-xs xl:text-sm font-semibold text-white inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4 text-[#e50914]" />
            <span>Marcar jogo</span>
          </button>
        </div>
      </div>

      {/* Formulário rápido para marcar jogo */}
      {showAddForm && (
        <form
          onSubmit={handleAddCustomMatch}
          className="shrink-0 mb-3 p-3 rounded-xl bg-[#11131b] border border-white/15 grid grid-cols-1 md:grid-cols-6 gap-2 items-center"
        >
          <input
            type="text"
            required
            value={homeInput}
            onChange={(e) => setHomeInput(e.target.value)}
            placeholder="Mandante (ex: Santos)"
            className="h-9 px-3 rounded-lg bg-[#0a0b0f] border border-white/10 text-xs text-white placeholder-zinc-500"
          />
          <input
            type="text"
            required
            value={awayInput}
            onChange={(e) => setAwayInput(e.target.value)}
            placeholder="Visitante (ex: Palmeiras)"
            className="h-9 px-3 rounded-lg bg-[#0a0b0f] border border-white/10 text-xs text-white placeholder-zinc-500"
          />
          <input
            type="datetime-local"
            value={dateTimeInput}
            onChange={(e) => setDateTimeInput(e.target.value)}
            className="h-9 px-3 rounded-lg bg-[#0a0b0f] border border-white/10 text-xs text-white"
          />
          <input
            type="text"
            value={leagueInput}
            onChange={(e) => setLeagueInput(e.target.value)}
            placeholder="Campeonato (opcional)"
            className="h-9 px-3 rounded-lg bg-[#0a0b0f] border border-white/10 text-xs text-white placeholder-zinc-500"
          />
          <select
            value={selectedChannelIdInput || selectableBroadcastChannels[0]?.id || ''}
            onChange={(e) => setSelectedChannelIdInput(e.target.value)}
            aria-label="Canal do jogo"
            className="h-9 px-2.5 rounded-lg bg-[#0a0b0f] border border-white/10 text-xs text-white"
          >
            {selectableBroadcastChannels.map((ch) => (
              <option key={ch.id} value={ch.id} className="bg-[#0a0b0f]">
                {ch.name}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              className="flex-1 h-9 px-3 rounded-lg bg-[#e50914] hover:bg-red-600 text-xs font-bold text-white"
            >
              Salvar
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="h-9 w-9 rounded-lg bg-[#1a1d28] text-zinc-300 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}

      {/* Grade de jogos limpa (2 colunas na TV) */}
      <div
        data-channel-list="true"
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain pb-4"
      >
        {loadingAgenda && filteredMatches.length === 0 ? (
          <div className="h-60 flex flex-col items-center justify-center gap-2.5 text-xs text-zinc-400">
            <div className="w-7 h-7 border-2 border-zinc-700 border-t-[#e50914] rounded-full animate-spin" />
            <span>Carregando jogos...</span>
          </div>
        ) : filteredMatches.length === 0 ? (
          <div className="h-60 flex flex-col items-center justify-center gap-3 text-center px-4 bg-[#11131b] rounded-xl border border-white/[0.07]">
            <Calendar className="w-8 h-8 text-zinc-600" />
            <p className="text-sm text-zinc-300">
              {guideFilter === 'live'
                ? 'Nenhum jogo ao vivo agora.'
                : guideFilter === 'marked'
                ? 'Nenhum jogo marcado ainda.'
                : 'Nenhum jogo disponível no momento.'}
            </p>
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="h-9 px-4 rounded-lg bg-[#e50914] text-xs font-bold text-white inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Marcar jogo</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 xl:gap-3.5">
            {filteredMatches.map((match) => {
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
                  className={`rounded-xl p-3 xl:p-4 border cursor-pointer flex flex-col gap-2.5 ${
                    isLiveMatch
                      ? 'bg-[#1a1216] border-[#e50914]/50 hover:border-white'
                      : 'bg-[#11131b] border-white/[0.08] hover:border-white/50'
                  }`}
                >
                  {/* Topo: Campeonato + Lembrete */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {isLiveMatch && (
                        <span className="px-1.5 py-0.5 rounded bg-[#e50914] text-[10px] font-bold uppercase text-white shrink-0">
                          {match.statusText}
                        </span>
                      )}
                      <span className="text-[11px] xl:text-xs font-medium text-zinc-400 truncate">
                        {match.league}
                      </span>
                    </div>

                    <div onClick={(e) => e.stopPropagation()} className="shrink-0">
                      {!match.isCustom ? (
                        <button
                          type="button"
                          onClick={() => handleTogglePin(match.id)}
                          aria-label={isPinned ? 'Desmarcar' : 'Marcar jogo'}
                          className={`p-1 rounded-md ${
                            isPinned ? 'text-amber-300' : 'text-zinc-500 hover:text-zinc-200'
                          }`}
                        >
                          <Bell className={`w-3.5 h-3.5 ${isPinned ? 'fill-amber-300' : ''}`} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomMatch(match.id)}
                          aria-label="Remover jogo"
                          className="p-1 rounded-md text-zinc-500 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Centro: Escudos grandes + Horário/Placar */}
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                    <div className="flex items-center justify-end gap-2.5 min-w-0">
                      <span className="text-xs xl:text-base font-semibold text-white truncate text-right">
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

                    <div className="text-center min-w-[64px] shrink-0">
                      {isLiveMatch ? (
                        <div className="text-base xl:text-xl font-black font-mono text-white tabular-nums">
                          {match.homeTeam.score ?? 0} - {match.awayTeam.score ?? 0}
                        </div>
                      ) : (
                        <>
                          <div className="text-base xl:text-xl font-bold font-mono text-white tabular-nums leading-none">
                            {time}
                          </div>
                          <div className="text-[10px] xl:text-xs font-mono text-zinc-500 mt-0.5 tabular-nums">
                            {date}
                          </div>
                        </>
                      )}
                    </div>

                    <div className="flex items-center justify-start gap-2.5 min-w-0">
                      {match.awayTeam.logo && (
                        <img
                          src={match.awayTeam.logo}
                          alt=""
                          loading="lazy"
                          className="w-8 h-8 xl:w-10 xl:h-10 object-contain shrink-0"
                        />
                      )}
                      <span className="text-xs xl:text-base font-semibold text-white truncate">
                        {match.awayTeam.name}
                      </span>
                    </div>
                  </div>

                  {/* Rodapé: Canal de transmissão */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200 truncate">
                      <Play className="w-3 h-3 fill-[#e50914] text-[#e50914] shrink-0" />
                      <span className="truncate">
                        {matchedChannel?.name || match.broadcastLabel}
                      </span>
                    </span>

                    <div onClick={(e) => e.stopPropagation()} className="shrink-0">
                      <select
                        aria-label="Trocar canal"
                        value={matchedChannel?.id || ''}
                        onChange={(e) => handleOverrideChannel(match.id, e.target.value)}
                        className="h-6 max-w-[120px] px-1.5 rounded bg-[#0a0b0f] border border-white/10 text-[10px] text-zinc-300"
                      >
                        {selectableBroadcastChannels.map((ch) => (
                          <option key={ch.id} value={ch.id} className="bg-[#0a0b0f]">
                            {ch.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
