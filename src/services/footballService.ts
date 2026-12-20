import type { Channel } from '../types';

export interface FootballTeam {
  name: string;
  logo?: string;
  score?: string;
}

export interface FootballMatch {
  id: string;
  league: string;
  leagueKey: string;
  dateStr: string;
  timeStr: string;
  rawDate: string;
  status: 'LIVE' | 'SCHEDULED' | 'FINISHED';
  statusText: string;
  homeTeam: FootballTeam;
  awayTeam: FootballTeam;
  /** Palavras-chave sugeridas para encontrar o canal automaticamente */
  channelKeywords: string[];
  broadcastLabel: string;
  /** ID explícito do canal (usado quando o usuário marca/escolhe o canal) */
  channelId?: string;
  isCustom?: boolean;
}

export interface CustomFootballMatchInput {
  homeTeam: string;
  awayTeam: string;
  dateTime: string;
  league?: string;
  channelId: string;
  channelName: string;
}

const CUSTOM_MATCHES_KEY = 'kestrel_football_custom_matches_v1';
const PINNED_MATCHES_KEY = 'kestrel_football_pinned_matches_v1';
const CHANNEL_OVERRIDES_KEY = 'kestrel_football_channel_overrides_v1';

const ESPN_LEAGUES = [
  {
    key: 'bra.1',
    name: 'Brasileirão Série A',
    keywords: ['premiere', 'sportv', 'cazetv', 'globo sp', 'record'],
    fallbackLabel: 'Premiere / SporTV',
  },
  {
    key: 'bra.camp.paulista',
    name: 'Paulistão',
    keywords: ['cazetv', 'tnt', 'max', 'record', 'premiere'],
    fallbackLabel: 'CazéTV / TNT / Record',
  },
  {
    key: 'conmebol.libertadores',
    name: 'Libertadores',
    keywords: ['espn', 'paramount', 'globo sp', 'sportv'],
    fallbackLabel: 'ESPN / Paramount+',
  },
  {
    key: 'conmebol.sudamericana',
    name: 'Sul-Americana',
    keywords: ['espn', 'paramount', 'sbt'],
    fallbackLabel: 'ESPN / Paramount+ / SBT',
  },
  {
    key: 'uefa.champions',
    name: 'Champions League',
    keywords: ['tnt', 'space', 'max', 'sbt'],
    fallbackLabel: 'TNT / Space / Max',
  },
  {
    key: 'eng.1',
    name: 'Premier League',
    keywords: ['espn', 'espn 2', 'espn 4'],
    fallbackLabel: 'ESPN',
  },
  {
    key: 'esp.1',
    name: 'La Liga',
    keywords: ['espn', 'espn 2', 'espn 4'],
    fallbackLabel: 'ESPN',
  },
  {
    key: 'ita.1',
    name: 'Serie A',
    keywords: ['espn', 'espn 2', 'cazetv'],
    fallbackLabel: 'ESPN / CazéTV',
  },
] as const;

const SPORTS_NAME_REGEX =
  /\b(sportv|espn|premiere|caze\s*tv|cazetv|band\s*sports?|combate|ufc|ge\s*tv|canal\s*goat|n\s*sports|sportynet|tnt\s*sports?|amazon\s*prime|paramount\+?|max\b|sport\s*tv|eurosport|dazn|nba|nfl|f[oó]rmula\s*1|golf\s*channel|lnf\s*tv|eleven|a\s*bola|benfica\s*tv|porto\s*canal|canal\s*11|woohoo|x\s*sports|fish\s*tv|canal\s*off)\b/i;

