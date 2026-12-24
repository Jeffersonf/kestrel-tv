import { describe, it, expect } from 'vitest';
import type { Channel } from '../../types';
import { channelsOf, listCategories, searchChannels } from '../channelFilter';
import { parseTheme, resolveTheme } from '../themeService';

const ch = (id: string, name: string, category: string, number?: number): Channel => ({
  id, name, category, number, logo: '', sources: [],
});
const list = [
  ch('a', 'Canal Notícia', 'Notícias', 10),
  ch('b', 'Aberta Um', 'TV Aberta', 11),
  ch('c', 'Outra Coisa', 'Regional', 12),
];

describe('channelFilter', () => {
  it('põe os atalhos primeiro e as categorias na ordem combinada', () => {
    expect(listCategories(list)).toEqual([
      'Principais', 'Favoritos', 'Recentes', 'Todos', 'TV Aberta', 'Notícias', 'Regional',
    ]);
  });

  it('busca sem acento, por categoria e por número', () => {
    expect(searchChannels(list, 'noticia').map((c) => c.id)).toEqual(['a']);
    expect(searchChannels(list, 'regional').map((c) => c.id)).toEqual(['c']);
    expect(searchChannels(list, '11').map((c) => c.id)).toEqual(['b']);
    expect(searchChannels(list, ' ')).toHaveLength(3);
  });

  it('recentes seguem a ordem de uso e ignoram canal que saiu da lista', () => {
    expect(channelsOf('Recentes', list, [], ['c', 'sumiu', 'a']).map((c) => c.id)).toEqual(['c', 'a']);
    expect(channelsOf('Favoritos', list, ['b'], []).map((c) => c.id)).toEqual(['b']);
    expect(channelsOf('TV Aberta', list, [], []).map((c) => c.id)).toEqual(['b']);
  });
});

describe('tema', () => {
  it('escuro é o padrão', () => {
    expect(parseTheme(null)).toBe('dark');
    expect(parseTheme('xyz')).toBe('dark');
    expect(resolveTheme('system', true)).toBe('light');
    expect(resolveTheme('system', false)).toBe('dark');
  });
});
