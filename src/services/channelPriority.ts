import type { Channel } from '../types';

const TV_LOGO_BR = 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/brazil';
const TV_LOGO_US = 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/united-states';

export const OPENING_CHANNEL_ID = 'globo_sp';
export const SOROCABA_CHANNEL_ID = 'globo_tv_tem_sorocaba';

/**
 * Logos oficiais coloridas em alta resolução (tv-logo/tv-logos) para os principais canais brasileiros.
 */
const REAL_CHANNEL_LOGO_RULES: Array<{ match: RegExp; logo: string }> = [
  { match: /^globo\s*news$/, logo: `${TV_LOGO_BR}/globo-news-br.png` },
  { match: /^globo(\s|$)/, logo: `${TV_LOGO_BR}/globo-br.png` },
  { match: /^sbt\s*news$/, logo: `${TV_LOGO_BR}/sbt-news-br.png` },
  { match: /^sbt(\s|$)/, logo: `${TV_LOGO_BR}/sbt-br.png` },
  { match: /^record\s*news$/, logo: `${TV_LOGO_BR}/record-news-br.png` },
  { match: /^(tv\s*)?record(\s|$)/, logo: `${TV_LOGO_BR}/record-br.png` },
  { match: /^band\s*news$/, logo: `${TV_LOGO_BR}/band-news-br.png` },
  { match: /^band\s*sports?$/, logo: `${TV_LOGO_BR}/band-sports-br.png` },
  { match: /^band(\s|$)/, logo: `${TV_LOGO_BR}/band-br.png` },
  { match: /^rede\s*tv/, logo: `${TV_LOGO_BR}/rede-tv-br.png` },
  { match: /^(tv\s*)?cultura$/, logo: `${TV_LOGO_BR}/tv-cultura-br.png` },
  { match: /^tv\s*brasil(\s|$)/, logo: `${TV_LOGO_BR}/tv-brasil-br.png` },
  { match: /^cnn\s*brasil\s*money$/, logo: `${TV_LOGO_BR}/cnn-brasil-money-br.png` },
  { match: /^cnn\s*brasil$/, logo: `${TV_LOGO_BR}/cnn-brasil-br.png` },
  { match: /^jovem\s*pan\s*news$/, logo: `${TV_LOGO_BR}/jovem-pan-news-br.png` },
  { match: /^jovem\s*pan/, logo: `${TV_LOGO_BR}/jovem-pan-tv-br.png` },
  { match: /^sportv\s*3$/, logo: `${TV_LOGO_BR}/sportv3-br.png` },
  { match: /^sportv\s*2$/, logo: `${TV_LOGO_BR}/sportv2-br.png` },
  { match: /^sportv(\s*1)?$/, logo: `${TV_LOGO_BR}/sportv-br.png` },
  { match: /^espn\s*6$/, logo: `${TV_LOGO_BR}/espn-extra-br.png` },
  { match: /^espn\s*5$/, logo: `${TV_LOGO_BR}/espn-5-br.png` },
  { match: /^espn\s*4$/, logo: `${TV_LOGO_BR}/espn-4-br.png` },
  { match: /^espn\s*3$/, logo: `${TV_LOGO_US}/espn-3-us.png` },
  { match: /^espn\s*2$/, logo: `${TV_LOGO_US}/espn-2-us.png` },
  { match: /^espn(\s*1|\s*brasil)?$/, logo: `${TV_LOGO_US}/espn-us.png` },
  { match: /^premiere/, logo: `${TV_LOGO_BR}/premiere-br.png` },
  { match: /^ge\s*(tv|fast)/, logo: `${TV_LOGO_BR}/ge-tv-br.png` },
  { match: /^multishow$/, logo: `${TV_LOGO_BR}/multishow-br.png` },
  { match: /^gnt$/, logo: `${TV_LOGO_BR}/gnt-br.png` },
  { match: /^hbo\s*2$/, logo: `${TV_LOGO_BR}/hbo-2-br.png` },
  { match: /^hbo\s*plus$/, logo: `${TV_LOGO_BR}/hbo-plus-br.png` },
  { match: /^hbo\s*family$/, logo: `${TV_LOGO_BR}/hbo-family-br.png` },
  { match: /^hbo\s*signature$/, logo: `${TV_LOGO_BR}/hbo-signature-br.png` },
  { match: /^hbo\s*xtreme$/, logo: `${TV_LOGO_BR}/hbo-xtreme-br.png` },
  { match: /^hbo$/, logo: `${TV_LOGO_BR}/hbo-br.png` },
  { match: /^discovery\s*kids$/, logo: `${TV_LOGO_BR}/discovery-kids-br.png` },
  { match: /^discovery\s*turbo$/, logo: `${TV_LOGO_BR}/discovery-turbo-br.png` },
  { match: /^discovery(\s*channel)?$/, logo: `${TV_LOGO_US}/discovery-channel-us.png` },
  { match: /^cartoon\s*network$/, logo: `${TV_LOGO_BR}/cartoon-network-br.png` },
  { match: /^gloobinho$/, logo: `${TV_LOGO_BR}/gloobinho-br.png` },
  { match: /^gloob$/, logo: `${TV_LOGO_BR}/gloob-br.png` },
  { match: /^tnt\s*series$/, logo: `${TV_LOGO_BR}/tnt-series-br.png` },
  { match: /^tnt$/, logo: `${TV_LOGO_BR}/tnt-br.png` },
  { match: /^warner/, logo: `${TV_LOGO_BR}/warner-channel-br.png` },
  { match: /^space$/, logo: `${TV_LOGO_BR}/space-br.png` },
  { match: /^axn$/, logo: `${TV_LOGO_BR}/axn-br.png` },
  { match: /^megapix$/, logo: `${TV_LOGO_BR}/megapix-br.png` },
  { match: /^sony\s*movies$/, logo: `${TV_LOGO_BR}/sony-movies-br.png` },
  { match: /^sony(\s*channel)?$/, logo: `${TV_LOGO_BR}/sony-channel-br.png` },
  { match: /^universal(\s*tv)?$/, logo: `${TV_LOGO_BR}/universal-tv-br.png` },
  { match: /^canal\s*brasil$/, logo: `${TV_LOGO_BR}/canal-brasil-br.png` },
  { match: /^times\s*brasil/, logo: `${TV_LOGO_BR}/times-brasil-cnbc-br.png` },
];

