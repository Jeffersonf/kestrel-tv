export interface PrivateExternalLink {
  id: string;
  name: string;
  group: 'Sites' | 'Saimo' | 'GitHub';
  url: string;
}

export interface PrivateSourcePack {
  id: string;
  label: string;
  urls: string[];
  /** URLs desta fonte que entram automaticamente na aba "Todos" quando ativa */
  allUrls?: string[];
  isVod?: boolean;
  isAdult?: boolean;
  isSaimoVod?: boolean;
  removable?: boolean;
}

const DISABLED_SOURCES_KEY = 'kestrel_private_disabled_sources_v1';

/**
 * Fontes individuais disponíveis na área privada (todas removíveis pelo usuário).
 */
export const PRIVATE_INDIVIDUAL_SOURCE_PACKS: PrivateSourcePack[] = [
  {
    id: 'saimo',
    label: 'Saimo',
    urls: ['https://canais-saimo.pages.dev/catalogo.txt'],
    allUrls: ['https://canais-saimo.pages.dev/catalogo.txt'],
    removable: true,
  },
  {
    id: 'saimo-vod',
    label: 'Filmes Saimo',
    urls: [],
    isVod: true,
    isSaimoVod: true,
    removable: true,
  },
  {
    id: 'adult',
    label: '+18',
    urls: [
      'https://raw.githubusercontent.com/eklins/FDTV/main/tv/xxx.m3u',
      'https://raw.githubusercontent.com/remytr-org/git_git/master/ReMy_XxX.m3u',
      'https://raw.githubusercontent.com/THEMMMINAT/xxx-IPTV/main/XXX.m3u',
      'https://raw.githubusercontent.com/playem69/iptv/main/playlist.m3u',
      'https://raw.githubusercontent.com/hujingguang/ChinaIPTV/main/xxx.m3u8',
    ],
    isAdult: true,
    removable: true,
  },
  {
    id: 'stream-net-lab',
    label: 'StreamNet',
    urls: [
      'https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/aovivo.m3u',
      'https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/canais.m3u',
      'https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/catalogo.txt',
      'https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/filmes.m3u',
      'https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/vod.m3u',
    ],
    allUrls: ['https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/aovivo.m3u'],
    removable: true,
  },
  {
    id: 'notfakelucas',
    label: 'NotFakeLucas',
    urls: [
      'https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/Canais.m3u8.gz',
      'https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/CanaisBR01.m3u8.gz',
      'https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/CanaisBR02.m3u8.gz',
      'https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/CanaisBR03.m3u8.gz',
      'https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/CanaisBR04.m3u8.gz',
      'https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/CanaisIPTV.m3u8.gz',
      'https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/Filmes-Series.m3u8.gz',
      'https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/MobTV-Extra.m3u8.gz',
    ],
    allUrls: ['https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/Canais.m3u8.gz'],
    removable: true,
  },
  {
    id: 'ramys',
    label: 'Ramys',
    urls: [
      'https://raw.githubusercontent.com/Ramys/Iptv-Brasil-2026/master/Canais.m3u8',
      'https://raw.githubusercontent.com/Ramys/Iptv-Brasil-2026/master/CanaisBR01.m3u8',
      'https://raw.githubusercontent.com/Ramys/Iptv-Brasil-2026/master/CanaisBR02.m3u8',
      'https://raw.githubusercontent.com/Ramys/Iptv-Brasil-2026/master/CanaisBR03.m3u8',
      'https://raw.githubusercontent.com/Ramys/Iptv-Brasil-2026/master/CanaisBR04.m3u8',
      'https://raw.githubusercontent.com/Ramys/Iptv-Brasil-2026/master/Filmes-Series.m3u8',
    ],
    allUrls: ['https://raw.githubusercontent.com/Ramys/Iptv-Brasil-2026/master/Canais.m3u8'],
    removable: true,
  },
  {
    id: 'llorchico',
    label: 'Llorchico',
    urls: [
      'https://raw.githubusercontent.com/Llorchico/Pluto/main/pluto_br.m3u',
      'https://raw.githubusercontent.com/Llorchico/FreeLiveSports/main/freelivesports.m3u',
      'https://raw.githubusercontent.com/Llorchico/Samsung/main/samsung_all.m3u',
      'https://raw.githubusercontent.com/Llorchico/Plex/main/plex_all.m3u',
      'https://raw.githubusercontent.com/Llorchico/LG/main/lg_all.m3u',
      'https://raw.githubusercontent.com/Llorchico/Distro/main/distro_all.m3u',
    ],
    allUrls: ['https://raw.githubusercontent.com/Llorchico/Pluto/main/pluto_br.m3u'],
    removable: true,
  },
  {
    id: 'free-tv',
    label: 'Free-TV',
    urls: [
      'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlists/playlist_brazil.m3u8',
      'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8',
    ],
    allUrls: ['https://raw.githubusercontent.com/Free-TV/IPTV/master/playlists/playlist_brazil.m3u8'],
    removable: true,
  },
  {
    id: 'iptv-com',
    label: 'iptv-com',
    urls: [
      'https://raw.githubusercontent.com/iptv-com/iptv/main/lists/brazil.m3u',
      'https://raw.githubusercontent.com/iptv-com/iptv/main/lists/world.m3u',
    ],
    allUrls: ['https://raw.githubusercontent.com/iptv-com/iptv/main/lists/brazil.m3u'],
    removable: true,
  },
  {
    id: 'iptv-org',
    label: 'iptv-org',
    urls: [
      'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/br.m3u',
      'https://iptv-org.github.io/iptv/index.m3u',
    ],
    allUrls: ['https://raw.githubusercontent.com/iptv-org/iptv/master/streams/br.m3u'],
    removable: true,
  },
];

