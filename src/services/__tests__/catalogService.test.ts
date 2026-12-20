import { describe, it, expect } from 'vitest';
import {
  VERIFIED_UNIFIED_SOURCES,
  parseCatalogText,
  mergeChannelCatalogs,
  isAdultText,
} from '../catalogService';

describe('catalogService unified sources', () => {
  it('blocks all +18/adult channels and drops HTTP-only streams', () => {
    const sampleM3u = `#EXTM3U
#EXTINF:-1 group-title="Adultos +18",Sexy Hot
https://cdn.example.com/sexy.m3u8
#EXTINF:-1 group-title="TV Aberta",Canal HTTP
http://legacy.example.com/live.m3u8
#EXTINF:-1 group-title="TV Aberta",SBT HD
https://aovivo.maissbt.com/indexMobile.m3u8`;

    const parsed = parseCatalogText(sampleM3u, { hasCustomProxy: false });
    expect(parsed).toHaveLength(1);
    expect(parsed[0].name).toBe('SBT HD');
    expect(isAdultText('Canal XXX 18+')).toBe(true);
  });

  it('unifies multiple verified sources merging backup HTTPS streams into the same channel', () => {
    const saimo = parseCatalogText(
      `canal: SBT
categoria: TV Aberta
fonte: https://live.lixe.net/hls/g3/SBT/index.m3u8`,
      { hasCustomProxy: false }
    );
    const iptvOrg = parseCatalogText(
      `#EXTM3U
#EXTINF:-1 group-title="General",SBT HD
https://aovivo.maissbt.com/indexMobile.m3u8
#EXTINF:-1 group-title="News",Canal Extra
https://cdn.example.com/extra.m3u8`,
      { hasCustomProxy: false }
    );

    const unified = mergeChannelCatalogs([saimo, iptvOrg], false);
    expect(unified).toHaveLength(2);
    expect(unified[0].name).toBe('SBT');
    expect(unified[0].sources).toHaveLength(2);
    // maissbt.com (score 100) deve vir antes de live.lixe.net (score 80)
    expect(unified[0].sources[0].url).toBe('https://aovivo.maissbt.com/indexMobile.m3u8');
    expect(unified[1].name).toBe('Canal Extra');
  });

  it('includes only verified working HTTPS+CORS non-adult sources', () => {
    expect(VERIFIED_UNIFIED_SOURCES.length).toBeGreaterThanOrEqual(4);
    for (const src of VERIFIED_UNIFIED_SOURCES) {
      expect(src.url.startsWith('https://')).toBe(true);
      expect(src.url).not.toMatch(/adult|xxx|nsfw|brazuka|notfakelucas|ramys|stream-net-lab/i);
    }
  });
});
