import type { Channel } from '../types';

export const OPENING_CHANNEL_ID = 'globo_tv_tem_sorocaba';

export const DEFAULT_OPENING_CHANNEL: Channel = {
  id: OPENING_CHANNEL_ID,
  number: 1,
  name: 'Globo TV Tem Sorocaba',
  category: 'TV Aberta',
  logo: 'https://img.faz-o-eli.online/globosp.png',
  sources: [
    {
      url: 'https://live.lixe.net/hls/g3/Globo%20Sorocaba%20TV/index.m3u8',
      name: 'TV TEM Sorocaba HD',
      quality: 'HD',
    },
  ],
};

function normalizeChannelName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function isOpeningSorocabaChannel(name: string): boolean {
  const n = normalizeChannelName(name);
  return (
    n === 'globo tv tem sorocaba' ||
    n === 'tv tem sorocaba' ||
    n === 'globo sorocaba' ||
    (n.includes('sorocaba') && (n.includes('globo') || n.includes('tv tem')))
  );
}

/**
 * Ordem curada dos principais canais brasileiros para aparecerem no topo do guia ao lado do player.
 */
const MAIN_CHANNEL_PRIORITY: string[][] = [
  ['globo tv tem sorocaba', 'tv tem sorocaba', 'globo sorocaba'],
  ['globo sp', 'globo'],
  ['sbt', 'sbt sp'],
  ['record', 'record sp'],
  ['band', 'band sp'],
  ['redetv', 'rede tv'],
  ['tv cultura', 'cultura'],
  ['tv brasil'],
  ['globonews', 'globo news'],
  ['cnn brasil'],
  ['band news', 'bandnews'],
  ['sbt news'],
  ['record news'],
  ['jovem pan news', 'jovem pan'],
  ['sportv'],
  ['sportv 2'],
  ['sportv 3'],
  ['espn'],
  ['espn 2'],
  ['espn 3'],
  ['espn 4'],
  ['espn 5'],
  ['espn 6'],
  ['premiere', 'premiere clubes', 'premiere 1'],
  ['cazetv', 'caze tv', 'cazetv 1'],
  ['cazetv 2', 'caze tv 2'],
  ['cazetv 3', 'caze tv 3'],
  ['ge tv', 'ge fast'],
  ['multishow'],
  ['gnt'],
  ['viva'],
  ['hbo'],
  ['telecine premium', 'telecine'],
  ['discovery channel', 'discovery'],
  ['history'],
  ['cartoon network'],
  ['gloob'],
  ['globo tv tem bauru', 'tv tem bauru'],
  ['globo eptv campinas', 'eptv campinas'],
];

function getMainPriorityRank(name: string): number {
  const normalized = normalizeChannelName(name);
  for (let i = 0; i < MAIN_CHANNEL_PRIORITY.length; i++) {
    if (MAIN_CHANNEL_PRIORITY[i].includes(normalized)) {
      return i;
    }
  }
  return Number.POSITIVE_INFINITY;
}

/**
 * Garante Globo TV Tem Sorocaba como canal #1 e ordena os principais canais brasileiros no topo da lista.
 */
export function prioritizeMainChannels<T extends Channel>(channels: T[]): T[] {
  let openingChannel: T | null = null;
  const rest: T[] = [];

  for (const ch of channels) {
    if (isOpeningSorocabaChannel(ch.name)) {
      if (!openingChannel) {
        const mergedSources = [...ch.sources];
        for (const fallbackSrc of DEFAULT_OPENING_CHANNEL.sources) {
          if (!mergedSources.some((s) => s.url === fallbackSrc.url)) {
            mergedSources.push(fallbackSrc);
          }
        }
        openingChannel = {
          ...ch,
          id: OPENING_CHANNEL_ID,
          name: 'Globo TV Tem Sorocaba',
          category: ch.category || 'TV Aberta',
          logo:
            ch.logo && ch.logo.startsWith('https://')
              ? ch.logo
              : DEFAULT_OPENING_CHANNEL.logo,
          sources: mergedSources,
        };
      } else {
        for (const src of ch.sources) {
          if (!openingChannel.sources.some((s) => s.url === src.url)) {
            openingChannel.sources.push(src);
          }
        }
      }
    } else {
      rest.push(ch);
    }
  }

  if (!openingChannel) {
    openingChannel = {
      ...DEFAULT_OPENING_CHANNEL,
      sources: [...DEFAULT_OPENING_CHANNEL.sources],
    } as T;
  }

  const indexedRest = rest.map((ch, originalIndex) => ({
    ch,
    originalIndex,
    rank: getMainPriorityRank(ch.name),
  }));

  indexedRest.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return a.originalIndex - b.originalIndex;
  });

  const combined: T[] = [openingChannel, ...indexedRest.map((item) => item.ch)];

  return combined.map((ch, idx) => ({
    ...ch,
    number: idx + 1,
  }));
}

export function findOpeningChannel<T extends Channel>(channels: T[]): T | null {
  return (
    channels.find((c) => c.id === OPENING_CHANNEL_ID || isOpeningSorocabaChannel(c.name)) ||
    channels[0] ||
    null
  );
}