export function getActiveSourcePacks(disabledIds: string[]): PrivateSourcePack[] {
  const disabledSet = new Set(disabledIds);
  const activeIndividuals = PRIVATE_INDIVIDUAL_SOURCE_PACKS.filter(
    (pack) => !disabledSet.has(pack.id)
  );
  const mergedAllUrls = activeIndividuals.flatMap((pack) => pack.allUrls || []);

  const allPack: PrivateSourcePack = {
    id: 'all',
    label: 'Todos',
    urls: mergedAllUrls,
    removable: false,
  };

  return [allPack, ...activeIndividuals];
}

export const privateSourcesStorage = {
  getDisabledSourceIds(): string[] {
    try {
      if (typeof localStorage === 'undefined') return [];
      const raw = localStorage.getItem(DISABLED_SOURCES_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  },

  saveDisabledSourceIds(ids: string[]): string[] {
    const unique = Array.from(new Set(ids)).filter((id) => id !== 'all');
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(DISABLED_SOURCES_KEY, JSON.stringify(unique));
      }
    } catch {}
    return unique;
  },

  disableSource(id: string): string[] {
    if (id === 'all') return this.getDisabledSourceIds();
    return this.saveDisabledSourceIds([...this.getDisabledSourceIds(), id]);
  },

  restoreSource(id: string): string[] {
    return this.saveDisabledSourceIds(this.getDisabledSourceIds().filter((x) => x !== id));
  },

  restoreAllSources(): string[] {
    return this.saveDisabledSourceIds([]);
  },
};

/**
 * Atalhos externos discretos (menu de links) para os sites e repositórios originais.
 */
export const PRIVATE_EXTERNAL_LINKS: PrivateExternalLink[] = [
  { id: 'ext-autom3u', name: 'AutoM3U', group: 'Sites', url: 'https://autom3u.com/' },
  { id: 'ext-doubo', name: 'Doubo TV', group: 'Sites', url: 'https://doubo.tv/en/' },
  {
    id: 'ext-saimo-dl',
    name: 'Saimo Downloads',
    group: 'Saimo',
    url: 'https://github.com/SaimoTV/saimo-downloads',
  },
  {
    id: 'ext-saimo-canais',
    name: 'Canais Saimo',
    group: 'Saimo',
    url: 'https://canais-saimo.pages.dev/',
  },
  {
    id: 'ext-saimo-filmes',
    name: 'Filmes Saimo',
    group: 'Saimo',
    url: 'https://filmes-saimo.pages.dev/',
  },
  { id: 'ext-freetv', name: 'Free-TV/IPTV', group: 'GitHub', url: 'https://github.com/Free-TV/IPTV' },
  {
    id: 'ext-snl',
    name: 'stream-net-lab/canais-m3u',
    group: 'GitHub',
    url: 'https://github.com/stream-net-lab/canais-m3u',
  },
  {
    id: 'ext-nfl',
    name: 'notfakelucas/Iptv-Brasil-2026',
    group: 'GitHub',
    url: 'https://github.com/notfakelucas/Iptv-Brasil-2026',
  },
  { id: 'ext-llorchico', name: 'Llorchico', group: 'GitHub', url: 'https://github.com/Llorchico' },
  {
    id: 'ext-ramys',
    name: 'Ramys/Iptv-Brasil-2026',
    group: 'GitHub',
    url: 'https://github.com/Ramys/Iptv-Brasil-2026',
  },
  { id: 'ext-iptvcom', name: 'iptv-com/iptv', group: 'GitHub', url: 'https://github.com/iptv-com/iptv' },
  { id: 'ext-iptvorg', name: 'iptv-org/iptv', group: 'GitHub', url: 'https://github.com/iptv-org/iptv' },
];
