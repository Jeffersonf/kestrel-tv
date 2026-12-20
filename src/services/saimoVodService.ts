import type { ChannelSource } from '../types';

export const SAIMO_VOD_BASE_URL = 'https://filmes-saimo.pages.dev/';

export interface SaimoVodMovie {
  id: string;
  title: string;
  letter: string;
  versions: Record<string, ChannelSource[]>;
}

export interface SaimoVodSeriesSummary {
  id: string;
  title: string;
  year: string;
  letter: string;
  chunk: number;
  episodeCount: number;
}

export interface SaimoVodEpisode {
  season: number;
  episode: number;
  version: string;
  sources: ChannelSource[];
}

export interface SaimoVodSearchEntry {
  title: string;
  type: 'movie' | 'series';
  letter: string;
  year: string;
}

export interface SaimoVodNovidadeItem {
  title: string;
  type: 'movie' | 'series';
  year: string;
  posterUrl: string;
  letter: string;
  roundDate: string;
  note?: string;
}

const DEAD_VOD_HOSTS = new Set<string>([
  'desativado.invalid',
  'up.kiwi',
  'hubby.cx',
  'corruptx.org',
  'tvonhdbr.com',
]);

let cachedBases: Record<number, string> | null = null;
let cachedBusca: SaimoVodSearchEntry[] | null = null;
let cachedNovidades: SaimoVodNovidadeItem[] | null = null;
const cachedMoviesByLetter = new Map<string, SaimoVodMovie[]>();
const cachedSeriesByLetter = new Map<string, SaimoVodSeriesSummary[]>();
const cachedSeriesChunkText = new Map<string, string>();

function isDeadVodUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    for (const d of DEAD_VOD_HOSTS) {
      if (host === d || host.endsWith(`.${d}`)) return true;
    }
    return false;
  } catch {
    return true;
  }
}

function scoreVodUrl(url: string): number {
  if (isDeadVodUrl(url)) return -100;
  const lower = url.toLowerCase();
  if (lower.startsWith('https://')) return 100;
  if (lower.includes('dbonline')) return 60;
  return 40;
}

export function inferVodLetter(title: string): string {
  const first = title
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .charAt(0)
    .toUpperCase();
  return /^[A-Z]$/.test(first) ? first : '#';
}

export function parseIndiceText(text: string): Record<number, string> {
  const bases: Record<number, string> = {};
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (!line.startsWith('base:')) continue;
    const parts = line.slice(5).trim().split(/\s+/);
    if (parts.length >= 2) {
      const id = Number(parts[0]);
      if (!Number.isNaN(id)) {
        bases[id] = parts.slice(1).join(' ');
      }
    }
  }
  return bases;
}

export function resolveVodToken(token: string, bases: Record<number, string>): string {
  const clean = token.trim();
  if (!clean) return '';
  if (clean.startsWith('http://') || clean.startsWith('https://')) {
    return clean;
  }
  const colonIdx = clean.indexOf(':');
  if (colonIdx <= 0) return '';
  const baseId = Number(clean.slice(0, colonIdx));
  const streamPart = clean.slice(colonIdx + 1).trim();
  const base = bases[baseId];
  if (!base || !streamPart) return '';
  return streamPart.includes('.') ? `${base}${streamPart}` : `${base}${streamPart}.mp4`;
}

function buildRankedVodSources(rawTokens: string[], bases: Record<number, string>): ChannelSource[] {
  const seen = new Set<string>();
  const resolved: string[] = [];

  for (const tok of rawTokens) {
    const url = resolveVodToken(tok, bases);
    if (!url || !url.toLowerCase().startsWith('https://') || isDeadVodUrl(url) || seen.has(url)) {
      continue;
    }
    seen.add(url);
    resolved.push(url);
  }

  resolved.sort((a, b) => scoreVodUrl(b) - scoreVodUrl(a));

  return resolved.map((url, idx) => ({
    url,
    name: `Servidor HTTPS ${idx + 1}`,
  }));
}