const SPORTS_PRIORITY_ORDER: RegExp[] = [
  /^sportv$/i,
  /^sportv\s*2$/i,
  /^sportv\s*3$/i,
  /^espn$/i,
  /^espn\s*2$/i,
  /^espn\s*3$/i,
  /^espn\s*4$/i,
  /^espn\s*5$/i,
  /^espn\s*6$/i,
  /^premiere(\s*clubes|\s*1)?$/i,
  /^premiere\s*2$/i,
  /^premiere\s*3$/i,
  /^premiere\s*4$/i,
  /^caze\s*tv$/i,
  /^caze\s*tv\s*2$/i,
  /^caze\s*tv\s*3$/i,
  /^ge\s*tv$/i,
  /^tnt$/i,
  /^tnt\s*sports/i,
  /^space$/i,
  /^band\s*sports?$/i,
  /^canal\s*goat$/i,
  /^n\s*sports$/i,
  /^amazon\s*prime/i,
  /^paramount/i,
  /^max\b/i,
  /^combate$/i,
  /^ufc/i,
  /^f[oó]rmula\s*1$/i,
  /^nba/i,
];

function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function getSportsRank(name: string): number {
  const clean = name.trim();
  for (let i = 0; i < SPORTS_PRIORITY_ORDER.length; i++) {
    if (SPORTS_PRIORITY_ORDER[i].test(clean)) return i;
  }
  return Number.POSITIVE_INFINITY;
}

/**
 * Filtra todos os canais de esportes do catálogo (incluindo TNT e Space para Champions)
 * ordenando os principais canais brasileiros de futebol no topo.
 */
export function filterSportsChannels(channels: Channel[]): Channel[] {
  const sports = channels.filter((ch) => {
    const cat = normalizeText(ch.category);
    const name = normalizeText(ch.name);
    if (cat.includes('esport') || cat === 'ppv') return true;
    if (name === 'tnt' || name === 'space') return true;
    return SPORTS_NAME_REGEX.test(ch.name);
  });

  const indexed = sports.map((ch, idx) => ({
    ch,
    idx,
    rank: getSportsRank(ch.name),
  }));

  indexed.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return a.idx - b.idx;
  });

  return indexed.map((item, idx) => ({
    ...item.ch,
    number: idx + 1,
  }));
}

/**
 * Canais elegíveis no seletor de "Marcar jogo": todos os de esportes + principais TVs abertas que passam futebol.
 */
export function getBroadcastSelectableChannels(
  allChannels: Channel[],
  sportsChannels: Channel[]
): Channel[] {
  const seen = new Set(sportsChannels.map((c) => c.id));
  const openFootball = allChannels.filter((ch) => {
    if (seen.has(ch.id)) return false;
    const n = normalizeText(ch.name);
    return (
      n === 'globo sp' ||
      n === 'globo tv tem sorocaba' ||
      n === 'globo rj' ||
      n === 'sbt' ||
      n === 'record' ||
      n === 'band' ||
      n === 'redetv' ||
      n === 'tv cultura'
    );
  });
  return [...sportsChannels, ...openFootball];
}

/**
 * Encontra o melhor canal real do catálogo para reproduzir um jogo da agenda.
 */
export function findChannelForMatch(
  match: FootballMatch,
  allChannels: Channel[],
  sportsChannels: Channel[],
  overrideChannelId?: string
): Channel | null {
  const targetId = overrideChannelId || match.channelId;
  if (targetId) {
    const exact =
      sportsChannels.find((c) => c.id === targetId) || allChannels.find((c) => c.id === targetId);
    if (exact) return exact;
  }

  const pools = [sportsChannels, allChannels];
  for (const kw of match.channelKeywords) {
    const normKw = normalizeText(kw);
    if (!normKw) continue;
    for (const pool of pools) {
      const exactName = pool.find((c) => normalizeText(c.name) === normKw);
      if (exactName) return exactName;
      const partial = pool.find((c) => normalizeText(c.name).includes(normKw));
      if (partial) return partial;
    }
  }

  return sportsChannels[0] || allChannels[0] || null;
}

