import { describe, it, expect } from 'vitest';
import {
  parsePrivatePlaylist,
  decompressIfGzip,
  mergePrivateChannelLists,
} from '../privateCatalogService';

async function gzipString(input: string): Promise<Uint8Array> {
  const bytes = new TextEncoder().encode(input);
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

describe('privateCatalogService', () => {
  it('parses M3U preserving +18 adult channels and HTTP proxy metadata', () => {
    const sampleM3u = `#EXTM3U
#EXTINF:-1 tvg-logo="https://img.test/a.png" group-title="Adultos +18",Sexy Hot HD
https://stream.example.com/live/sexyhot.m3u8
#EXTINF:-1 group-title="Esportes",Canal HTTP
#EXTVLCOPT:http-user-agent=VLC/3.0
http://198.51.100.10:8080/live/sport.m3u8
#EXTINF:-1 group-title="Esportes",Canal Morto
https://desativado.invalid/dead.m3u8`;

    const channels = parsePrivatePlaylist(sampleM3u, {
      isHttpsPage: true,
      hasCustomProxy: false,
    });

    expect(channels).toHaveLength(2);
    expect(channels[0].name).toBe('Sexy Hot HD');
    expect(channels[0].category).toBe('Adultos +18');
    expect(channels[0].requiresProxy).toBe(false);

    expect(channels[1].name).toBe('Canal HTTP');
    expect(channels[1].sources[0].agent).toBe('VLC/3.0');
    expect(channels[1].requiresProxy).toBe(true);
  });

  it('parses Saimo catalogo.txt without filtering adult categories', () => {
    const sampleTxt = `canal: Playboy TV
categoria: Adultos
logo: https://img.test/p.png
fonte: https://cdn.example.com/playboy.m3u8
qualidade: HD

canal: Globo SP
categoria: TV Aberta
fonte: http://legacy.example.com/globo.m3u8
fonte: https://cdn.example.com/globo.m3u8`;

    const channels = parsePrivatePlaylist(sampleTxt, {
      isHttpsPage: true,
      hasCustomProxy: false,
    });

    expect(channels).toHaveLength(2);
    expect(channels[0].name).toBe('Playboy TV');
    expect(channels[1].sources[0].url).toBe('https://cdn.example.com/globo.m3u8');
    expect(channels[1].requiresProxy).toBe(false);
  });

  it('decompresses gzipped .m3u8.gz payloads natively', async () => {
    const raw = `#EXTM3U\n#EXTINF:-1 group-title="Brasil",Band News\nhttps://stream.example.com/band.m3u8\n`;
    const compressed = await gzipString(raw);

    const text = await decompressIfGzip(compressed, 'https://example.com/Canais.m3u8.gz');
    expect(text).toContain('Band News');

    const channels = parsePrivatePlaylist(text, { isHttpsPage: true, hasCustomProxy: false });
    expect(channels).toHaveLength(1);
    expect(channels[0].name).toBe('Band News');
  });

  it('merges duplicate channels across multiple sources keeping HTTPS first', () => {
    const listA = parsePrivatePlaylist(
      '#EXTM3U\n#EXTINF:-1 group-title="TV Aberta",Globo SP\nhttp://legacy.example.com/globo.m3u8',
      { isHttpsPage: true, hasCustomProxy: false }
    );
    const listB = parsePrivatePlaylist(
      '#EXTM3U\n#EXTINF:-1 tvg-logo="https://img.test/g.png" group-title="Abertos",Globo SP\nhttps://cdn.example.com/globo.m3u8\n#EXTINF:-1 group-title="Esportes",ESPN\nhttps://cdn.example.com/espn.m3u8',
      { isHttpsPage: true, hasCustomProxy: false }
    );

    const merged = mergePrivateChannelLists([listA, listB], {
      isHttpsPage: true,
      hasCustomProxy: false,
    });

    expect(merged).toHaveLength(2);
    expect(merged[0].name).toBe('Globo SP');
    expect(merged[0].logo).toBe('https://img.test/g.png');
    expect(merged[0].sources).toHaveLength(2);
    expect(merged[0].sources[0].url).toBe('https://cdn.example.com/globo.m3u8');
    expect(merged[0].requiresProxy).toBe(false);
    expect(merged[1].number).toBe(2);
  });
});
