import type { Channel, ChannelSource } from '../types';
import { storageService } from './storageService';
import { FALLBACK_CHANNELS } from './fallbackChannels';

let cachedChannels: Channel[] | null = null;

/**
 * Fontes secundárias verificadas (HTTPS + CORS) unificadas automaticamente ao catálogo principal
 * para ampliar a redundância de streams e garantir fallback quando uma fonte cair.
 * Fontes offline, somente HTTP ou bloqueadas por CORS foram removidas.
 */
export const VERIFIED_UNIFIED_SOURCES: Array<{ name: string; url: string; defaultCategory?: string }> = [
  {
    name: 'iptv-org BR',
    url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/br.m3u',
  },
  {
    name: 'Pluto TV BR',
    url: 'https://raw.githubusercontent.com/Llorchico/Pluto/main/pluto_br.m3u',
    defaultCategory: 'Pluto TV',
  },
  {
    name: 'FreeLiveSports',
    url: 'https://raw.githubusercontent.com/Llorchico/FreeLiveSports/main/freelivesports.m3u',
    defaultCategory: 'Esportes',
  },
  {
    name: 'iptv-com BR',
    url: 'https://raw.githubusercontent.com/iptv-com/iptv/main/lists/brazil.m3u',
  },
  {
    name: 'Free-TV BR',
    url: 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlists/playlist_brazil.m3u8',
  },
];

// Domínios sabidamente mortos/offline (404, SSL expirado ou desativados)
const DEAD_HOSTS = new Set<string>([
  'desativado.invalid',
  's25-cloudfront-net.lat',
  's23-cloudfront-net.lat',
  'cdn10embed.xyz',
  'corruptx.org',
  'hubby.cx',
  'up.kiwi',
  'tvonhdbr.com',
  'aws.s13-s1001604.lat',
  '16-5-0-235.sslip.io',
]);

const flaggedHosts = new Set<string>();

async function loadDisabledHosts(): Promise<void> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const res = await fetch('https://saimo-tv.pages.dev/fontes-desativadas.json', {
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.desativados)) {
        for (const h of data.desativados) {
          if (typeof h === 'string') flaggedHosts.add(h.trim().toLowerCase());
        }
      }
    }
  } catch {
    // Falha silenciosa
  }
}

function matchesHostList(urlStr: string, list: Set<string>): boolean {
  if (!urlStr) return true;
  try {
    const host = new URL(urlStr).hostname.toLowerCase();
    for (const d of list) {
      if (host === d || host.endsWith(`.${d}`)) return true;
    }
    return false;
  } catch {
    return true;
  }
}

export function isAdultText(text: string): boolean {
  return /adulto|\+18|18\+|xxx|nsfw|porn|sexo|sexy hot|playboy|venus|sextreme|hustler|red light|brasileirinhas|penthouse|21 sexture|erotic/i.test(
    text
  );
}

function isPlayableInCurrentContext(
  src: ChannelSource & { clearKey?: string },
  hasCustomProxy: boolean
): boolean {
  const raw = (src.url || '').trim();
  const lower = raw.toLowerCase();

  if (!lower.startsWith('https://')) return false;
  if (src.clearKey || lower.includes('.mpd')) return false;
  if (matchesHostList(raw, DEAD_HOSTS)) return false;

  if (!hasCustomProxy) {
    if (src.referer || src.agent) return false;
    if (lower.includes('mais.uol.com.br')) return false;
  }

  return true;
}

export function scoreSource(url: string): number {
  if (!url) return -100;
  if (matchesHostList(url, DEAD_HOSTS)) return -50;
  if (matchesHostList(url, flaggedHosts)) return -10;

  const u = url.toLowerCase();
  if (
    u.includes('amagi.tv') ||
    u.includes('maissbt.com') ||
    u.includes('ebc.com.br') ||
    u.includes('camara.gov.br')
  ) {
    return 100;
  }
  if (u.includes('multtv.tv.br') || u.includes('cloudfront.net') || u.includes('wurl.')) return 95;
  if (
    u.includes('sattvgo.com.br') ||
    u.includes('nxtv.com.br') ||
    u.includes('satlabscloud.com.br')
  ) {
    return 90;
  }
  if (
    u.includes('otteravision.com') ||
    u.includes('ottera.tv') ||
    u.includes('eitvplay.appmembers.com.br') ||
    u.includes('pluto.tv')
  ) {
    return 85;
  }
  if (u.includes('live.lixe.net')) return 80;
  if (u.startsWith('https://')) return 70;
  return 20;
}

function sortAndFilterSources(
  sources: (ChannelSource & { clearKey?: string })[],
  hasCustomProxy: boolean
): ChannelSource[] {
  const seen = new Set<string>();
  const valid: ChannelSource[] = [];

  for (const s of sources) {
    if (!isPlayableInCurrentContext(s, hasCustomProxy)) continue;
    const cleanUrl = s.url.trim();
    if (seen.has(cleanUrl)) continue;
    seen.add(cleanUrl);
    valid.push({
      url: cleanUrl,
      name: s.name,
      quality: s.quality,
      referer: s.referer,
      agent: s.agent,
    });
  }

  valid.sort((a, b) => scoreSource(b.url) - scoreSource(a.url));
  return valid;
}

