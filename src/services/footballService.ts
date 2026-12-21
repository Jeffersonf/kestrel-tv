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
const SCHEDULE_TTL_MS = 5 * 60 * 1000;
const SCHEDULE_CACHE_KEY = 'kestrel_football_schedule_cache_v2';

function mapSlugToLeagueInfo(slugRaw: string): {
  key: string;
  name: string;
  keywords: string[];
  fallbackLabel: string;
  priority: number;
} {
  const s = (slugRaw || '').toLowerCase();
  if (s.includes('brasileir') && s.includes('serie-b')) {
    return { key: 'bra.2', name: 'Brasileirão Série B', keywords: ['espn', 'sportv', 'band'], fallbackLabel: 'ESPN · SporTV', priority: 2 };
  }
  if (s.includes('brasileir') || s.includes('brazil') || s.includes('bra.1')) {
    return { key: 'bra.1', name: 'Brasileirão', keywords: ['premiere', 'sportv', 'globo sp', 'cazetv'], fallbackLabel: 'Premiere · SporTV · Globo', priority: 1 };
  }
  if (s.includes('paulista')) {
    return { key: 'bra.camp.paulista', name: 'Paulistão', keywords: ['cazetv', 'tnt', 'record', 'premiere'], fallbackLabel: 'CazéTV · TNT · Record', priority: 1 };
  }
  if (s.includes('libertadores')) {
    return { key: 'conmebol.libertadores', name: 'Libertadores', keywords: ['espn', 'globo sp', 'paramount', 'sportv'], fallbackLabel: 'ESPN · Globo', priority: 1 };
  }
  if (s.includes('sudamericana') || s.includes('sul-americana')) {
    return { key: 'conmebol.sudamericana', name: 'Sul-Americana', keywords: ['espn', 'sbt', 'paramount'], fallbackLabel: 'ESPN · SBT', priority: 2 };
  }
  if (s.includes('champions')) {
    return { key: 'uefa.champions', name: 'Champions League', keywords: ['tnt', 'space', 'max', 'sbt'], fallbackLabel: 'TNT · Space · SBT', priority: 1 };
  }
  if (s.includes('europa-league')) {
    return { key: 'uefa.europa', name: 'Europa League', keywords: ['cazetv', 'band sports', 'band'], fallbackLabel: 'CazéTV · Band', priority: 3 };
  }
  if (s.includes('premier-league') && !s.includes('south-african')) {
    return { key: 'eng.1', name: 'Premier League', keywords: ['espn', 'espn 2', 'espn 4'], fallbackLabel: 'ESPN', priority: 2 };
  }
  if (s.includes('laliga') || s.includes('la-liga')) {
    return { key: 'esp.1', name: 'La Liga', keywords: ['espn', 'espn 2', 'espn 4'], fallbackLabel: 'ESPN', priority: 2 };
  }
  if (s.includes('italian-serie-a')) {
    return { key: 'ita.1', name: 'Serie A Italiana', keywords: ['espn', 'espn 2', 'cazetv'], fallbackLabel: 'ESPN · CazéTV', priority: 3 };
  }
  if (s.includes('german-bundesliga') && !s.includes('2-bundesliga')) {
    return { key: 'ger.1', name: 'Bundesliga', keywords: ['cazetv', 'sportv', 'canal goat'], fallbackLabel: 'CazéTV · SporTV', priority: 3 };
  }
  if (s.includes('ligue-1') || s.includes('french')) {
    return { key: 'fra.1', name: 'Ligue 1', keywords: ['cazetv', 'cazetv 2'], fallbackLabel: 'CazéTV', priority: 4 };
  }
  if (s.includes('portuguese')) {
    return { key: 'por.1', name: 'Liga Portugal', keywords: ['espn', 'sport tv 1', 'sport tv 2'], fallbackLabel: 'ESPN · Sport TV', priority: 4 };
  }
  if (s.includes('saudi')) {
    return { key: 'sau.1', name: 'Campeonato Saudita', keywords: ['band sports', 'canal goat', 'band'], fallbackLabel: 'BandSports · GOAT', priority: 4 };
  }
  const cleanName = slugRaw
    .replace(/^\d{4}(-\d{2})?-/, '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (l) => l.toUpperCase())
    .trim();
  return {
    key: 'other',
    name: cleanName || 'Futebol Internacional',
    keywords: ['espn', 'sportv', 'cazetv'],
    fallbackLabel: 'ESPN · SporTV',
    priority: 6,
  };
}

/**
 * Mantém somente jogos atuais (AO VIVO) e futuros, descartando jogos já encerrados ou passados.
 */
export function filterActiveAndUpcomingMatches(
  matches: FootballMatch[],
  nowMs = Date.now()
): FootballMatch[] {
  const PAST_TOLERANCE_MS = 2.5 * 60 * 60 * 1000;
  return matches.filter((m) => {
    if (m.status === 'FINISHED') return false;
    if (m.status === 'LIVE') return true;
    const matchMs = new Date(m.rawDate).getTime();
    if (Number.isNaN(matchMs)) return true;
    return matchMs >= nowMs - PAST_TOLERANCE_MS;
  });
}

function formatEspnDateParam(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

export const footballService = {
  invalidateCache(): void {
    cachedSchedule = null;
    cachedAt = 0;
    try {
      localStorage.removeItem(SCHEDULE_CACHE_KEY);
    } catch {}
  },

  getCachedScheduleSync(): FootballMatch[] {
    if (cachedSchedule) return filterActiveAndUpcomingMatches(cachedSchedule);
    try {
      const raw = localStorage.getItem(SCHEDULE_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { ts: number; items: FootballMatch[] };
        if (Array.isArray(parsed.items)) {
          return filterActiveAndUpcomingMatches(parsed.items);
        }
      }
    } catch {}
    return [];
  },

  async fetchSchedule(forceRefresh = false): Promise<FootballMatch[]> {
    if (!forceRefresh && cachedSchedule && Date.now() - cachedAt < SCHEDULE_TTL_MS) {
      return cachedSchedule;
    }

    const now = new Date();
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    // Apenas 2 requisições unificadas (hoje + amanhã) — responde em ~300ms até em Android TV 2GB RAM
    const dateQueries = ['', `?dates=${formatEspnDateParam(tomorrow)}`];

    const parseUnifiedEvents = (events: any[]): Array<FootballMatch & { _priority: number }> => {
      const results: Array<FootballMatch & { _priority: number }> = [];
      for (const ev of events) {
        const comp = ev.competitions?.[0];
        const statusType = String(comp?.status?.type?.name || '');
        const statusState = String(comp?.status?.type?.state || '').toLowerCase();

        if (
          statusState === 'post' ||
          statusType.includes('FINAL') ||
          statusType.includes('FULL_TIME') ||
          statusType.includes('POSTPONED') ||
          statusType.includes('CANCELED')
        ) {
          continue;
        }

        const slug = String(ev?.season?.slug || '');
        const leagueInfo = mapSlugToLeagueInfo(slug);
        // Mantém as principais ligas assistidas no Brasil (ou qualquer jogo ao vivo)
        const isLive =
          statusState === 'in' ||
          statusType.includes('IN_PROGRESS') ||
          statusType.includes('HALFTIME');
        if (!isLive && leagueInfo.priority > 5) continue;

        const competitors = Array.isArray(comp?.competitors) ? comp.competitors : [];
        const home = competitors.find((c: any) => c.homeAway === 'home') || competitors[0] || {};
        const away = competitors.find((c: any) => c.homeAway === 'away') || competitors[1] || {};

        const status: 'LIVE' | 'SCHEDULED' = isLive ? 'LIVE' : 'SCHEDULED';
        const matchDate = new Date(ev.date);
        const { dateStr, timeStr } = formatDateTimeLabels(matchDate);
        const clock = comp?.status?.displayClock ? ` ${comp.status.displayClock}` : '';
        const statusText = isLive ? `AO VIVO${clock}` : `${dateStr} · ${timeStr}`;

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
        if (Array.isArray(comp?.geoBroadcasts)) {
          for (const gb of comp.geoBroadcasts) {
            const label = gb?.media?.shortName || gb?.media?.name;
            if (typeof label === 'string' && label.trim()) rawBroadcasts.push(label.trim());
          }
        }

        const channelKeywords = mapBroadcastNamesToKeywords(rawBroadcasts, leagueInfo.keywords);

        results.push({
          id: String(ev.id),
          league: leagueInfo.name,
          leagueKey: leagueInfo.key,
          dateStr,
          timeStr,
          rawDate: String(ev.date || ''),
          status,
          statusText,
          homeTeam: {
            name: home?.team?.shortDisplayName || home?.team?.displayName || 'Mandante',
            logo: home?.team?.logo || '',
            score: isLive && home?.score !== undefined ? String(home.score) : undefined,
          },
          awayTeam: {
            name: away?.team?.shortDisplayName || away?.team?.displayName || 'Visitante',
            logo: away?.team?.logo || '',
            score: isLive && away?.score !== undefined ? String(away.score) : undefined,
          },
          channelKeywords,
          broadcastLabel: leagueInfo.fallbackLabel,
          _priority: leagueInfo.priority,
        });
      }
      return results;
    };

    const requests = dateQueries.map(async (qs) => {
      const controller = new AbortController();
      const timer = globalThis.setTimeout(() => controller.abort(), 4_500);
      try {
        const res = await fetch(
          `https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard${qs}`,
          { signal: controller.signal }
        );
        if (!res.ok) return [] as Array<FootballMatch & { _priority: number }>;
        const data = (await res.json()) as { events?: any[] };
        return parseUnifiedEvents(Array.isArray(data.events) ? data.events : []);
      } catch {
        return [] as Array<FootballMatch & { _priority: number }>;
      } finally {
        globalThis.clearTimeout(timer);
      }
    });

    const fetchedLists = await Promise.all(requests);
    const seen = new Set<string>();
    const combined: Array<FootballMatch & { _priority: number }> = [];
    for (const list of fetchedLists) {
      for (const m of list) {
        if (seen.has(m.id)) continue;
        seen.add(m.id);
        combined.push(m);
      }
    }

    const activeOnly = filterActiveAndUpcomingMatches(combined) as Array<
      FootballMatch & { _priority: number }
    >;
    activeOnly.sort((a, b) => {
      if (a.status === 'LIVE' && b.status !== 'LIVE') return -1;
      if (a.status !== 'LIVE' && b.status === 'LIVE') return 1;
      const timeDiff = new Date(a.rawDate).getTime() - new Date(b.rawDate).getTime();
      if (Math.abs(timeDiff) > 60 * 60 * 1000) return timeDiff;
      return (a._priority ?? 5) - (b._priority ?? 5);
    });

    const clean: FootballMatch[] = activeOnly.slice(0, 60).map(({ _priority: _p, ...rest }) => rest);

    cachedSchedule = clean;
    cachedAt = Date.now();
    try {
      localStorage.setItem(SCHEDULE_CACHE_KEY, JSON.stringify({ ts: cachedAt, items: clean }));
    } catch {}
    return clean;
  },
};
