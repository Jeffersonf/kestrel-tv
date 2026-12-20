import type { Channel, ChannelSource } from '../types';
import { scoreSource } from './catalogService';
import { storageService } from './storageService';
import { proxyService } from './proxyService';

export interface PrivateChannel extends Channel {
  requiresProxy?: boolean;
}

export interface PrivatePlaylistResult {
  url: string;
  channels: PrivateChannel[];
  totalSources: number;
  proxyNeededCount: number;
  loadedAt: number;
}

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

const privateCache = new Map<string, PrivatePlaylistResult>();

function matchesDeadHost(urlStr: string): boolean {
  try {
    const host = new URL(urlStr).hostname.toLowerCase();
    for (const dead of DEAD_HOSTS) {
      if (host === dead || host.endsWith(`.${dead}`)) return true;
    }
    return false;
  } catch {
    return true;
  }
}

function isValidPrivateSource(
  src: ChannelSource & { clearKey?: string },
  hasCustomProxy: boolean
): boolean {
  const raw = (src.url || '').trim();
  const lower = raw.toLowerCase();
  if (!lower.startsWith('https://')) return false;
  if (src.clearKey || lower.includes('.mpd')) return false;
  if (matchesDeadHost(raw)) return false;
  if (!hasCustomProxy && (src.referer || src.agent)) return false;
  return true;
}

function sourceNeedsProxy(src: ChannelSource, isHttpsPage: boolean, hasCustomProxy: boolean): boolean {
  if (hasCustomProxy) return false;
  if (src.referer || src.agent) return true;
  if (isHttpsPage && src.url.toLowerCase().startsWith('http://')) return true;
  return false;
}

export interface ParsePrivateOptions {
  isHttpsPage?: boolean;
  hasCustomProxy?: boolean;
}

function getRuntimeContext(options?: ParsePrivateOptions): {
  isHttpsPage: boolean;
  hasCustomProxy: boolean;
} {
  const hasCustomProxy =
    options?.hasCustomProxy !== undefined
      ? options.hasCustomProxy
      : (() => {
          const settings = storageService.getSettings();
          return Boolean(settings.useProxy && settings.proxyUrl?.trim());
        })();
  const isHttpsPage =
    options?.isHttpsPage ??
    (typeof window !== 'undefined' && window.location.protocol === 'https:');
  return { isHttpsPage, hasCustomProxy };
}

function finalizePrivateChannels(
  rawList: Channel[],
  options?: ParsePrivateOptions
): PrivateChannel[] {
  const { isHttpsPage, hasCustomProxy } = getRuntimeContext(options);
  const result: PrivateChannel[] = [];

  for (const ch of rawList) {
    const seen = new Set<string>();
    const valid: ChannelSource[] = [];

    for (const s of ch.sources) {
      if (!isValidPrivateSource(s, hasCustomProxy)) continue;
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

    if (valid.length === 0) continue;

    valid.sort((a, b) => scoreSource(b.url) - scoreSource(a.url));
    const hasDirectPlayable = valid.some((s) => !sourceNeedsProxy(s, isHttpsPage, hasCustomProxy));

    result.push({
      ...ch,
      number: result.length + 1,
      sources: valid,
      requiresProxy: !hasDirectPlayable,
    });
  }

  return result;
}

function parsePrivateM3u(text: string, options?: ParsePrivateOptions): PrivateChannel[] {
  const channels: Channel[] = [];
  const byKey = new Map<string, Channel>();
  let meta: { name: string; logo: string; category: string; referer?: string; agent?: string } | null =
    null;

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
        category: groupMatch?.[1]?.trim() || 'Geral',
      };
    } else if (line.startsWith('#EXTVLCOPT:') && meta) {
      const opt = line.slice('#EXTVLCOPT:'.length).trim();
      if (/^http-user-agent=/i.test(opt)) {
        meta.agent = opt.slice('http-user-agent='.length).trim();
      } else if (/^http-referrer=/i.test(opt)) {
        meta.referer = opt.slice('http-referrer='.length).trim();
      }
    } else if (line.startsWith('https://') && meta) {
      const key = `${meta.category.toLowerCase()}::${meta.name.toLowerCase()}`;
      let existing = byKey.get(key);
      if (!existing) {
        existing = {
          id: `priv_m3u_${channels.length + 1}`,
          name: meta.name,
          category: meta.category,
          logo: meta.logo,
          sources: [],
        };
        byKey.set(key, existing);
        channels.push(existing);
      }
      existing.sources.push({
        url: line,
        referer: meta.referer,
        agent: meta.agent,
      });
      meta = null;
    }
  }

  return finalizePrivateChannels(channels, options);
}

