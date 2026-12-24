import type { Channel } from '../types';

export const MAIN_CATEGORY = 'Principais';
export const ALL_CATEGORY = 'Todos';
export const FAVORITES_CATEGORY = 'Favoritos';
export const RECENT_CATEGORY = 'Recentes';

const MAIN_COUNT = 24;

const CATEGORY_ORDER = [
  'TV Aberta',
  'Esportes',
  'Filmes e Séries',
  'Notícias',
  'Infantil',
  'Músicas',
  'Documentários',
  'Variedades',
];

export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function listCategories(channels: Channel[]): string[] {
  const counts = new Map<string, number>();
  for (const ch of channels) counts.set(ch.category, (counts.get(ch.category) || 0) + 1);
  const rank = (name: string) => {
    const i = CATEGORY_ORDER.indexOf(name);
    return i === -1 ? CATEGORY_ORDER.length : i;
  };
  const sorted = Array.from(counts.keys()).sort(
    (a, b) => rank(a) - rank(b) || (counts.get(b) || 0) - (counts.get(a) || 0)
  );
  return [MAIN_CATEGORY, FAVORITES_CATEGORY, RECENT_CATEGORY, ALL_CATEGORY, ...sorted];
}

export function searchChannels(channels: Channel[], query: string): Channel[] {
  const q = normalizeText(query);
  if (!q) return channels;
  return channels.filter(
    (c, idx) =>
      normalizeText(c.name).includes(q) ||
      normalizeText(c.category).includes(q) ||
      String(c.number || idx + 1) === q
  );
}

export function channelsOf(
  category: string,
  channels: Channel[],
  favorites: string[],
  recentIds: string[]
): Channel[] {
  if (category === MAIN_CATEGORY) return channels.slice(0, MAIN_COUNT);
  if (category === ALL_CATEGORY) return channels;
  if (category === FAVORITES_CATEGORY) {
    const set = new Set(favorites);
    return channels.filter((c) => set.has(c.id));
  }
  if (category === RECENT_CATEGORY) {
    const byId = new Map(channels.map((c) => [c.id, c]));
    return recentIds.map((id) => byId.get(id)).filter((c): c is Channel => Boolean(c));
  }
  return channels.filter((c) => c.category === category);
}
