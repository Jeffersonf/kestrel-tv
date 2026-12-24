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

  // Modo assistir jogo (mesmo visual macio sem bordas)
  if (watchingMatch) {
    return (
      <div className="flex-1 min-h-0 w-full max-w-[1680px] mx-auto px-0 md:px-6 xl:px-8 pt-1 md:pt-2 md:pb-5 flex flex-col md:flex-row md:items-stretch md:gap-5 xl:gap-7 overflow-hidden">
        <aside className="order-2 md:order-1 flex-1 md:flex-none md:w-[30%] xl:w-[27%] min-h-0 min-w-0 flex flex-col overflow-hidden bg-black md:bg-[#1c1c1e] md:rounded-[22px] px-4 md:px-0 pt-3 md:pt-0">
          <div className="shrink-0 h-11 xl:h-12 md:px-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setWatchingMatch(null)}
              className="h-8 px-3 rounded-full bg-[#1c1c1e] md:bg-[#2c2c2e] text-xs font-semibold text-white inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Jogos</span>
            </button>
            <span className="text-xs text-[#98989f] tnum">Esportes ({sportsChannels.length})</span>
          </div>

          <div
            data-channel-list="true"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[#1c1c1e] rounded-[22px] md:rounded-none p-2 space-y-0.5"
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
                  className={`w-full text-left px-2.5 py-2.5 rounded-[14px] flex items-center gap-2.5 transition-colors duration-150 ${
                    isSelected ? 'bg-[#3a3a3c] text-white' : 'text-white/85 hover:bg-[#2c2c2e]/70'
                  }`}
                >
                  <div className="w-9 h-6 rounded-lg bg-[#2c2c2e] flex items-center justify-center shrink-0 overflow-hidden p-0.5">
                    {ch.logo ? (
                      <img
                        src={ch.logo}
                        alt=""
                        loading="lazy"
                        className="max-w-full max-h-full object-contain"
                      />
                    ) : (
                      <Tv className="w-3.5 h-3.5 text-[#98989f]" aria-hidden="true" />
                    )}
                  </div>
                  <span className="text-[11px] text-[#6e6e74] tnum shrink-0 min-w-[16px]">
                    {idx + 1}
                  </span>
                  <span className="text-[13px] xl:text-sm font-medium truncate flex-1">{ch.name}</span>
                  {isSelected && <span className="w-2 h-2 rounded-full bg-[#30d158] shrink-0 mr-1" />}
                </button>
              );
            })}
          </div>
        </aside>

        <div className="order-1 md:order-2 shrink-0 md:flex-1 min-w-0 flex flex-col justify-center gap-3 xl:gap-4 px-4 md:px-0">
          {activeChannel && (
            <div>
              <h1 className="text-[24px] xl:text-[32px] font-bold tracking-[-0.03em] text-white truncate">
                {activeChannel.name}
              </h1>
              <p className="mt-1 text-xs xl:text-sm text-[#98989f] truncate">
                {watchingMatch.homeTeam.name} × {watchingMatch.awayTeam.name} · {watchingMatch.league}
              </p>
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
            <div className="flex items-center justify-end gap-2 relative">
              <div className="flex items-center gap-1 p-1 rounded-full bg-[#1c1c1e]">
                <button
                  type="button"
                  onClick={() => onToggleFavorite(activeChannel.id)}
                  aria-label={isCurrentFav ? 'Remover dos favoritos' : 'Favoritar'}
                  className={`h-9 w-9 rounded-full flex items-center justify-center ${
                    isCurrentFav ? 'bg-[#3a3a3c] text-white' : 'text-[#98989f] hover:text-white'
                  }`}
                >
                  <Star className={`w-4 h-4 ${isCurrentFav ? 'fill-white' : ''}`} aria-hidden="true" />
                </button>
                {sourceControl && sourceControl.total > 1 && (
                  <button
                    type="button"
                    onClick={() => setShowSourcePicker((v) => !v)}
                    className="h-9 px-3 rounded-full text-xs font-semibold text-white hover:bg-[#2c2c2e] flex items-center gap-1.5 tnum"
                  >
                    <Layers className="w-3.5 h-3.5 text-[#98989f]" aria-hidden="true" />
                    <span>
                      Fonte {sourceControl.currentIndex + 1}/{sourceControl.total}
                    </span>
                  </button>
                )}
              </div>

              {showSourcePicker && sourceControl && (
                <div className="absolute right-0 bottom-12 w-56 max-h-52 overflow-y-auto rounded-[18px] bg-[#2c2c2e] p-1.5 space-y-0.5 z-40">
                  {sourceControl.sources.map((src, idx) => (
                    <button
                      key={`${src.name}_${idx}`}
                      type="button"
                      onClick={() => {
                        sourceControl.selectSource(idx);
                        setShowSourcePicker(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2 ${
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
                className="h-11 px-5 rounded-full bg-white hover:bg-zinc-200 text-xs xl:text-sm font-bold text-black inline-flex items-center gap-1.5"
              >
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tela cheia</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Jogos — fiel a historico-dark.png / home-dark.png do Tuiuiú (Large Title, chips macios sem borda, cards #1C1C1E lisos)
  return (
    <div className="flex-1 min-h-0 w-full max-w-[1680px] mx-auto px-4 sm:px-6 xl:px-8 pt-2 xl:pt-4 pb-4 flex flex-col overflow-hidden">
      <div className="shrink-0 flex items-start justify-between gap-4 mb-4">
        <div>
          <h1 className="text-[30px] xl:text-[36px] font-bold tracking-[-0.03em] leading-[1.08] text-white">
            Jogos
          </h1>
          <p className="text-xs sm:text-sm text-[#98989f] mt-1">
            Partidas ao vivo e próximas com atalho direto pro canal
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 pt-1">
          <button
            type="button"
            onClick={handleRefreshAgenda}
            aria-label="Atualizar jogos"
            className="h-10 w-10 rounded-full bg-[#1c1c1e] hover:bg-[#2c2c2e] text-[#98989f] hover:text-white flex items-center justify-center transition-colors duration-150"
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
            className="h-10 px-4 rounded-full bg-white hover:bg-zinc-200 text-xs sm:text-sm font-bold text-black inline-flex items-center gap-1.5 transition-transform duration-150 active:scale-95"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Marcar</span>
          </button>
        </div>
      </div>

      {/* Chips pílula fiéis a historico-dark.png (ativo branco/preto, inativo #1C1C1E sem borda) */}
      <div className="shrink-0 flex items-center gap-2 mb-4 flex-wrap">
        {(
          [
            { id: 'all', label: `Todos · ${allMatches.length}` },
            { id: 'live', label: `Ao vivo · ${liveCount}` },
            { id: 'marked', label: `Marcados · ${markedCount}` },
          ] as const
        ).map((pill) => {
          const active = guideFilter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              aria-pressed={active}
              onClick={() => setGuideFilter(pill.id)}
              className={`h-9 px-4 rounded-full text-xs sm:text-[13px] font-semibold tnum transition-colors duration-150 ${
                active ? 'bg-white text-black' : 'bg-[#1c1c1e] text-white/85 hover:bg-[#2c2c2e]'
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddCustomMatch}
          className="shrink-0 mb-4 p-4 rounded-[22px] bg-[#1c1c1e] grid grid-cols-1 md:grid-cols-6 gap-2.5 items-center"
        >
          <input
            type="text"
            required
            value={homeInput}
            onChange={(e) => setHomeInput(e.target.value)}
            placeholder="Mandante (ex.: Santos)"
            className="h-11 px-3.5 rounded-xl bg-[#2c2c2e] text-xs sm:text-sm text-white placeholder-[#98989f]"
          />
          <input
            type="text"
            required
            value={awayInput}
            onChange={(e) => setAwayInput(e.target.value)}
            placeholder="Visitante (ex.: Palmeiras)"
            className="h-11 px-3.5 rounded-xl bg-[#2c2c2e] text-xs sm:text-sm text-white placeholder-[#98989f]"
          />
          <input
            type="datetime-local"
            value={dateTimeInput}
            onChange={(e) => setDateTimeInput(e.target.value)}
            className="h-11 px-3.5 rounded-xl bg-[#2c2c2e] text-xs sm:text-sm text-white tnum"
          />
          <input
            type="text"
            value={leagueInput}
            onChange={(e) => setLeagueInput(e.target.value)}
            placeholder="Campeonato (opcional)"
            className="h-11 px-3.5 rounded-xl bg-[#2c2c2e] text-xs sm:text-sm text-white placeholder-[#98989f]"
          />
          <select
            value={selectedChannelIdInput || selectableBroadcastChannels[0]?.id || ''}
            onChange={(e) => setSelectedChannelIdInput(e.target.value)}
            aria-label="Canal do jogo"
            className="h-11 px-3 rounded-xl bg-[#2c2c2e] text-xs sm:text-sm text-white"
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
              className="flex-1 h-11 px-4 rounded-full bg-white hover:bg-zinc-200 text-xs sm:text-sm font-bold text-black"
            >
              Salvar
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              aria-label="Fechar"
              className="h-11 w-11 rounded-full bg-[#2c2c2e] text-white flex items-center justify-center"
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
          <div className="h-56 flex flex-col items-center justify-center gap-2.5 text-xs text-[#98989f]">
            <div className="w-6 h-6 border-2 border-[#2c2c2e] border-t-white rounded-full animate-spin" />
            <span>Carregando jogos...</span>
          </div>
        ) : filteredMatches.length === 0 ? (
          <div className="p-8 rounded-[22px] bg-[#1c1c1e] flex flex-col items-start gap-2.5 max-w-lg">
            <Calendar className="w-7 h-7 text-[#6e6e74]" aria-hidden="true" />
            <h2 className="text-base font-bold text-white">
              {guideFilter === 'live'
                ? 'Nenhum jogo ao vivo agora'
                : guideFilter === 'marked'
                ? 'Nenhum jogo marcado'
                : 'Sem jogos hoje e amanhã'}
            </h2>
            <p className="text-sm text-[#98989f]">
              Assim que houver partidas nas ligas monitoradas, elas aparecem aqui automaticamente.
            </p>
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
                  className="rounded-[22px] p-4 xl:p-5 bg-[#1c1c1e] hover:bg-[#242426] cursor-pointer flex flex-col gap-3.5 transition-colors duration-150"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {isLiveMatch && (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#30d158] shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#30d158]" />
                          {match.statusText}
                        </span>
                      )}
                      <span className="text-xs font-medium text-[#98989f] truncate">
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
                            isPinned ? 'bg-[#3a3a3c] text-white' : 'text-[#98989f] hover:text-white'
                          }`}
                        >
                          <Bell
                            className={`w-3.5 h-3.5 ${isPinned ? 'fill-white' : ''}`}
                            aria-hidden="true"
                          />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomMatch(match.id)}
                          aria-label="Remover jogo"
                          className="w-8 h-8 rounded-full text-[#98989f] hover:text-[#ff4d63] flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                    <div className="flex items-center justify-end gap-2.5 min-w-0">
                      <span className="text-sm xl:text-base font-semibold text-white truncate text-right">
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

                    <div className="text-center min-w-[68px] shrink-0">
                      {isLiveMatch ? (
                        <div className="text-lg xl:text-2xl font-bold text-white tnum">
                          {match.homeTeam.score ?? 0} – {match.awayTeam.score ?? 0}
                        </div>
                      ) : (
                        <>
                          <div className="text-lg xl:text-2xl font-bold text-white tnum leading-none tracking-[-0.02em]">
                            {time}
                          </div>
                          <div className="text-[11px] text-[#98989f] mt-1 tnum">{date}</div>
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
                      <span className="text-sm xl:text-base font-semibold text-white truncate">
                        {match.awayTeam.name}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-white/[0.06]">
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
                        className="h-7 max-w-[130px] px-2 rounded-lg bg-[#2c2c2e] text-[11px] text-white"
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