function parsePrivateCatalogTxt(text: string, options?: ParsePrivateOptions): PrivateChannel[] {
  const channels: Channel[] = [];
  let currentChannel: Partial<Channel> | null = null;
  let currentSource: (Partial<ChannelSource> & { clearKey?: string }) | null = null;

  const commitChannel = () => {
    if (!currentChannel?.name) return;
    if (currentSource?.url) {
      currentChannel.sources = currentChannel.sources || [];
      currentChannel.sources.push(currentSource as ChannelSource);
    }
    if (currentChannel.sources && currentChannel.sources.length > 0) {
      channels.push({
        id: `priv_txt_${channels.length + 1}_${encodeURIComponent(currentChannel.name.toLowerCase())}`,
        name: currentChannel.name,
        category: currentChannel.category || 'Variedades',
        logo: currentChannel.logo || '',
        sources: currentChannel.sources as ChannelSource[],
      });
    }
  };

  for (const rawLine of text.split('\n')) {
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
        category: 'Variedades',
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
  return finalizePrivateChannels(channels, options);
}

/**
 * Faz parsing de listas .m3u/.m3u8 ou catalogo.txt sem bloquear conteúdo +18.
 */
export function parsePrivatePlaylist(
  text: string,
  options?: ParsePrivateOptions
): PrivateChannel[] {
  const trimmed = text.replace(/^\uFEFF/, '').trimStart();
  if (trimmed.startsWith('#EXTM3U') || trimmed.includes('#EXTINF:')) {
    return parsePrivateM3u(trimmed, options);
  }
  return parsePrivateCatalogTxt(trimmed, options);
}

export async function decompressIfGzip(bytes: Uint8Array, urlHint = ''): Promise<string> {
  const hasGzipMagic = bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
  const looksGzip = hasGzipMagic || urlHint.toLowerCase().endsWith('.gz');

  if (!looksGzip || !hasGzipMagic) {
    return new TextDecoder('utf-8').decode(bytes);
  }

  if (typeof DecompressionStream === 'undefined') {
    throw new Error(
      'Este navegador não suporta descompressão .gz nativa (DecompressionStream). Atualize o navegador ou use uma lista .m3u/.m3u8.'
    );
  }

  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}

async function fetchRawBytes(url: string, timeoutMs = 12_000): Promise<Uint8Array> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`Servidor retornou HTTP ${res.status}`);
    }
    const buf = await res.arrayBuffer();
    return new Uint8Array(buf);
  } finally {
    globalThis.clearTimeout(timer);
  }
}

function normalizeChannelKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

/**
 * Unifica múltiplas listas privadas mesclando fontes de canais com mesmo nome.
 */