function getHasCustomProxy(): boolean {
  try {
    const settings = storageService.getSettings();
    return Boolean(settings.useProxy && settings.proxyUrl?.trim());
  } catch {
    return false;
  }
}

export function normalizeChannelMergeKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(fhd|hd|uhd|4k|sd|h265|hevc|br|brasil)\b/g, '')
    .replace(/[^a-z0-9]+/g, '')
    .trim();
}

function parseM3uPlaylist(
  text: string,
  hasCustomProxy: boolean,
  defaultCategory = 'Variedades'
): Channel[] {
  const channels: Channel[] = [];
  const byName = new Map<string, Channel>();
  let meta: { name: string; logo: string; category: string } | null = null;

  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;

    if (line.startsWith('#EXTINF:')) {
      const logoMatch = line.match(/tvg-logo="([^"]*)"/i);
      const groupMatch = line.match(/group-title="([^"]*)"/i);
      const commaIdx = line.lastIndexOf(',');
      const name = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : 'Canal';
      meta = {
        name: name || 'Canal',
        logo: logoMatch ? logoMatch[1] : '',
        category: groupMatch?.[1]?.trim() || defaultCategory,
      };
    } else if (line.startsWith('https://') && meta) {
      if (isAdultText(`${meta.category} ${meta.name}`)) {
        meta = null;
        continue;
      }
      const key = normalizeChannelMergeKey(meta.name) || meta.name.toLowerCase();
      let existing = byName.get(key);
      if (!existing) {
        existing = {
          id: `m3u_${channels.length + 1}_${key.slice(0, 24)}`,
          name: meta.name,
          category: meta.category,
          logo: meta.logo,
          sources: [],
        };
        byName.set(key, existing);
        channels.push(existing);
      }
      existing.sources.push({ url: line });
      meta = null;
    }
  }

  return finalizeChannels(channels, hasCustomProxy);
}

export function parseCatalogText(
  text: string,
  options?: { hasCustomProxy?: boolean; defaultCategory?: string }
): Channel[] {
  const hasCustomProxy = options?.hasCustomProxy ?? getHasCustomProxy();
  const trimmed = text.replace(/^\uFEFF/, '').trimStart();

  if (trimmed.startsWith('#EXTM3U') || trimmed.includes('#EXTINF:')) {
    return parseM3uPlaylist(trimmed, hasCustomProxy, options?.defaultCategory);
  }

  const channels: Channel[] = [];
  let currentChannel: Partial<Channel> | null = null;
  let currentSource: (Partial<ChannelSource> & { clearKey?: string }) | null = null;

  const commitChannel = () => {
    if (!currentChannel?.name) return;
    if (currentSource?.url) {
      currentChannel.sources = currentChannel.sources || [];
      currentChannel.sources.push(currentSource as ChannelSource);
    }
    if (isAdultText(`${currentChannel.category || ''} ${currentChannel.name}`)) return;

    const cleanSources = sortAndFilterSources(
      (currentChannel.sources || []) as ChannelSource[],
      hasCustomProxy
    );
    if (cleanSources.length > 0) {
      channels.push({
        id: `ch_${channels.length + 1}_${encodeURIComponent(currentChannel.name.toLowerCase())}`,
        name: currentChannel.name,
        category: currentChannel.category || options?.defaultCategory || 'Variedades',
        logo: currentChannel.logo || '',
        sources: cleanSources,
      });
    }
  };

  for (const rawLine of trimmed.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const sepIndex = line.indexOf(':');
    if (sepIndex === -1) continue;

    const key = line.slice(0, sepIndex).trim().toLowerCase();
    const value = line.slice(sepIndex + 1).trim();

    if (key === 'canal') {
      commitChannel();
      currentChannel = {
        name: value,
        category: options?.defaultCategory || 'Variedades',
        logo: '',
        sources: [],
      };
      currentSource = null;
    } else if (!currentChannel) {
      continue;
    } else if (key === 'categoria') {
      currentChannel.category = value;
    } else if (key === 'logo') {
      currentChannel.logo = value;
    } else if (key === 'fonte') {
      if (currentSource?.url) {
        currentChannel.sources = currentChannel.sources || [];
        currentChannel.sources.push(currentSource as ChannelSource);
      }
      currentSource = { url: value };
    } else if (currentSource) {
      if (key === 'nome') currentSource.name = value;
      else if (key === 'qualidade') currentSource.quality = value;
      else if (key === 'referer') currentSource.referer = value;
      else if (key === 'agente') currentSource.agent = value;
      else if (key === 'chave') currentSource.clearKey = value;
    }
  }

  commitChannel();
  return finalizeChannels(channels, hasCustomProxy);
}

