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
  isVod?: boolean;
  isAdult?: boolean;
  isSaimoVod?: boolean;
}

/**
 * Packs de canais carregáveis diretamente no player privado.
 * O pack "all" unifica automaticamente as principais listas BR de todas as fontes solicitadas.
 */
export const PRIVATE_SOURCE_PACKS: PrivateSourcePack[] = [
  {
    id: 'all',
    label: 'Todos',
    urls: [
      'https://canais-saimo.pages.dev/catalogo.txt',
      'https://raw.githubusercontent.com/xKzin/IPTV-Brazuka/main/IPTV-Brazuka.m3u',
      'https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/aovivo.m3u',
      'https://raw.githubusercontent.com/Ramys/Iptv-Brasil-2026/master/Canais.m3u8',
      'https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/Canais.m3u8.gz',
      'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlists/playlist_brazil.m3u8',
      'https://raw.githubusercontent.com/Llorchico/Pluto/main/pluto_br.m3u',
      'https://raw.githubusercontent.com/iptv-com/iptv/main/lists/brazil.m3u',
      'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/br.m3u',
    ],
  },
  {
    id: 'saimo',
    label: 'Saimo',
    urls: ['https://canais-saimo.pages.dev/catalogo.txt'],
  },
  {
    id: 'saimo-vod',
    label: 'Filmes Saimo',
    urls: [],
    isVod: true,
    isSaimoVod: true,
  },
  {
    id: 'brazuka',
    label: 'Brazuka',
    urls: [
      'https://raw.githubusercontent.com/xKzin/IPTV-Brazuka/main/IPTV-Brazuka.m3u',
      'https://raw.githubusercontent.com/xKzin/IPTV-Brazuka/main/Filmes%20e%20S%C3%A9ries.m3u',
    ],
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
  },
  {
    id: 'free-tv',
    label: 'Free-TV',
    urls: [
      'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlists/playlist_brazil.m3u8',
      'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8',
    ],
  },
  {
    id: 'iptv-com',
    label: 'iptv-com',
    urls: [
      'https://raw.githubusercontent.com/iptv-com/iptv/main/lists/brazil.m3u',
      'https://raw.githubusercontent.com/iptv-com/iptv/main/lists/world.m3u',
    ],
  },
  {
    id: 'iptv-org',
    label: 'iptv-org',
    urls: [
      'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/br.m3u',
      'https://iptv-org.github.io/iptv/index.m3u',
    ],
  },
  {
    id: 'adult',
    label: '+18',
    urls: ['https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/adultos.m3u'],
    isAdult: true,
  },
];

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
    id: 'ext-xkzin',
    name: 'xKzin/IPTV-Brazuka',
    group: 'GitHub',
    url: 'https://github.com/xKzin/IPTV-Brazuka',
  },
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
