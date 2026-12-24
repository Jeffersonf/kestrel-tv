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
      league: leagueInput.trim() || 'Jogo marcado',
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

  // Modo assistir jogo
  if (watchingMatch) {
    return (
      <div className="flex-1 min-h-0 w-full max-w-[1680px] mx-auto md:px-6 xl:px-8 md:py-3 xl:py-4 flex flex-col md:flex-row md:items-stretch md:gap-4 xl:gap-6 overflow-hidden">
        <aside className="order-2 md:order-1 flex-1 md:flex-none md:w-[31%] xl:w-[28%] min-h-0 min-w-0 flex flex-col overflow-hidden bg-[#1c1c1e] md:rounded-[22px] border-t md:border border-[#38383a]">
          <div className="shrink-0 h-11 xl:h-12 px-2.5 border-b border-[#38383a]/70 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setWatchingMatch(null)}
              className="h-8 px-3 rounded-full bg-[#2c2c2e] hover:bg-[#3a3a3c] text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors duration-150"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Jogos</span>
            </button>
            <span className="text-xs font-medium text-[#a1a1a8] tnum">
              Esportes ({sportsChannels.length})
            </span>
          </div>

          <div
            data-channel-list="true"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 space-y-1"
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
                  className={`w-full text-left px-2.5 py-2 rounded-[14px] flex items-center gap-2.5 transition-colors duration-150 ${
                    isSelected
                      ? 'bg-white text-black'
                      : 'text-white hover:bg-[#2c2c2e]'
                  }`}
                >
                  <div
                    className={`w-9 h-6 rounded-lg flex items-center justify-center shrink-0 overflow-hidden p-0.5 ${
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
                        className={`w-3.5 h-3.5 ${isSelected ? 'text-black/60' : 'text-[#a1a1a8]'}`}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <span
                    className={`text-[11px] font-medium tnum shrink-0 min-w-[16px] ${
                      isSelected ? 'text-black/60' : 'text-[#6e6e74]'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span
                    className={`text-xs xl:text-sm truncate ${
                      isSelected ? 'font-bold text-black' : 'font-medium text-white'
                    }`}
                  >
                    {ch.name}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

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
            <div className="shrink-0 bg-[#1c1c1e] border-b md:border border-[#38383a] md:rounded-[20px] px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-[#a1a1a8] truncate">
                  {watchingMatch.homeTeam.name} × {watchingMatch.awayTeam.name} ·{' '}
                  {watchingMatch.league}
                </p>
                <h1 className="text-base xl:text-xl font-bold tracking-[-0.025em] text-white truncate">
                  {activeChannel.name}
                </h1>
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
                      className="h-9 xl:h-10 px-3 rounded-full bg-[#2c2c2e] hover:bg-[#3a3a3c] border border-[#38383a] text-xs font-semibold text-white flex items-center gap-1.5 transition-colors duration-150"
                    >
                      <Layers className="w-3.5 h-3.5 text-[#a1a1a8]" aria-hidden="true" />
                      <span className="tnum">
                        Fonte {sourceControl.currentIndex + 1}/{sourceControl.total}
                      </span>
                    </button>
                    {showSourcePicker && (
                      <div className="absolute right-0 bottom-12 w-56 max-h-52 overflow-y-auto rounded-[18px] bg-[#1c1c1e] border border-[#38383a] p-1.5 space-y-1 z-40">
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
                  className="h-9 xl:h-10 px-3.5 xl:px-4 rounded-full bg-white hover:bg-zinc-200 text-xs xl:text-sm font-bold text-black inline-flex items-center gap-1.5 transition-transform duration-150 active:scale-95"
                >
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tela cheia</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Agenda de jogos limpa (estilo Apple Home / Coruja / Tuiuiú)
  return (
    <div className="flex-1 min-h-0 w-full max-w-[1680px] mx-auto px-4 sm:px-6 xl:px-8 py-3 xl:py-4 flex flex-col overflow-hidden">
      <div className="shrink-0 flex items-center justify-between gap-3 mb-3.5 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-xl xl:text-2xl font-bold tracking-[-0.025em] text-white">
            Jogos
          </h1>

          <div
            role="group"
            aria-label="Filtrar jogos"
            className="flex items-center gap-1 p-1 rounded-full bg-[#1c1c1e] border border-[#38383a]/70"
          >
            {(
              [
                { id: 'all', label: `Todos (${allMatches.length})` },
                { id: 'live', label: `Ao vivo (${liveCount})` },
                { id: 'marked', label: `Marcados (${markedCount})` },
              ] as const
            ).map((pill) => {
              const active = guideFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setGuideFilter(pill.id)}
                  className={`h-8 px-3.5 rounded-full text-xs font-semibold tnum transition-colors duration-150 ${
                    active ? 'bg-white text-black' : 'text-[#a1a1a8] hover:text-white'
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRefreshAgenda}
            aria-label="Atualizar jogos"
            className="h-9 w-9 rounded-full bg-[#1c1c1e] hover:bg-[#2c2c2e] border border-[#38383a] text-[#a1a1a8] hover:text-white flex items-center justify-center transition-colors duration-150"
          >
            <RefreshCw
              className={`w-4 h-4 ${loadingAgenda ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => {
              setShowAddForm((v) => !v);
              if (!selectedChannelIdInput && selectableBroadcastChannels[0]) {
                setSelectedChannelIdInput(selectableBroadcastChannels[0].id);
              }
            }}
            className="h-9 px-3.5 rounded-full bg-white hover:bg-zinc-200 text-xs font-bold text-black inline-flex items-center gap-1.5 transition-transform duration-150 active:scale-95"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Marcar jogo</span>
          </button>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddCustomMatch}
          className="shrink-0 mb-3.5 p-3.5 rounded-[22px] bg-[#1c1c1e] border border-[#38383a] grid grid-cols-1 md:grid-cols-6 gap-2.5 items-center"
        >
          <input
            type="text"
            required
            value={homeInput}
            onChange={(e) => setHomeInput(e.target.value)}
            placeholder="Mandante (ex.: Santos)"
            className="h-10 px-3 rounded-xl bg-[#2c2c2e] border border-[#38383a] text-xs text-white placeholder-[#a1a1a8]"
          />
          <input
            type="text"
            required
            value={awayInput}
            onChange={(e) => setAwayInput(e.target.value)}
            placeholder="Visitante (ex.: Palmeiras)"
            className="h-10 px-3 rounded-xl bg-[#2c2c2e] border border-[#38383a] text-xs text-white placeholder-[#a1a1a8]"
          />
          <input
            type="datetime-local"
            value={dateTimeInput}
            onChange={(e) => setDateTimeInput(e.target.value)}
            className="h-10 px-3 rounded-xl bg-[#2c2c2e] border border-[#38383a] text-xs text-white tnum"
          />
          <input
            type="text"
            value={leagueInput}
            onChange={(e) => setLeagueInput(e.target.value)}
            placeholder="Campeonato (opcional)"
            className="h-10 px-3 rounded-xl bg-[#2c2c2e] border border-[#38383a] text-xs text-white placeholder-[#a1a1a8]"
          />
          <select
            value={selectedChannelIdInput || selectableBroadcastChannels[0]?.id || ''}
            onChange={(e) => setSelectedChannelIdInput(e.target.value)}
            aria-label="Canal do jogo"
            className="h-10 px-3 rounded-xl bg-[#2c2c2e] border border-[#38383a] text-xs text-white"
          >
            {selectableBroadcastChannels.map((ch) => (
              <option key={ch.id} value={ch.id} className="bg-[#1c1c1e]">
                {ch.name}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 h-10 px-4 rounded-xl bg-white hover:bg-zinc-200 text-xs font-bold text-black transition-transform duration-150 active:scale-95"
            >
              Salvar
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              aria-label="Fechar formulário"
              className="h-10 w-10 rounded-xl bg-[#2c2c2e] hover:bg-[#3a3a3c] text-white flex items-center justify-center transition-colors duration-150"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      )}

      <div
        data-channel-list="true"
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain pb-4"
      >
        {loadingAgenda && filteredMatches.length === 0 ? (
          <div className="h-60 flex flex-col items-center justify-center gap-2.5 text-xs text-[#a1a1a8]">
            <div className="w-7 h-7 border-2 border-[#38383a] border-t-white rounded-full animate-spin" />
            <span>Carregando jogos...</span>
          </div>
        ) : filteredMatches.length === 0 ? (
          <div className="h-60 flex flex-col items-center justify-center gap-3 text-center px-4 bg-[#1c1c1e] rounded-[22px] border border-[#38383a]">
            <Calendar className="w-8 h-8 text-[#6e6e74]" aria-hidden="true" />
            <p className="text-sm text-[#a1a1a8]">
              {guideFilter === 'live'
                ? 'Nenhum jogo ao vivo agora.'
                : guideFilter === 'marked'
                ? 'Nenhum jogo marcado.'
                : 'Nenhum jogo disponível no momento.'}
            </p>
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="h-10 px-4 rounded-full bg-white text-xs font-bold text-black inline-flex items-center gap-1.5 transition-transform duration-150 active:scale-95"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Marcar jogo</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 xl:gap-4">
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
                  className="rounded-[22px] p-4 xl:p-5 bg-[#1c1c1e] border border-[#38383a] hover:border-[#5b5b60] cursor-pointer flex flex-col gap-3 transition-colors duration-150"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {isLiveMatch && (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#30d158] shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#30d158]" />
                          {match.statusText}
                        </span>
                      )}
                      <span className="text-[11px] xl:text-xs font-medium text-[#a1a1a8] truncate">
                        {match.league}
                      </span>
                    </div>

                    <div onClick={(e) => e.stopPropagation()} className="shrink-0">
                      {!match.isCustom ? (
                        <button
                          type="button"
                          onClick={() => handleTogglePin(match.id)}
                          aria-label={isPinned ? 'Desmarcar' : 'Marcar jogo'}
                          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors duration-150 ${
                            isPinned
                              ? 'bg-white text-black'
                              : 'text-[#a1a1a8] hover:text-white hover:bg-[#2c2c2e]'
                          }`}
                        >
                          <Bell
                            className={`w-3.5 h-3.5 ${isPinned ? 'fill-black' : ''}`}
                            aria-hidden="true"
                          />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomMatch(match.id)}
                          aria-label="Remover jogo"
                          className="w-8 h-8 rounded-full text-[#a1a1a8] hover:text-[#ff4d63] hover:bg-[#2c2c2e] flex items-center justify-center transition-colors duration-150"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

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
                        <div className="text-base xl:text-xl font-bold text-white tnum">
                          {match.homeTeam.score ?? 0} – {match.awayTeam.score ?? 0}
                        </div>
                      ) : (
                        <>
                          <div className="text-base xl:text-xl font-bold text-white tnum leading-none tracking-[-0.02em]">
                            {time}
                          </div>
                          <div className="text-[11px] text-[#a1a1a8] mt-1 tnum">{date}</div>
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

                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#38383a]/70">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white truncate">
                      <Play className="w-3 h-3 fill-white text-white shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {matchedChannel?.name || match.broadcastLabel}
                      </span>
                    </span>

                    <div onClick={(e) => e.stopPropagation()} className="shrink-0">
                      <select
                        aria-label="Trocar canal"
                        value={matchedChannel?.id || ''}
                        onChange={(e) => handleOverrideChannel(match.id, e.target.value)}
                        className="h-7 max-w-[130px] px-2 rounded-lg bg-[#2c2c2e] border border-[#38383a] text-[11px] text-white"
                      >
                        {selectableBroadcastChannels.map((ch) => (
                          <option key={ch.id} value={ch.id} className="bg-[#1c1c1e]">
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