function mapBroadcastNamesToKeywords(names: string[], fallback: readonly string[]): string[] {
  const result: string[] = [];
  const joined = names.join(' ').toLowerCase();
  if (joined.includes('espn')) result.push('espn', 'espn 2');
  if (joined.includes('paramount')) result.push('paramount');
  if (joined.includes('tnt') || joined.includes('max')) result.push('tnt', 'max', 'space');
  if (joined.includes('premiere')) result.push('premiere');
  if (joined.includes('sportv')) result.push('sportv');
  if (joined.includes('prime')) result.push('amazon prime');
  if (joined.includes('caze') || joined.includes('youtube')) result.push('cazetv');
  if (joined.includes('globo')) result.push('globo sp');
  if (joined.includes('sbt')) result.push('sbt');
  if (joined.includes('record')) result.push('record');
  if (joined.includes('band')) result.push('band sports', 'band');

  for (const fb of fallback) {
    if (!result.includes(fb)) result.push(fb);
  }
  return result;
}

function formatDateTimeLabels(date: Date): { dateStr: string; timeStr: string } {
  if (Number.isNaN(date.getTime())) {
    return { dateStr: 'Hoje', timeStr: '--:--' };
  }
  const now = new Date();
  const isSameDay =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const dateStr = isSameDay
    ? 'Hoje'
    : date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', weekday: 'short' });
  const timeStr = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return { dateStr, timeStr };
}

export function createCustomFootballMatch(input: CustomFootballMatchInput): FootballMatch {
  const parsedDate = input.dateTime ? new Date(input.dateTime) : new Date();
  const { dateStr, timeStr } = formatDateTimeLabels(parsedDate);
  const rawDate = Number.isNaN(parsedDate.getTime())
    ? new Date().toISOString()
    : parsedDate.toISOString();

  return {
    id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    league: input.league?.trim() || 'Jogo Marcado',
    leagueKey: 'custom',
    dateStr,
    timeStr,
    rawDate,
    status: 'SCHEDULED',
    statusText: `${dateStr} · ${timeStr}`,
    homeTeam: { name: input.homeTeam.trim() },
    awayTeam: { name: input.awayTeam.trim() },
    channelKeywords: [input.channelName],
    broadcastLabel: input.channelName,
    channelId: input.channelId,
    isCustom: true,
  };
}

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {}
}

export const footballScheduleStorage = {
  getCustomMatches(): FootballMatch[] {
    const list = safeReadJson<FootballMatch[]>(CUSTOM_MATCHES_KEY, []);
    return Array.isArray(list) ? list : [];
  },

  addCustomMatch(input: CustomFootballMatchInput): FootballMatch[] {
    const match = createCustomFootballMatch(input);
    const next = [match, ...this.getCustomMatches()];
    safeWriteJson(CUSTOM_MATCHES_KEY, next);
    return next;
  },

  removeCustomMatch(id: string): FootballMatch[] {
    const next = this.getCustomMatches().filter((m) => m.id !== id);
    safeWriteJson(CUSTOM_MATCHES_KEY, next);
    return next;
  },

  getPinnedIds(): string[] {
    const list = safeReadJson<string[]>(PINNED_MATCHES_KEY, []);
    return Array.isArray(list) ? list : [];
  },

  togglePinnedId(id: string): string[] {
    const current = this.getPinnedIds();
    const next = current.includes(id) ? current.filter((x) => x !== id) : [id, ...current];
    safeWriteJson(PINNED_MATCHES_KEY, next);
    return next;
  },

  getChannelOverrides(): Record<string, string> {
    const obj = safeReadJson<Record<string, string>>(CHANNEL_OVERRIDES_KEY, {});
    return obj && typeof obj === 'object' ? obj : {};
  },

  setChannelOverride(matchId: string, channelId: string): Record<string, string> {
    const next = { ...this.getChannelOverrides(), [matchId]: channelId };
    safeWriteJson(CHANNEL_OVERRIDES_KEY, next);
    return next;
  },
};

let cachedSchedule: FootballMatch[] | null = null;
let cachedAt = 0;
const SCHEDULE_TTL_MS = 3 * 60 * 1000;