export function mergePrivateChannelLists(
  lists: PrivateChannel[][],
  options?: ParsePrivateOptions
): PrivateChannel[] {
  const { isHttpsPage, hasCustomProxy } = getRuntimeContext(options);
  const byKey = new Map<string, PrivateChannel>();
  const merged: PrivateChannel[] = [];

  for (const list of lists) {
    for (const ch of list) {
      const key = normalizeChannelKey(ch.name) || ch.id;
      const existing = byKey.get(key);
      if (!existing) {
        const clone: PrivateChannel = {
          ...ch,
          id: `priv_${merged.length + 1}_${key.slice(0, 32)}`,
          sources: [...ch.sources],
        };
        byKey.set(key, clone);
        merged.push(clone);
      } else {
        if (!existing.logo && ch.logo) existing.logo = ch.logo;
        const seenUrls = new Set(existing.sources.map((s) => s.url));
        for (const src of ch.sources) {
          if (!seenUrls.has(src.url)) {
            seenUrls.add(src.url);
            existing.sources.push(src);
          }
        }
      }
    }
  }

  return merged.map((ch, idx) => {
    ch.sources.sort((a, b) => scoreSource(b.url) - scoreSource(a.url));
    const hasDirect = ch.sources.some((s) => !sourceNeedsProxy(s, isHttpsPage, hasCustomProxy));
    return {
      ...ch,
      number: idx + 1,
      requiresProxy: !hasDirect,
    };
  });
}

export const privateCatalogService = {
  clearCache(): void {
    privateCache.clear();
  },

  async fetchPlaylist(url: string, forceRefresh = false): Promise<PrivatePlaylistResult> {
    const cleanUrl = url.trim();
    if (!cleanUrl) {
      throw new Error('URL da playlist inválida.');
    }

    if (!forceRefresh) {
      const cached = privateCache.get(cleanUrl);
      if (cached) return cached;
    }

    let bytes: Uint8Array;
    try {
      bytes = await fetchRawBytes(cleanUrl, 12_000);
    } catch (directErr) {
      const settings = storageService.getSettings();
      if (settings.useProxy && settings.proxyUrl?.trim()) {
        const proxied = proxyService.wrapStreamUrl(cleanUrl, settings.proxyUrl);
        bytes = await fetchRawBytes(proxied, 12_000);
      } else {
        const msg =
          directErr instanceof Error ? directErr.message : 'Falha de rede ou bloqueio CORS.';
        throw new Error(`Não foi possível carregar a lista (${msg}).`);
      }
    }

    const text = await decompressIfGzip(bytes, cleanUrl);
    const channels = parsePrivatePlaylist(text);
    const result: PrivatePlaylistResult = {
      url: cleanUrl,
      channels,
      totalSources: channels.reduce((sum, ch) => sum + ch.sources.length, 0),
      proxyNeededCount: channels.filter((ch) => ch.requiresProxy).length,
      loadedAt: Date.now(),
    };

    privateCache.set(cleanUrl, result);
    return result;
  },

  async fetchMergedPlaylists(
    urls: string[],
    options?: {
      forceRefresh?: boolean;
      onProgress?: (channels: PrivateChannel[], completed: number, total: number) => void;
    }
  ): Promise<PrivateChannel[]> {
    const cleanUrls = urls.map((u) => u.trim()).filter(Boolean);
    if (cleanUrls.length === 0) return [];

    const resultsByIdx: (PrivateChannel[] | null)[] = cleanUrls.map(() => null);
    let completed = 0;

    await Promise.all(
      cleanUrls.map(async (url, idx) => {
        try {
          const res = await this.fetchPlaylist(url, options?.forceRefresh ?? false);
          resultsByIdx[idx] = res.channels;
        } catch {
          resultsByIdx[idx] = [];
        } finally {
          completed += 1;
          if (options?.onProgress) {
            const loadedLists = resultsByIdx.filter(
              (item): item is PrivateChannel[] => item !== null && item.length > 0
            );
            options.onProgress(mergePrivateChannelLists(loadedLists), completed, cleanUrls.length);
          }
        }
      })
    );

    const finalLists = resultsByIdx.filter(
      (item): item is PrivateChannel[] => item !== null && item.length > 0
    );
    return mergePrivateChannelLists(finalLists);
  },
};
