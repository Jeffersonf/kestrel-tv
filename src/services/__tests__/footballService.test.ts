import { describe, it, expect, beforeEach } from 'vitest';
import type { Channel } from '../../types';
import {
  filterSportsChannels,
  filterActiveAndUpcomingMatches,
  findChannelForMatch,
  footballScheduleStorage,
  createCustomFootballMatch,
  getBroadcastSelectableChannels,
  type FootballMatch,
} from '../footballService';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

const SAMPLE_CHANNELS: Channel[] = [
  { id: 'globo_sp', name: 'Globo SP', category: 'TV Aberta', logo: '', sources: [{ url: 'https://a/g.m3u8' }] },
  { id: 'cnn', name: 'CNN Brasil', category: 'Notícias', logo: '', sources: [{ url: 'https://a/c.m3u8' }] },
  { id: 'cazetv', name: 'CazeTV', category: 'Esportes', logo: '', sources: [{ url: 'https://a/cz.m3u8' }] },
  { id: 'espn', name: 'ESPN', category: 'Esportes', logo: '', sources: [{ url: 'https://a/e.m3u8' }] },
  { id: 'sportv', name: 'SporTV', category: 'Esportes', logo: '', sources: [{ url: 'https://a/s.m3u8' }] },
  { id: 'premiere', name: 'Premiere Clubes', category: 'Esportes', logo: '', sources: [{ url: 'https://a/p.m3u8' }] },
  { id: 'tnt', name: 'TNT', category: 'Filmes e Séries', logo: '', sources: [{ url: 'https://a/t.m3u8' }] },
];

describe('footballService', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
    });
  });

  it('filters sports channels (including TNT for Champions) and orders main football channels first', () => {
    const sports = filterSportsChannels(SAMPLE_CHANNELS);
    expect(sports.map((c) => c.name)).toEqual([
      'SporTV',
      'ESPN',
      'Premiere Clubes',
      'CazeTV',
      'TNT',
    ]);
    expect(sports[0].number).toBe(1);
  });

  it('resolves the broadcast channel for a match by explicit channelId, override, or keyword', () => {
    const sports = filterSportsChannels(SAMPLE_CHANNELS);
    const custom = createCustomFootballMatch({
      homeTeam: 'Santos',
      awayTeam: 'Palmeiras',
      dateTime: '2026-12-20T21:30',
      league: 'Paulistão',
      channelId: 'cazetv',
      channelName: 'CazeTV',
    });

    expect(findChannelForMatch(custom, SAMPLE_CHANNELS, sports)?.id).toBe('cazetv');
    expect(findChannelForMatch(custom, SAMPLE_CHANNELS, sports, 'globo_sp')?.id).toBe('globo_sp');

    const espnMatch = { ...custom, channelId: undefined, channelKeywords: ['espn', 'sportv'] };
    expect(findChannelForMatch(espnMatch, SAMPLE_CHANNELS, sports)?.id).toBe('espn');
  });

  it('persists custom marked matches, pinned IDs, and channel overrides', () => {
    const added = footballScheduleStorage.addCustomMatch({
      homeTeam: 'Corinthians',
      awayTeam: 'Flamengo',
      dateTime: '2026-12-21T20:00',
      league: 'Brasileirão',
      channelId: 'premiere',
      channelName: 'Premiere Clubes',
    });
    expect(added).toHaveLength(1);
    expect(footballScheduleStorage.getCustomMatches()).toHaveLength(1);

    const pinned = footballScheduleStorage.togglePinnedId('match_123');
    expect(pinned).toEqual(['match_123']);

    const overrides = footballScheduleStorage.setChannelOverride('match_123', 'sportv');
    expect(overrides['match_123']).toBe('sportv');

    const afterDelete = footballScheduleStorage.removeCustomMatch(added[0].id);
    expect(afterDelete).toHaveLength(0);

    const selectable = getBroadcastSelectableChannels(SAMPLE_CHANNELS, filterSportsChannels(SAMPLE_CHANNELS));
    expect(selectable.some((c) => c.id === 'globo_sp')).toBe(true);
    expect(selectable.some((c) => c.id === 'cnn')).toBe(false);
  });

  it('filters out finished and stale past matches keeping only live and upcoming games', () => {
    const now = new Date('2026-12-20T18:00:00Z').getTime();
    const base: Omit<FootballMatch, 'id' | 'status' | 'rawDate'> = {
      league: 'La Liga',
      leagueKey: 'esp.1',
      dateStr: 'Hoje',
      timeStr: '15:00',
      statusText: '',
      homeTeam: { name: 'Real Madrid' },
      awayTeam: { name: 'Barcelona' },
      channelKeywords: ['espn'],
      broadcastLabel: 'ESPN',
    };

    const list: FootballMatch[] = [
      { ...base, id: 'past_finished', status: 'FINISHED', rawDate: '2026-12-20T14:00:00Z' },
      { ...base, id: 'past_stale', status: 'SCHEDULED', rawDate: '2026-12-18T14:00:00Z' },
      { ...base, id: 'live_now', status: 'LIVE', rawDate: '2026-12-20T17:15:00Z' },
      { ...base, id: 'future_today', status: 'SCHEDULED', rawDate: '2026-12-20T20:00:00Z' },
    ];

    const active = filterActiveAndUpcomingMatches(list, now);
    expect(active.map((m) => m.id)).toEqual(['live_now', 'future_today']);
  });
});
