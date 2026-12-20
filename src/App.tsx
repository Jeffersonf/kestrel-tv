import { useState, useEffect, useCallback, useRef } from 'react';
import { NavigationShell, type NavTab } from './components/layout/NavigationShell';
import { LiveTvView } from './components/tv/LiveTvView';
import { FavoritesView } from './components/layout/FavoritesView';
import { SettingsModal } from './components/layout/SettingsModal';
import { PrivateAreaView } from './components/private/PrivateAreaView';
import { FootballView } from './components/football/FootballView';
import { catalogService } from './services/catalogService';
import { epgService } from './services/epgService';
import { privateAuthService } from './services/privateAuthService';
import { storageService } from './services/storageService';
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
  const hasUserSelectedRef = useRef(false);
  const [favorites, setFavorites] = useState<string[]>(() => storageService.getFavoriteChannels());
  const [isPrivateUnlocked, setIsPrivateUnlocked] = useState<boolean>(() =>
    privateAuthService.isUnlocked()
  );
  const [epgVersion, setEpgVersion] = useState(0);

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

    // Atualiza barra de progresso do EPG a cada minuto
    const epgTick = window.setInterval(() => {
      setEpgVersion((v) => v + 1);
    }, 60_000);

    return () => window.clearInterval(epgTick);
  }, [loadCatalogAndEpg]);

  const handleSelectChannel = useCallback((ch: Channel) => {
    hasUserSelectedRef.current = true;
    setSelectedChannel(ch);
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

  return (
    <NavigationShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      favoritesCount={favorites.length}
      channelsCount={channels.length}
      isPrivateUnlocked={isPrivateUnlocked}
    >
      {activeTab === 'tv' && (
        <LiveTvView
          channels={channels}
          selectedChannel={selectedChannel}
          onSelectChannel={handleSelectChannel}
          favorites={favorites}
          onToggleFavorite={handleToggleFavorite}
          epgVersion={epgVersion}
        />
      )}

      {activeTab === 'football' && (
        <FootballView
          channels={channels}
          favorites={favorites}
          onToggleFavorite={handleToggleFavorite}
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

      {activeTab === 'private' && (
        <PrivateAreaView
          isUnlocked={isPrivateUnlocked}
          onUnlockChange={setIsPrivateUnlocked}
        />
      )}

      {activeTab === 'settings' && (
        <SettingsModal onReloadCatalog={() => loadCatalogAndEpg(true)} />
      )}
    </NavigationShell>
  );
}

export default App;
