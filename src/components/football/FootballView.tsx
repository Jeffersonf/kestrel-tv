import React, { useState, useEffect, useMemo, useCallback } from 'react';
import type { Channel } from '../../types';
import {
  footballService,
  footballScheduleStorage,
  filterSportsChannels,
  filterActiveAndUpcomingMatches,
  getBroadcastSelectableChannels,
  findChannelForMatch,
  type CustomFootballMatchInput,
  type FootballMatch,
} from '../../services/footballService';
import { epgService } from '../../services/epgService';
import { useTvFullscreen } from '../../hooks/useTvFullscreen';
import { afterRender, focusItem, focusStart } from '../../hooks/useSpatialNav';
import { Icon, type IconName } from '../common/Icon';
import { RoundAction } from '../layout/RoundAction';
import { ChannelRow } from '../tv/ChannelRow';
import { WatchPanel } from '../tv/WatchPanel';
import { AddMatchDialog } from './AddMatchDialog';
import { MatchRow } from './MatchRow';

interface FootballViewProps {
  channels: Channel[];
  favorites: string[];
  recentChannelIds?: string[];
  onToggleFavorite: (channelId: string) => void;
  epgVersion?: number;
}

type GuideFilter = 'all' | 'live' | 'marked';

function sectionOf(match: FootballMatch): string {
  if (match.status === 'LIVE') return 'Ao vivo';
  const day = new Date(match.rawDate);
  if (Number.isNaN(day.getTime())) return 'Sem data';
  const today = new Date();
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  if (day.toDateString() === today.toDateString()) return 'Hoje';
  if (day.toDateString() === tomorrow.toDateString()) return 'Amanhã';
  const label = day.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'short' });
  return label.charAt(0).toUpperCase() + label.slice(1).replace('.', '');
}

