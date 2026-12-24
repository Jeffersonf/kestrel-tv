import { useState, useEffect, useCallback, useRef } from 'react';
import { NavigationShell, type NavTab } from './components/layout/NavigationShell';
import { LiveTvView } from './components/tv/LiveTvView';
import { SettingsModal } from './components/layout/SettingsModal';
import { FootballView } from './components/football/FootballView';
import { focusStart, useSpatialNav } from './hooks/useSpatialNav';
import { catalogService } from './services/catalogService';
import { epgService } from './services/epgService';
import { footballService } from './services/footballService';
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
  const [recentChannelIds, setRecentChannelIds] = useState<string[]>(() =>
    storageService.getRecentChannels()
  );
  const [epgVersion, setEpgVersion] = useState(0);

  useSpatialNav();

  // Na TV o controle já começa no canal que está tocando.
  useEffect(() => {
    if (!/KestrelTVApp/i.test(navigator.userAgent) || navigator.maxTouchPoints > 0) return;
    const id = window.setTimeout(focusStart, 0);
    return () => window.clearTimeout(id);
  }, []);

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

    // Pré-carrega a agenda de jogos (apenas 2 requests leves) após o vídeo abrir
    const preloadGames = window.setTimeout(() => {
      footballService.fetchSchedule(false).catch(() => {});
    }, 2_500);

    const epgTick = window.setInterval(() => {
      setEpgVersion((v) => v + 1);
    }, 60_000);

    return () => {
      window.clearTimeout(preloadGames);
      window.clearInterval(epgTick);
    };
  }, [loadCatalogAndEpg]);

  const handleSelectChannel = useCallback((ch: Channel) => {
    hasUserSelectedRef.current = true;
    setSelectedChannel(ch);
    setRecentChannelIds(storageService.recordRecentChannel(ch.id));
  }, []);

  const handleToggleFavorite = useCallback((channelId: string) => {
    storageService.toggleFavoriteChannel(channelId);
    setFavorites(storageService.getFavoriteChannels());
  }, []);

  return (
    <NavigationShell activeTab={activeTab} onTabChange={setActiveTab}>
      {activeTab === 'tv' && (
        <LiveTvView
          channels={channels}
          selectedChannel={selectedChannel}
          onSelectChannel={handleSelectChannel}
          favorites={favorites}
          recentChannelIds={recentChannelIds}
          onToggleFavorite={handleToggleFavorite}
          epgVersion={epgVersion}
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

      {activeTab === 'settings' && (
        <SettingsModal onReloadCatalog={() => loadCatalogAndEpg(true)} />
      )}
    </NavigationShell>
  );
}

export default App;