export function parseMoviesText(
  text: string,
  letter: string,
  bases: Record<number, string>
): SaimoVodMovie[] {
  const items: SaimoVodMovie[] = [];

  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split('\t');
    if (parts.length < 2 || !parts[0].trim()) continue;

    const title = parts[0].trim();
    const versions: Record<string, ChannelSource[]> = {};

    for (const token of parts.slice(1)) {
      const eqIdx = token.indexOf('=');
      if (eqIdx <= 0) continue;
      const version = token.slice(0, eqIdx).trim();
      const rawUrls = token.slice(eqIdx + 1).split(',').filter(Boolean);
      const sources = buildRankedVodSources(rawUrls, bases);
      if (sources.length > 0) {
        versions[version] = sources;
      }
    }

    if (Object.keys(versions).length > 0) {
      items.push({
        id: `saimo_m_${letter}_${encodeURIComponent(title)}`,
        title,
        letter,
        versions,
      });
    }
  }

  return items;
}

export function parseSeriesIndexText(text: string, letter: string): SaimoVodSeriesSummary[] {
  const items: SaimoVodSeriesSummary[] = [];

  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split('\t');
    if (parts.length < 3 || !parts[0].trim()) continue;

    const title = parts[0].trim();
    const year = (parts[1] || '').trim();
    const chunk = Number(parts[2]);
    const episodeCount = Number(parts[3] || 0);

    if (!Number.isNaN(chunk)) {
      items.push({
        id: `saimo_s_${letter}_${chunk}_${encodeURIComponent(title)}`,
        title,
        year,
        letter,
        chunk,
        episodeCount: Number.isNaN(episodeCount) ? 0 : episodeCount,
      });
    }
  }

  return items;
}

export function parseSeriesChunkEpisodes(
  text: string,
  targetTitle: string,
  bases: Record<number, string>
): SaimoVodEpisode[] {
  const normalizedTarget = targetTitle.trim().toLowerCase();
  const episodes: SaimoVodEpisode[] = [];
  let capturing = false;

  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith('@')) {
      const headerTitle = line.slice(1).split('\t')[0].trim().toLowerCase();
      if (headerTitle === normalizedTarget) {
        capturing = true;
      } else if (capturing) {
        break;
      }
      continue;
    }

    if (!capturing) continue;
    const parts = line.split('\t');
    if (parts.length < 4) continue;

    const season = Number(parts[0]);
    const episode = Number(parts[1]);
    const version = parts[2].trim() || 'dub';
    const sources = buildRankedVodSources(parts[3].split(',').filter(Boolean), bases);

    if (!Number.isNaN(season) && !Number.isNaN(episode) && sources.length > 0) {
      episodes.push({ season, episode, version, sources });
    }
  }

  return episodes;
}

export function parseBuscaText(text: string): SaimoVodSearchEntry[] {
  const entries: SaimoVodSearchEntry[] = [];
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split('\t');
    if (parts.length < 3 || !parts[0].trim()) continue;
    entries.push({
      title: parts[0].trim(),
      type: parts[1].trim() === 's' ? 'series' : 'movie',
      letter: parts[2].trim() || inferVodLetter(parts[0]),
      year: (parts[3] || '').trim(),
    });
  }
  return entries;
}