function finalizeChannels(rawList: Channel[], hasCustomProxy: boolean): Channel[] {
  const result: Channel[] = [];
  for (const ch of rawList) {
    if (isAdultText(`${ch.category} ${ch.name}`)) continue;
    const sources = sortAndFilterSources(ch.sources, hasCustomProxy);
    if (sources.length === 0) continue;
    result.push({
      ...ch,
      number: result.length + 1,
      sources,
    });
  }
  return result;
}

/**
 * Unifica múltiplas listas de canais em um catálogo único:
 * - Canais com mesmo nome mesclam todas as suas fontes HTTPS (garantindo redundância/failover).
 * - Filtra qualquer conteúdo +18 ou stream HTTP/morto.
 */
export function mergeChannelCatalogs(
  catalogs: Channel[][],
  hasCustomProxy = false
): Channel[] {
  const byKey = new Map<string, Channel>();
  const combined: Channel[] = [];

  for (const list of catalogs) {
    for (const ch of list) {
      if (isAdultText(`${ch.category} ${ch.name}`)) continue;
      const key = normalizeChannelMergeKey(ch.name) || ch.id;
      const existing = byKey.get(key);
      if (!existing) {
        const clone: Channel = {
          ...ch,
          sources: [...ch.sources],
        };
        byKey.set(key, clone);
        combined.push(clone);
      } else {
        if (!existing.logo && ch.logo) existing.logo = ch.logo;
        existing.sources.push(...ch.sources);
      }
    }
  }

  return finalizeChannels(combined, hasCustomProxy);
}

async function fetchTextWithTimeout(url: string, timeoutMs = 8_000): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, { signal: controller.signal });
    globalThis.clearTimeout(timer);
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

export const catalogService = {
  getFallbackChannels(): Channel[] {
    return finalizeChannels(FALLBACK_CHANNELS, false);
  },

  invalidateCache(): void {
    cachedChannels = null;
  },

  async fetchChannels(forceRefresh = false): Promise<Channel[]> {
    if (!forceRefresh && cachedChannels && cachedChannels.length > 0) {
      return cachedChannels;
    }

    loadDisabledHosts().catch(() => {});

    const { channelCatalogUrl } = storageService.getSettings();
    const hasCustomProxy = getHasCustomProxy();
    const isDefaultUnified =
      !channelCatalogUrl?.trim() || channelCatalogUrl.includes('canais-saimo.pages.dev');

    // Se usuário colocou uma URL totalmente customizada em Ajustes, respeita essa URL
    if (!isDefaultUnified && channelCatalogUrl?.trim()) {
      const customText = await fetchTextWithTimeout(channelCatalogUrl.trim(), 9_000);
      if (customText) {
        const parsed = parseCatalogText(customText, { hasCustomProxy });
        if (parsed.length > 0) {
          cachedChannels = parsed;
          return parsed;
        }
      }
    }

    // Modo padrão unificado: busca Saimo + todas as fontes verificadas (HTTPS+CORS) em paralelo
    const primaryUrl = channelCatalogUrl?.trim() || 'https://canais-saimo.pages.dev/catalogo.txt';

    const [primaryText, ...extraTexts] = await Promise.all([
      fetchTextWithTimeout(primaryUrl, 8_000),
      ...VERIFIED_UNIFIED_SOURCES.map((src) => fetchTextWithTimeout(src.url, 8_000)),
    ]);

    const catalogsToMerge: Channel[][] = [];

    if (primaryText) {
      const parsedPrimary = parseCatalogText(primaryText, { hasCustomProxy });
      if (parsedPrimary.length > 0) {
        catalogsToMerge.push(parsedPrimary);
        try {
          localStorage.setItem('kestrel_cached_catalogo_v6', primaryText);
        } catch {}
      }
    }

    // Fallback da base primária (cópia local ou cache do navegador) caso o Saimo oscile
    if (catalogsToMerge.length === 0) {
      const localText = await fetchTextWithTimeout('./data/catalogo.txt', 5_000);
      if (localText) {
        const parsedLocal = parseCatalogText(localText, { hasCustomProxy });
        if (parsedLocal.length > 0) catalogsToMerge.push(parsedLocal);
      }
    }
    if (catalogsToMerge.length === 0) {
      try {
        const saved = localStorage.getItem('kestrel_cached_catalogo_v6');
        if (saved) {
          const parsedSaved = parseCatalogText(saved, { hasCustomProxy });
          if (parsedSaved.length > 0) catalogsToMerge.push(parsedSaved);
        }
      } catch {}
    }

    // Adiciona todas as fontes secundárias verificadas que responderam
    extraTexts.forEach((text, idx) => {
      if (!text) return;
      const meta = VERIFIED_UNIFIED_SOURCES[idx];
      const parsed = parseCatalogText(text, {
        hasCustomProxy,
        defaultCategory: meta.defaultCategory,
      });
      if (parsed.length > 0) {
        catalogsToMerge.push(parsed);
      }
    });

    // Inclui também canais abertos/FAST verificados do fallback embutido como garantia extra
    catalogsToMerge.push(FALLBACK_CHANNELS);

    const unified = mergeChannelCatalogs(catalogsToMerge, hasCustomProxy);
    cachedChannels = unified;
    return unified;
  },
};