const EMPTY_TEXT: Record<GuideFilter, string> = {
  all: 'Nenhum jogo hoje e amanhã',
  live: 'Nenhum jogo ao vivo',
  marked: 'Nenhum jogo marcado',
};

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
  const [sourcesOpen, setSourcesOpen] = useState(false);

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
  // Na volta para a lista, o controle cai de novo no jogo que estava aberto.
  const closeMatch = useCallback(() => {
    const id = watchingMatch?.id;
    setWatchingMatch(null);
    setSourcesOpen(false);
    afterRender(() =>
      focusItem(document.querySelector<HTMLElement>(`[data-match-id="${id}"] button`))
    );
  }, [watchingMatch]);

  const handleBackFallback = useCallback(() => {
    if (sourcesOpen) {
      setSourcesOpen(false);
      return true;
    }
    if (showAddForm) {
      setShowAddForm(false);
      return true;
    }
    if (watchingMatch) {
      closeMatch();
      return true;
    }
    return false;
  }, [sourcesOpen, watchingMatch, showAddForm, closeMatch]);

  const screen = useTvFullscreen(handleBackFallback);
  const { toggleFullscreen } = screen;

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
      afterRender(focusStart);
    },
    [channels, sportsChannels, channelOverrides]
  );

  const handleSaveMatch = (input: CustomFootballMatchInput) => {
    setCustomMatches(footballScheduleStorage.addCustomMatch(input));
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

  const markedCount = allMatches.filter((m) => m.isCustom || pinnedIds.includes(m.id)).length;
  const liveCount = allMatches.filter((m) => m.status === 'LIVE').length;

  const sections = useMemo(() => {
    const out: { title: string; matches: FootballMatch[] }[] = [];
    for (const m of filteredMatches) {
      const title = sectionOf(m);
      const found = out.find((s) => s.title === title);
      if (found) found.matches.push(m);
      else out.push({ title, matches: [m] });
    }
    const rank = (s: { title: string; matches: FootballMatch[] }) =>
      s.title === 'Ao vivo' ? 0 : new Date(s.matches[0].rawDate).getTime() || Infinity;
    return out.sort((a, b) => rank(a) - rank(b));
  }, [filteredMatches]);

  const handleSportsRow = useCallback(
    (ch: Channel) => {
      if (activeChannel?.id === ch.id) toggleFullscreen();
      else setSelectedChannel(ch);
    },
    [activeChannel?.id, toggleFullscreen]
  );

  if (watchingMatch) {
    return (
      <div className="mx-auto flex min-h-0 w-full max-w-[1760px] flex-1 flex-col tv:flex-row tv:gap-6 tv:px-6 tv:pb-5 xl:gap-8 xl:px-10 xl:pb-8">
        <aside className="order-2 flex min-h-0 min-w-0 flex-1 flex-col pt-3 tv:order-1 tv:w-[310px] tv:flex-none tv:overflow-hidden tv:rounded-[20px] tv:border tv:border-hair tv:bg-surface tv:pt-0 xl:w-[400px] low:w-[270px]">
          <div className="shrink-0 px-2 pb-1 tv:border-b tv:border-hair tv:p-2.5">
            <button type="button" onClick={closeMatch} className="row min-h-[44px] px-3">
              <Icon name="arrow_back" className="h-6 w-6" />
              <span className="text-[17px] font-medium">Jogos</span>
            </button>
          </div>
          <div
            data-channel-list="true"
            data-nav-group
            data-nav-start
            data-nav-scroll
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-28 tv:p-2 tv:pb-2"
          >
            {sportsChannels.slice(0, 60).map((ch, idx) => (
              <ChannelRow
                key={ch.id}
                channel={ch}
                number={idx + 1}
                program={epgService.getChannelProgram(ch.name).current?.title}
                isActive={activeChannel?.id === ch.id}
                onSelect={handleSportsRow}
              />
            ))}
          </div>
        </aside>

        <WatchPanel
          channel={activeChannel}
          channelNumber={currentIndex + 1}
          match={{
            title: `${watchingMatch.homeTeam.name} x ${watchingMatch.awayTeam.name}`,
            league: watchingMatch.league,
          }}
          channels={sportsChannels}
          favorites={favorites}
          recentChannelIds={recentChannelIds}
          epgVersion={epgVersion}
          screen={screen}
          sourcesOpen={sourcesOpen}
          onSourcesOpenChange={setSourcesOpen}
          onPrev={handlePrevChannel}
          onNext={handleNextChannel}
          onSelectChannel={setSelectedChannel}
          onToggleFavorite={onToggleFavorite}
        />

        <RoundAction icon="fullscreen" label="Tela cheia" onClick={toggleFullscreen} />
      </div>
    );
  }

  const filters: { id: GuideFilter; label: string; count: number; icon: IconName }[] = [
    { id: 'all', label: 'Todos', count: allMatches.length, icon: 'event' },
    { id: 'live', label: 'Ao vivo', count: liveCount, icon: 'sports_soccer' },
    { id: 'marked', label: 'Marcados', count: markedCount, icon: 'notifications' },
  ];

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-[1760px] flex-1 flex-col tv:flex-row tv:gap-6 tv:px-6 tv:pb-5 xl:gap-8 xl:px-10 xl:pb-8">
      <div className="shrink-0 px-4 pb-3 pt-[calc(16px+env(safe-area-inset-top))] tv:w-[150px] tv:p-0 xl:w-[200px] low:w-[130px]">
        <h1 className="mb-3 text-[34px] font-medium leading-tight tracking-[-0.02em] tv:sr-only">
          Jogos
        </h1>
        <div data-nav-group className="flex gap-2 tv:h-full tv:max-h-[560px] tv:flex-col tv:gap-2.5">
          {filters.map(({ id, label, count, icon }) => {
            const active = guideFilter === id;
            return (
              <button
                key={id}
                type="button"
                data-active={active}
                aria-pressed={active}
                onClick={() => setGuideFilter(id)}
                className={`flex h-11 items-center justify-center gap-2 rounded-full px-4 text-[15px] font-medium transition-colors duration-150 tv:h-auto tv:min-h-0 tv:flex-1 tv:flex-col tv:gap-1 tv:rounded-[20px] tv:text-[16px] xl:text-[18px] ${
                  active ? 'bg-primary text-white' : 'border border-hair bg-pill text-label tv:bg-surface'
                }`}
              >
                <Icon name={icon} className={`hidden h-7 w-7 tv:block xl:h-9 xl:w-9 low:hidden ${active ? '' : 'text-accent'}`} />
                {label}
                <span className={`tnum text-[14px] font-normal ${active ? '' : 'text-label-2'}`}>{count}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowAddForm(true)}
            className="hidden min-h-0 flex-1 flex-col items-center justify-center gap-1 rounded-[20px] border border-hair bg-surface text-[16px] font-medium tv:flex xl:text-[18px]"
          >
            <Icon name="add" className="h-7 w-7 text-accent xl:h-9 xl:w-9 low:hidden" />
            Marcar jogo
          </button>
        </div>
      </div>

      <div
        data-nav-group
        data-nav-start
        data-nav-scroll
        data-channel-list="true"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-28 tv:-m-1 tv:p-1"
      >
        <div className="mb-2 flex min-h-[44px] items-center justify-between">
          <h2 className="px-1 text-[17px] font-medium text-label-2">{sections[0]?.title || ''}</h2>
          <button type="button" onClick={handleRefreshAgenda} aria-label="Atualizar jogos" className="btn-round">
            <Icon name="refresh" className={`h-[22px] w-[22px] ${loadingAgenda ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {sections.length === 0 ? (
          <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
            <Icon name="event" className="h-9 w-9 text-label-2" />
            <p className="text-[17px] font-medium">
              {loadingAgenda ? 'Carregando jogos' : EMPTY_TEXT[guideFilter]}
            </p>
          </div>
        ) : (
          sections.map((section, i) => (
            <section key={section.title} className="mb-5">
              {i > 0 && (
                <h2 className="mb-2 px-1 text-[17px] font-medium text-label-2">{section.title}</h2>
              )}
              <div className="flex flex-col gap-2.5">
                {section.matches.map((match) => (
                  <div key={match.id} data-match-id={match.id}>
                    <MatchRow
                      match={match}
                      channel={findChannelForMatch(match, channels, sportsChannels, channelOverrides[match.id])}
                      channelOptions={selectableBroadcastChannels}
                      isMarked={pinnedIds.includes(match.id)}
                      onOpen={() => handleTuneMatch(match)}
                      onToggleMark={() => handleTogglePin(match.id)}
                      onRemove={() => handleRemoveCustomMatch(match.id)}
                      onChangeChannel={(id) => handleOverrideChannel(match.id, id)}
                    />
                  </div>
                ))}
              </div>
            </section>
          ))
        )}
      </div>

      <RoundAction icon="add" label="Marcar jogo" onClick={() => setShowAddForm(true)} />

      {showAddForm && (
        <AddMatchDialog
          channelOptions={selectableBroadcastChannels}
          onSave={handleSaveMatch}
          onClose={() => setShowAddForm(false)}
        />
      )}
    </div>
  );
};