export function parseNovidadesJson(data: unknown): SaimoVodNovidadeItem[] {
  if (!data || typeof data !== 'object') return [];
  const obj = data as {
    capa?: string;
    rodadas?: Array<{
      em?: string;
      adicionados?: Array<{ t?: string; tp?: string; ano?: string; capa?: string }>;
      atualizados?: Array<{
        t?: string;
        tp?: string;
        ano?: string;
        capa?: string;
        de?: number;
        para?: number;
      }>;
    }>;
  };

  const posterBase = obj.capa || 'https://image.tmdb.org/t/p/w342';
  const items: SaimoVodNovidadeItem[] = [];
  const seen = new Set<string>();

  for (const rodada of obj.rodadas || []) {
    const roundDate = rodada.em || '';
    const pushItem = (
      entry: { t?: string; tp?: string; ano?: string; capa?: string },
      note?: string
    ) => {
      const title = entry.t?.trim();
      if (!title) return;
      const type: 'movie' | 'series' = entry.tp === 's' ? 'series' : 'movie';
      const key = `${type}::${title.toLowerCase()}`;
      if (seen.has(key)) return;
      seen.add(key);
      items.push({
        title,
        type,
        year: entry.ano?.trim() || '',
        posterUrl: entry.capa ? `${posterBase}${entry.capa}` : '',
        letter: inferVodLetter(title),
        roundDate,
        note,
      });
    };

    for (const add of rodada.adicionados || []) {
      pushItem(add, 'Novo');
    }
    for (const upd of rodada.atualizados || []) {
      const note =
        upd.de !== undefined && upd.para !== undefined ? `Eps ${upd.de}→${upd.para}` : 'Atualizado';
      pushItem(upd, note);
    }

    if (items.length >= 60) break;
  }

  return items;
}

async function fetchSaimoText(path: string, timeoutMs = 12_000): Promise<string> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${SAIMO_VOD_BASE_URL}${path}`, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ao carregar ${path}`);
    }
    return await res.text();
  } finally {
    globalThis.clearTimeout(timer);
  }
}

export const saimoVodService = {
  clearCache(): void {
    cachedBases = null;
    cachedBusca = null;
    cachedNovidades = null;
    cachedMoviesByLetter.clear();
    cachedSeriesByLetter.clear();
    cachedSeriesChunkText.clear();
  },

  async ensureBases(): Promise<Record<number, string>> {
    if (cachedBases) return cachedBases;
    const text = await fetchSaimoText('indice.txt');
    cachedBases = parseIndiceText(text);
    return cachedBases;
  },

  async getNovidades(): Promise<SaimoVodNovidadeItem[]> {
    if (cachedNovidades) return cachedNovidades;
    const text = await fetchSaimoText('novidades.json');
    cachedNovidades = parseNovidadesJson(JSON.parse(text));
    return cachedNovidades;
  },

  async searchVod(query: string): Promise<SaimoVodSearchEntry[]> {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    if (!cachedBusca) {
      const text = await fetchSaimoText('busca.txt');
      cachedBusca = parseBuscaText(text);
    }
    return cachedBusca.filter((item) => item.title.toLowerCase().includes(q)).slice(0, 80);
  },

  async getMoviesByLetter(letter: string): Promise<SaimoVodMovie[]> {
    const key = letter.toUpperCase();
    const cached = cachedMoviesByLetter.get(key);
    if (cached) return cached;

    const bases = await this.ensureBases();
    const encoded = key === '#' ? '%23' : key;
    const text = await fetchSaimoText(`filmes-${encoded}.txt`);
    const parsed = parseMoviesText(text, key, bases);
    cachedMoviesByLetter.set(key, parsed);
    return parsed;
  },

  async getSeriesByLetter(letter: string): Promise<SaimoVodSeriesSummary[]> {
    const key = letter.toUpperCase();
    const cached = cachedSeriesByLetter.get(key);
    if (cached) return cached;

    const encoded = key === '#' ? '%23' : key;
    const text = await fetchSaimoText(`series-${encoded}.txt`);
    const parsed = parseSeriesIndexText(text, key);
    cachedSeriesByLetter.set(key, parsed);
    return parsed;
  },

  async getSeriesEpisodes(
    letter: string,
    chunk: number,
    title: string
  ): Promise<SaimoVodEpisode[]> {
    const key = letter.toUpperCase();
    const chunkKey = `${key}_${chunk}`;
    let text = cachedSeriesChunkText.get(chunkKey);
    if (!text) {
      const encoded = key === '#' ? '%23' : key;
      text = await fetchSaimoText(`series-${encoded}-${chunk}.txt`);
      cachedSeriesChunkText.set(chunkKey, text);
    }
    const bases = await this.ensureBases();
    return parseSeriesChunkEpisodes(text, title, bases);
  },
};