export const DEFAULT_OPENING_CHANNEL: Channel = {
  id: OPENING_CHANNEL_ID,
  number: 1,
  name: 'Globo SP',
  category: 'TV Aberta',
  logo: `${TV_LOGO_BR}/globo-br.png`,
  sources: [
    {
      url: 'https://live.lixe.net/hls/g3/GLOBO%20SP%20UHD%20TV/index.m3u8',
      name: 'Globo SP FHD',
      quality: 'FHD',
    },
    {
      url: 'https://live.lixe.net/hls/g3/GLOBO%20SP%20HD%2B%20TV/index.m3u8',
      name: 'Globo SP HD+',
      quality: 'FHD',
    },
    {
      url: 'https://live.lixe.net/hls/g3/GLOBO%20SP%20HD%20TV/index.m3u8',
      name: 'Globo SP HD',
      quality: 'HD',
    },
  ],
};

export const DEFAULT_SOROCABA_CHANNEL: Channel = {
  id: SOROCABA_CHANNEL_ID,
  number: 2,
  name: 'Globo TV Tem Sorocaba',
  category: 'TV Aberta',
  logo: `${TV_LOGO_BR}/globo-br.png`,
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

export function resolveRealChannelLogo(name: string, currentLogo: string): string {
  const normalized = normalizeChannelName(name);
  for (const rule of REAL_CHANNEL_LOGO_RULES) {
    if (rule.match.test(normalized)) {
      return rule.logo;
    }
  }
  return currentLogo;
}

export function isOpeningGloboSpChannel(name: string): boolean {
  const n = normalizeChannelName(name);
  return n === 'globo sp' || n === 'tv globo sp' || n === 'globo sao paulo';
}

export function isSorocabaChannel(name: string): boolean {
  const n = normalizeChannelName(name);
  return (
    n === 'globo tv tem sorocaba' ||
    n === 'tv tem sorocaba' ||
    n === 'globo sorocaba' ||
    (n.includes('sorocaba') && (n.includes('globo') || n.includes('tv tem')))
  );
}

/**
 * Ordem curada dos principais canais brasileiros distintos para os cards ao lado do player.
 */
const MAIN_CHANNEL_PRIORITY: string[][] = [
  ['globo sp', 'tv globo sp', 'globo sao paulo'],
  ['globo tv tem sorocaba', 'tv tem sorocaba', 'globo sorocaba'],
  ['sbt'],
  ['record'],
  ['band'],
  ['redetv', 'rede tv'],
  ['tv cultura', 'cultura'],
  ['globonews', 'globo news'],
  ['cnn brasil'],
  ['band news', 'bandnews'],
  ['sportv'],
  ['espn'],
  ['tv brasil'],
  ['sbt news'],
  ['record news'],
  ['jovem pan news'],
  ['sportv 2'],
  ['sportv 3'],
  ['espn 2'],
  ['espn 4'],
  ['espn 5'],
  ['premiere', 'premiere clubes', 'premiere 1'],
  ['cazetv', 'caze tv', 'cazetv 2'],
  ['ge tv', 'ge fast'],
  ['multishow'],
  ['gnt'],
  ['hbo'],
  ['discovery channel', 'discovery'],
  ['history'],
  ['cartoon network'],
  ['gloob'],
  ['tnt'],
  ['warner channel', 'warner'],
  ['sbt sp'],
  ['record sp'],
  ['band sp'],
  ['globo rj'],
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
 * Garante Globo SP como canal #1, aplica logos oficiais coloridas e ordena os principais canais no topo.
 */
export function prioritizeMainChannels<T extends Channel>(channels: T[]): T[] {
  let openingChannel: T | null = null;
  let sorocabaChannel: T | null = null;
  const rest: T[] = [];

  for (const ch of channels) {
    const withRealLogo: T = {
      ...ch,
      logo: resolveRealChannelLogo(ch.name, ch.logo),
    };

    if (isOpeningGloboSpChannel(withRealLogo.name)) {
      if (!openingChannel) {
        const mergedSources = [...withRealLogo.sources];
        for (const fallbackSrc of DEFAULT_OPENING_CHANNEL.sources) {
          if (!mergedSources.some((s) => s.url === fallbackSrc.url)) {
            mergedSources.push(fallbackSrc);
          }
        }
        openingChannel = {
          ...withRealLogo,
          id: OPENING_CHANNEL_ID,
          name: 'Globo SP',
          category: withRealLogo.category || 'TV Aberta',
          logo: DEFAULT_OPENING_CHANNEL.logo,
          sources: mergedSources,
        };
      } else {
        for (const src of withRealLogo.sources) {
          if (!openingChannel.sources.some((s) => s.url === src.url)) {
            openingChannel.sources.push(src);
          }
        }
      }
    } else if (isSorocabaChannel(withRealLogo.name)) {
      if (!sorocabaChannel) {
        const mergedSources = [...withRealLogo.sources];
        for (const fallbackSrc of DEFAULT_SOROCABA_CHANNEL.sources) {
          if (!mergedSources.some((s) => s.url === fallbackSrc.url)) {
            mergedSources.push(fallbackSrc);
          }
        }
        sorocabaChannel = {
          ...withRealLogo,
          id: SOROCABA_CHANNEL_ID,
          name: 'Globo TV Tem Sorocaba',
          category: withRealLogo.category || 'TV Aberta',
          logo: DEFAULT_SOROCABA_CHANNEL.logo,
          sources: mergedSources,
        };
      } else {
        for (const src of withRealLogo.sources) {
          if (!sorocabaChannel.sources.some((s) => s.url === src.url)) {
            sorocabaChannel.sources.push(src);
          }
        }
      }
    } else {
      rest.push(withRealLogo);
    }
  }

  if (!openingChannel) {
    openingChannel = {
      ...DEFAULT_OPENING_CHANNEL,
      sources: [...DEFAULT_OPENING_CHANNEL.sources],
    } as T;
  }

  if (!sorocabaChannel) {
    sorocabaChannel = {
      ...DEFAULT_SOROCABA_CHANNEL,
      sources: [...DEFAULT_SOROCABA_CHANNEL.sources],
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

  const combined: T[] = [openingChannel, sorocabaChannel, ...indexedRest.map((item) => item.ch)];

  return combined.map((ch, idx) => ({
    ...ch,
    number: idx + 1,
  }));
}

export function findOpeningChannel<T extends Channel>(channels: T[]): T | null {
  return (
    channels.find((c) => c.id === OPENING_CHANNEL_ID || isOpeningGloboSpChannel(c.name)) ||
    channels[0] ||
    null
  );
}
