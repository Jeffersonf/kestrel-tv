import { describe, it, expect, beforeEach } from 'vitest';
import {
  PRIVATE_INDIVIDUAL_SOURCE_PACKS,
  PRIVATE_EXTERNAL_LINKS,
  getActiveSourcePacks,
  privateSourcesStorage,
} from '../privateSourcesRegistry';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

describe('privateSourcesRegistry', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
    });
  });

  it('does not include IPTV-Brazuka in packs or external links', () => {
    expect(PRIVATE_INDIVIDUAL_SOURCE_PACKS.some((p) => p.id === 'brazuka')).toBe(false);
    expect(
      PRIVATE_INDIVIDUAL_SOURCE_PACKS.some((p) =>
        p.urls.some((u) => u.toLowerCase().includes('brazuka'))
      )
    ).toBe(false);
    expect(
      PRIVATE_EXTERNAL_LINKS.some((l) => l.url.toLowerCase().includes('brazuka'))
    ).toBe(false);
  });

  it('removes disabled sources from active packs and from "Todos" merged URLs', () => {
    const initial = getActiveSourcePacks([]);
    const initialAll = initial.find((p) => p.id === 'all')!;
    expect(initial.some((p) => p.id === 'ramys')).toBe(true);
    expect(initialAll.urls.some((u) => u.includes('Ramys'))).toBe(true);

    const disabled = privateSourcesStorage.disableSource('ramys');
    expect(disabled).toContain('ramys');

    const filtered = getActiveSourcePacks(disabled);
    const filteredAll = filtered.find((p) => p.id === 'all')!;
    expect(filtered.some((p) => p.id === 'ramys')).toBe(false);
    expect(filteredAll.urls.some((u) => u.includes('Ramys'))).toBe(false);

    const restored = privateSourcesStorage.restoreSource('ramys');
    expect(restored).not.toContain('ramys');
    expect(getActiveSourcePacks(restored).some((p) => p.id === 'ramys')).toBe(true);
  });
});
