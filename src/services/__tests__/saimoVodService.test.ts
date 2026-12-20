import { describe, it, expect } from 'vitest';
import {
  parseIndiceText,
  resolveVodToken,
  parseMoviesText,
  parseSeriesIndexText,
  parseSeriesChunkEpisodes,
  parseBuscaText,
  parseNovidadesJson,
} from '../saimoVodService';

const SAMPLE_INDICE = `base: 0 http://desativado.invalid/up.kiwi/movie/1/
base: 18 https://nixplay.lat/movie/saimo-vods/221097/
base: 19 https://nixplay.lat/series/saimo-vods/221097/
A\t4988\t1542\t0`;

describe('saimoVodService parsers', () => {
  it('parses indice.txt and resolves baseId tokens with automatic .mp4 suffix', () => {
    const bases = parseIndiceText(SAMPLE_INDICE);
    expect(bases[18]).toBe('https://nixplay.lat/movie/saimo-vods/221097/');
    expect(resolveVodToken('18:228194', bases)).toBe(
      'https://nixplay.lat/movie/saimo-vods/221097/228194.mp4'
    );
    expect(resolveVodToken('19:250713/1/1', bases)).toBe(
      'https://nixplay.lat/series/saimo-vods/221097/250713/1/1.mp4'
    );
    expect(resolveVodToken('https://cdn.example.com/video.mkv', bases)).toBe(
      'https://cdn.example.com/video.mkv'
    );
  });

  it('parses filmes-A.txt keeping only HTTPS streams and skipping HTTP/dead hosts', () => {
    const bases = parseIndiceText(SAMPLE_INDICE);
    const moviesTxt =
      'A 100 Passos de Um Sonho (2014)\tdub=0:999,http://encontreaquix.org:80/movie/1.mp4,18:228194\tleg=18:228195';

    const movies = parseMoviesText(moviesTxt, 'A', bases);
    expect(movies).toHaveLength(1);
    expect(movies[0].title).toBe('A 100 Passos de Um Sonho (2014)');
    expect(movies[0].versions.dub).toHaveLength(1);
    expect(movies[0].versions.dub[0].url).toBe(
      'https://nixplay.lat/movie/saimo-vods/221097/228194.mp4'
    );
    expect(movies[0].versions.leg[0].url).toBe(
      'https://nixplay.lat/movie/saimo-vods/221097/228195.mp4'
    );
  });

  it('parses series index and extracts target series episodes from chunk', () => {
    const bases = parseIndiceText(SAMPLE_INDICE);
    const indexTxt = 'A Academia\t2024\t0\t8\nA Acusação\t2020\t0\t4';
    const series = parseSeriesIndexText(indexTxt, 'A');
    expect(series).toHaveLength(2);
    expect(series[0]).toMatchObject({ title: 'A Academia', year: '2024', chunk: 0, episodeCount: 8 });

    const chunkTxt = `@A Academia\t2024
1\t1\tdub\thttp://encontreaquix.org:80/ep1.mp4,19:250713/1/1
1\t2\tdub\t19:250713/1/2
@A Acusação\t2020
1\t1\tdub\t19:999/1/1`;

    const episodes = parseSeriesChunkEpisodes(chunkTxt, 'A Academia', bases);
    expect(episodes).toHaveLength(2);
    expect(episodes[0].sources[0].url).toBe(
      'https://nixplay.lat/series/saimo-vods/221097/250713/1/1.mp4'
    );
  });

  it('parses busca.txt and novidades.json', () => {
    const busca = parseBuscaText('Matrix (1999)\tf\tM\t1999\nBreaking Bad\ts\tB\t2008');
    expect(busca).toHaveLength(2);
    expect(busca[0]).toMatchObject({ title: 'Matrix (1999)', type: 'movie', letter: 'M' });
    expect(busca[1]).toMatchObject({ title: 'Breaking Bad', type: 'series', letter: 'B' });

    const novidades = parseNovidadesJson({
      capa: 'https://image.tmdb.org/t/p/w342',
      rodadas: [
        {
          em: '2026-12-19',
          adicionados: [{ t: 'Filme Teste', tp: 'f', ano: '2026', capa: '/abc.jpg' }],
          atualizados: [{ t: 'Série Teste', tp: 's', ano: '2025', capa: '/xyz.jpg', de: 1, para: 4 }],
        },
      ],
    });
    expect(novidades).toHaveLength(2);
    expect(novidades[0].posterUrl).toBe('https://image.tmdb.org/t/p/w342/abc.jpg');
    expect(novidades[1].note).toBe('Eps 1→4');
  });
});
