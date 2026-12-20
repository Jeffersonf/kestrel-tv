import { describe, it, expect } from 'vitest';
import type { Channel } from '../../types';
import {
  OPENING_CHANNEL_ID,
  SOROCABA_CHANNEL_ID,
  prioritizeMainChannels,
  findOpeningChannel,
} from '../channelPriority';

function makeChannel(id: string, name: string, url: string): Channel {
  return {
    id,
    name,
    category: 'TV Aberta',
    logo: '',
    sources: [{ url }],
  };
}

describe('channelPriority', () => {
  it('places Globo SP first, Globo TV Tem Sorocaba second, and main Brazilian channels right behind', () => {
    const raw: Channel[] = [
      makeChannel('1', 'AgroMais', 'https://cdn.test/agro.m3u8'),
      makeChannel('2', 'ESPN', 'https://cdn.test/espn.m3u8'),
      makeChannel('3', 'Band', 'https://cdn.test/band.m3u8'),
      makeChannel('4', 'SBT', 'https://cdn.test/sbt.m3u8'),
      makeChannel('5', 'Globo SP', 'https://live.lixe.net/hls/g3/GLOBO%20SP%20UHD%20TV/index.m3u8'),
      makeChannel('6', 'Record', 'https://cdn.test/record.m3u8'),
      makeChannel('7', 'CNN Brasil', 'https://cdn.test/cnn.m3u8'),
      makeChannel('8', 'Globo TV Tem Sorocaba', 'https://live.lixe.net/hls/g3/Globo%20Sorocaba%20TV/index.m3u8'),
    ];

    const sorted = prioritizeMainChannels(raw);
    expect(sorted.map((c) => c.name)).toEqual([
      'Globo SP',
      'Globo TV Tem Sorocaba',
      'SBT',
      'Record',
      'Band',
      'CNN Brasil',
      'ESPN',
      'AgroMais',
    ]);
    expect(sorted[0].id).toBe(OPENING_CHANNEL_ID);
    expect(sorted[0].number).toBe(1);
    expect(sorted[1].id).toBe(SOROCABA_CHANNEL_ID);
    expect(sorted[1].number).toBe(2);
    expect(sorted[0].logo).toContain('tv-logo/tv-logos/main/countries/brazil/globo-br.png');
    expect(sorted[1].logo).toContain('globo-br.png');
    expect(sorted[2].logo).toContain('sbt-br.png');
    expect(sorted[3].logo).toContain('record-br.png');
    expect(sorted[4].logo).toContain('band-br.png');
    expect(sorted[5].logo).toContain('cnn-brasil-br.png');
    expect(sorted[6].logo).toContain('espn-us.png');
    expect(findOpeningChannel(sorted)?.id).toBe(OPENING_CHANNEL_ID);
  });

  it('injects Globo SP (#1) and Globo TV Tem Sorocaba (#2) when absent from fallback catalog', () => {
    const raw: Channel[] = [
      makeChannel('1', 'Canal Local', 'https://cdn.test/local.m3u8'),
      makeChannel('2', 'SBT', 'https://cdn.test/sbt.m3u8'),
    ];

    const sorted = prioritizeMainChannels(raw);
    expect(sorted[0].id).toBe(OPENING_CHANNEL_ID);
    expect(sorted[0].name).toBe('Globo SP');
    expect(sorted[1].id).toBe(SOROCABA_CHANNEL_ID);
    expect(sorted[1].name).toBe('Globo TV Tem Sorocaba');
    expect(sorted[2].name).toBe('SBT');
    expect(sorted[3].name).toBe('Canal Local');
  });
});