export const footballService = {
  invalidateCache(): void {
    cachedSchedule = null;
    cachedAt = 0;
  },

  async fetchSchedule(forceRefresh = false): Promise<FootballMatch[]> {
    if (!forceRefresh && cachedSchedule && Date.now() - cachedAt < SCHEDULE_TTL_MS) {
      return cachedSchedule;
    }

    const fetchedLists = await Promise.all(
      ESPN_LEAGUES.map(async (league) => {
        const controller = new AbortController();
        const timer = globalThis.setTimeout(() => controller.abort(), 8_000);
        try {
          const res = await fetch(
            `https://site.api.espn.com/apis/site/v2/sports/soccer/${league.key}/scoreboard`,
            { signal: controller.signal }
          );
          if (!res.ok) return [] as FootballMatch[];
          const data = (await res.json()) as { events?: any[] };
          const events = Array.isArray(data.events) ? data.events : [];

          return events.map((ev): FootballMatch => {
            const comp = ev.competitions?.[0];
            const competitors = Array.isArray(comp?.competitors) ? comp.competitors : [];
            const home =
              competitors.find((c: any) => c.homeAway === 'home') || competitors[0] || {};
            const away =
              competitors.find((c: any) => c.homeAway === 'away') || competitors[1] || {};
            const statusType = String(comp?.status?.type?.name || '');

            let status: 'LIVE' | 'SCHEDULED' | 'FINISHED' = 'SCHEDULED';
            if (statusType.includes('IN_PROGRESS') || statusType.includes('HALFTIME')) {
              status = 'LIVE';
            } else if (statusType.includes('FINAL') || statusType.includes('FULL_TIME')) {
              status = 'FINISHED';
            }

            const matchDate = new Date(ev.date);
            const { dateStr, timeStr } = formatDateTimeLabels(matchDate);
            const clock = comp?.status?.displayClock ? ` ${comp.status.displayClock}` : '';
            const statusText =
              status === 'LIVE'
                ? `AO VIVO${clock}`
                : status === 'FINISHED'
                ? 'Encerrado'
                : `${dateStr} · ${timeStr}`;

            const rawBroadcasts: string[] = [];
            if (Array.isArray(comp?.broadcasts)) {
              for (const b of comp.broadcasts) {
                if (Array.isArray(b?.names)) {
                  for (const n of b.names) {
                    if (typeof n === 'string' && n.trim()) rawBroadcasts.push(n.trim());
                  }
                }
              }
            }

            const channelKeywords = mapBroadcastNamesToKeywords(rawBroadcasts, league.keywords);

            return {
              id: String(ev.id),
              league: league.name,
              leagueKey: league.key,
              dateStr,
              timeStr,
              rawDate: String(ev.date || ''),
              status,
              statusText,
              homeTeam: {
                name: home?.team?.shortDisplayName || home?.team?.displayName || 'Mandante',
                logo: home?.team?.logo || '',
                score: home?.score !== undefined ? String(home.score) : undefined,
              },
              awayTeam: {
                name: away?.team?.shortDisplayName || away?.team?.displayName || 'Visitante',
                logo: away?.team?.logo || '',
                score: away?.score !== undefined ? String(away.score) : undefined,
              },
              channelKeywords,
              broadcastLabel: league.fallbackLabel,
            };
          });
        } catch {
          return [] as FootballMatch[];
        } finally {
          globalThis.clearTimeout(timer);
        }
      })
    );

    const seen = new Set<string>();
    const combined: FootballMatch[] = [];
    for (const list of fetchedLists) {
      for (const m of list) {
        if (seen.has(m.id)) continue;
        seen.add(m.id);
        combined.push(m);
      }
    }

    combined.sort((a, b) => {
      const rank = (s: FootballMatch['status']) => (s === 'LIVE' ? 0 : s === 'SCHEDULED' ? 1 : 2);
      if (rank(a.status) !== rank(b.status)) return rank(a.status) - rank(b.status);
      return new Date(a.rawDate).getTime() - new Date(b.rawDate).getTime();
    });

    cachedSchedule = combined;
    cachedAt = Date.now();
    return combined;
  },
};
