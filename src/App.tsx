import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { NavigationShell, type NavTab } from './components/layout/NavigationShell';
import { LiveTvView } from './components/tv/LiveTvView';
import { FavoritesView } from './components/layout/FavoritesView';
import { SettingsModal } from './components/layout/SettingsModal';
import { FootballView } from './components/football/FootballView';
import { catalogService } from './services/catalogService';
import { epgService } from './services/epgService';
import { storageService } from './services/storageService';
import { filterSportsChannels } from './services/footballService';
import { prioritizeMainChannels, findOpeningChannel } from './services/channelPriority';
import type { Channel } from './types';

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('tv');
  const [channels, setChannels] = useState<Channel[]>(() =>
    prioritizeMainChannels(catalogService.getFallbackChannels())
  );
  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(() => {
    const initial = prioritizeMainChannels(catalogService.getFallbackChannels());
    return findOpeningChannel(initial);
  });
  const [selectedSportChannel, setSelectedSportChannel] = useState<Channel | null>(null);
  const [searchTriggerTick, setSearchTriggerTick] = useState(0);

  const hasUserSelectedRef = useRef(false);
  const [favorites, setFavorites] = useState<string[]>(() => storageService.getFavoriteChannels());
  const [recentChannelIds, setRecentChannelIds] = useState<string[]>(() =>
    storageService.getRecentChannels()
  );
  const [epgVersion, setEpgVersion] = useState(0);

  const sportsChannels = useMemo(() => filterSportsChannels(channels), [channels]);

  const loadCatalogAndEpg = useCallback((forceRefresh = false) => {
    if (forceRefresh) catalogService.invalidateCache();

    catalogService.fetchChannels(forceRefresh).then((raw) => {
      if (raw.length > 0) {
        const data = prioritizeMainChannels(raw);
        setChannels(data);
        setSelectedChannel((prev) => {
          if (!hasUserSelectedRef.current) {
            return findOpeningChannel(data);
          }
          const byId = prev?.id ? data.find((c) => c.id === prev.id) : undefined;
          if (byId) return byId;
          const byName = prev
            ? data.find((c) => c.name.toLowerCase() === prev.name.toLowerCase())
            : undefined;
          return byName || findOpeningChannel(data);
        });
      }
    });

    epgService.loadEpg(forceRefresh).then(() => {
      setEpgVersion((v) => v + 1);
    });
  }, []);

  useEffect(() => {
    loadCatalogAndEpg(false);

    const epgTick = window.setInterval(() => {
      setEpgVersion((v) => v + 1);
    }, 60_000);

    return () => window.clearInterval(epgTick);
  }, [loadCatalogAndEpg]);

  const handleSelectChannel = useCallback((ch: Channel) => {
    hasUserSelectedRef.current = true;
    setSelectedChannel(ch);
    setRecentChannelIds(storageService.recordRecentChannel(ch.id));
  }, []);

  const handleSelectSportChannel = useCallback((ch: Channel) => {
    setSelectedSportChannel(ch);
    setRecentChannelIds(storageService.recordRecentChannel(ch.id));
  }, []);

  const handleToggleFavorite = useCallback((channelId: string) => {
    storageService.toggleFavoriteChannel(channelId);
    setFavorites(storageService.getFavoriteChannels());
  }, []);

  const handleTuneFromFavorites = useCallback(
    (ch: Channel) => {
      handleSelectChannel(ch);
      setActiveTab('tv');
    },
    [handleSelectChannel]
  );

  const handleQuickSearch = useCallback(() => {
    setActiveTab('tv');
    setSearchTriggerTick((t) => t + 1);
  }, []);

  const activeSportChannel = useMemo(() => {
    if (selectedSportChannel) {
      return sportsChannels.find((c) => c.id === selectedSportChannel.id) || selectedSportChannel;
    }
    return sportsChannels[0] || channels[0] || null;
  }, [selectedSportChannel, sportsChannels, channels]);

  return (
    <NavigationShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onQuickSearch={handleQuickSearch}
      favoritesCount={favorites.length}
      channelsCount={channels.length}
    >
      {activeTab === 'tv' && (
        <LiveTvView
          channels={channels}
          selectedChannel={selectedChannel}
          onSelectChannel={handleSelectChannel}
          favorites={favorites}
          recentChannelIds={recentChannelIds}
          onToggleFavorite={handleToggleFavorite}
          epgVersion={epgVersion}
          searchTriggerTick={searchTriggerTick}
        />
      )}

      {activeTab === 'football' && (
        <FootballView
          channels={channels}
          favorites={favorites}
          recentChannelIds={recentChannelIds}
          onToggleFavorite={handleToggleFavorite}
          epgVersion={epgVersion}
        />
      )}

      {activeTab === 'sports' && (
        <LiveTvView
          key="sports-live-view"
          channels={sportsChannels.length > 0 ? sportsChannels : channels}
          selectedChannel={activeSportChannel}
          onSelectChannel={handleSelectSportChannel}
          favorites={favorites}
          recentChannelIds={recentChannelIds}
          onToggleFavorite={handleToggleFavorite}
          epgVersion={epgVersion}
          listTitle="Canais de Esportes"
        />
      )}

      {activeTab === 'favorites' && (
        <FavoritesView
          channels={channels}
          favorites={favorites}
          selectedChannelId={selectedChannel?.id}
          epgVersion={epgVersion}
          onTuneChannel={handleTuneFromFavorites}
          onToggleFavorite={handleToggleFavorite}
          onGoToLive={() => setActiveTab('tv')}
        />
      )}

      {activeTab === 'settings' && (
        <SettingsModal onReloadCatalog={() => loadCatalogAndEpg(true)} />
      )}
    </NavigationShell>
  );
}

export default App;
