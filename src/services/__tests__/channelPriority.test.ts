import { describe, it, expect } from 'vitest';
import type { Channel } from '../../types';
import {
  OPENING_CHANNEL_ID,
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
  it('places Globo TV Tem Sorocaba first and main Brazilian channels right behind it', () => {
    const raw: Channel[] = [
      makeChannel('1', 'AgroMais', 'https://cdn.test/agro.m3u8'),
      makeChannel('2', 'ESPN', 'https://cdn.test/espn.m3u8'),
      makeChannel('3', 'Band', 'https://cdn.test/band.m3u8'),
      makeChannel('4', 'SBT', 'https://cdn.test/sbt.m3u8'),
      makeChannel('5', 'Globo TV Tem Sorocaba', 'https://live.lixe.net/hls/g3/Globo%20Sorocaba%20TV/index.m3u8'),
      makeChannel('6', 'Record', 'https://cdn.test/record.m3u8'),
      makeChannel('7', 'Globo SP', 'https://cdn.test/globosp.m3u8'),
      makeChannel('8', 'CNN Brasil', 'https://cdn.test/cnn.m3u8'),
    ];

    const sorted = prioritizeMainChannels(raw);
    expect(sorted.map((c) => c.name)).toEqual([
      'Globo TV Tem Sorocaba',
      'Globo SP',
      'SBT',
      'Record',
      'Band',
      'CNN Brasil',
      'ESPN',
      'AgroMais',
    ]);
    expect(sorted[0].id).toBe(OPENING_CHANNEL_ID);
    expect(sorted[0].number).toBe(1);
    expect(findOpeningChannel(sorted)?.id).toBe(OPENING_CHANNEL_ID);
  });

  it('injects Globo TV Tem Sorocaba as #1 when absent from fallback catalog', () => {
    const raw: Channel[] = [
      makeChannel('1', 'Canal Local', 'https://cdn.test/local.m3u8'),
      makeChannel('2', 'SBT', 'https://cdn.test/sbt.m3u8'),
    ];

    const sorted = prioritizeMainChannels(raw);
    expect(sorted[0].id).toBe(OPENING_CHANNEL_ID);
    expect(sorted[0].name).toBe('Globo TV Tem Sorocaba');
    expect(sorted[0].sources[0].url).toContain('Globo%20Sorocaba%20TV');
    expect(sorted[1].name).toBe('SBT');
    expect(sorted[2].name).toBe('Canal Local');
  });
});
