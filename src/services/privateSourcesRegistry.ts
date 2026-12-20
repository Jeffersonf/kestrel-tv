export type PrivateSourceSection = 'sites' | 'github' | 'saimo';

export interface PrivatePlaylistItem {
  id: string;
  label: string;
  url: string;
  repoUrl?: string;
  isVod?: boolean;
  isAdult?: boolean;
  isGzip?: boolean;
}

export interface PrivateSiteItem {
  id: string;
  name: string;
  description: string;
  url: string;
  badge: string;
}

export interface PrivateGithubSource {
  id: string;
  name: string;
  description: string;
  repoUrl: string;
  playlists: PrivatePlaylistItem[];
}

export interface PrivateSaimoItem {
  id: string;
  name: string;
  description: string;
  url: string;
  secondaryUrl?: string;
  secondaryLabel?: string;
  kind: 'downloads' | 'channels' | 'vod';
  playlist?: PrivatePlaylistItem;
}

export const PRIVATE_SITE_SOURCES: PrivateSiteItem[] = [
  {
    id: 'site-autom3u',
    name: 'AutoM3U',
    description: 'Construtor de playlists M3U e monitor de fontes de TV ao vivo.',
    url: 'https://autom3u.com/',
    badge: 'Ferramenta M3U',
  },
  {
    id: 'site-doubo',
    name: 'Doubo TV',
    description: 'Player IPTV multiplataforma para iPhone, iPad, Mac, Windows e Android.',
    url: 'https://doubo.tv/en/',
    badge: 'Player IPTV',
  },
];

export const PRIVATE_GITHUB_SOURCES: PrivateGithubSource[] = [
  {
    id: 'gh-free-tv',
    name: 'Free-TV / IPTV',
    description: 'Listas curadas de TV aberta gratuita organizadas por país e catálogo global.',
    repoUrl: 'https://github.com/Free-TV/IPTV',
    playlists: [
      {
        id: 'free-tv-br',
        label: 'Brasil',
        url: 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlists/playlist_brazil.m3u8',
        repoUrl: 'https://github.com/Free-TV/IPTV',
      },
      {
        id: 'free-tv-global',
        label: 'Global',
        url: 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8',
        repoUrl: 'https://github.com/Free-TV/IPTV',
      },
    ],
  },
  {
    id: 'gh-xkzin',
    name: 'xKzin / IPTV-Brazuka',
    description: 'Lista brasileira IPTV-Brazuka com canais ao vivo e catálogo separado de filmes e séries.',
    repoUrl: 'https://github.com/xKzin/IPTV-Brazuka',
    playlists: [
      {
        id: 'xkzin-main',
        label: 'IPTV Brazuka',
        url: 'https://raw.githubusercontent.com/xKzin/IPTV-Brazuka/main/IPTV-Brazuka.m3u',
        repoUrl: 'https://github.com/xKzin/IPTV-Brazuka',
      },
      {
        id: 'xkzin-vod',
        label: 'Filmes e Séries',
        url: 'https://raw.githubusercontent.com/xKzin/IPTV-Brazuka/main/Filmes%20e%20S%C3%A9ries.m3u',
        repoUrl: 'https://github.com/xKzin/IPTV-Brazuka',
        isVod: true,
      },
    ],
  },
  {
    id: 'gh-stream-net-lab',
    name: 'stream-net-lab / canais-m3u',
    description: 'Catálogo completo com listas separadas para ao vivo, filmes, VOD, Saimo TXT e +18.',
    repoUrl: 'https://github.com/stream-net-lab/canais-m3u',
    playlists: [
      {
        id: 'snl-catalogo',
        label: 'Catálogo TXT',
        url: 'https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/catalogo.txt',
        repoUrl: 'https://github.com/stream-net-lab/canais-m3u',
      },
      {
        id: 'snl-aovivo',
        label: 'Ao Vivo',
        url: 'https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/aovivo.m3u',
        repoUrl: 'https://github.com/stream-net-lab/canais-m3u',
      },
      {
        id: 'snl-canais',
        label: 'Canais',
        url: 'https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/canais.m3u',
        repoUrl: 'https://github.com/stream-net-lab/canais-m3u',
      },
      {
        id: 'snl-completa',
        label: 'Completa',
        url: 'https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/completa.m3u',
        repoUrl: 'https://github.com/stream-net-lab/canais-m3u',
      },
      {
        id: 'snl-filmes',
        label: 'Filmes',
        url: 'https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/filmes.m3u',
        repoUrl: 'https://github.com/stream-net-lab/canais-m3u',
        isVod: true,
      },
      {
        id: 'snl-vod',
        label: 'VOD',
        url: 'https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/vod.m3u',
        repoUrl: 'https://github.com/stream-net-lab/canais-m3u',
        isVod: true,
      },
      {
        id: 'snl-adultos',
        label: 'Adultos (+18)',
        url: 'https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/adultos.m3u',
        repoUrl: 'https://github.com/stream-net-lab/canais-m3u',
        isAdult: true,
      },
    ],
  },
  {
    id: 'gh-notfakelucas',
    name: 'notfakelucas / Iptv-Brasil-2026',
    description: 'Playlists brasileiras 2026 compactadas em .m3u8.gz (descompressão automática no app).',
    repoUrl: 'https://github.com/notfakelucas/Iptv-Brasil-2026',
    playlists: [
      {
        id: 'nfl-canais',
        label: 'Canais (.gz)',
        url: 'https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/Canais.m3u8.gz',
        repoUrl: 'https://github.com/notfakelucas/Iptv-Brasil-2026',
        isGzip: true,
      },
      {
        id: 'nfl-br01',
        label: 'Canais BR01',
        url: 'https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/CanaisBR01.m3u8.gz',
        repoUrl: 'https://github.com/notfakelucas/Iptv-Brasil-2026',
        isGzip: true,
      },
      {
        id: 'nfl-br02',
        label: 'Canais BR02',
        url: 'https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/CanaisBR02.m3u8.gz',
        repoUrl: 'https://github.com/notfakelucas/Iptv-Brasil-2026',
        isGzip: true,
      },
      {
        id: 'nfl-br03',
        label: 'Canais BR03',
        url: 'https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/CanaisBR03.m3u8.gz',
        repoUrl: 'https://github.com/notfakelucas/Iptv-Brasil-2026',
        isGzip: true,
      },
      {
        id: 'nfl-br04',
        label: 'Canais BR04',
        url: 'https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/CanaisBR04.m3u8.gz',
        repoUrl: 'https://github.com/notfakelucas/Iptv-Brasil-2026',
        isGzip: true,
      },
      {
        id: 'nfl-iptv',
        label: 'Canais IPTV',
        url: 'https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/CanaisIPTV.m3u8.gz',
        repoUrl: 'https://github.com/notfakelucas/Iptv-Brasil-2026',
        isGzip: true,
      },
      {
        id: 'nfl-vod',
        label: 'Filmes e Séries',
        url: 'https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/Filmes-Series.m3u8.gz',
        repoUrl: 'https://github.com/notfakelucas/Iptv-Brasil-2026',
        isVod: true,
        isGzip: true,
      },
      {
        id: 'nfl-mobtv',
        label: 'MobTV Extra',
        url: 'https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/MobTV-Extra.m3u8.gz',
        repoUrl: 'https://github.com/notfakelucas/Iptv-Brasil-2026',
        isGzip: true,
      },
    ],
  },
  {
    id: 'gh-llorchico',
    name: 'Llorchico (Coleção IPTV & FAST)',
    description: 'Perfil com múltiplos repositórios FAST (Pluto, Samsung, Plex, LG, Distro, esportes e listas regionais).',
    repoUrl: 'https://github.com/Llorchico',
    playlists: [
      {
        id: 'll-pluto-br',
        label: 'Pluto TV BR',
        url: 'https://raw.githubusercontent.com/Llorchico/Pluto/main/pluto_br.m3u',
        repoUrl: 'https://github.com/Llorchico/Pluto',
      },
      {
        id: 'll-pluto-all',
        label: 'Pluto TV All',
        url: 'https://raw.githubusercontent.com/Llorchico/Pluto/main/pluto_all.m3u',
        repoUrl: 'https://github.com/Llorchico/Pluto',
      },
      {
        id: 'll-samsung',
        label: 'Samsung TV All',
        url: 'https://raw.githubusercontent.com/Llorchico/Samsung/main/samsung_all.m3u',
        repoUrl: 'https://github.com/Llorchico/Samsung',
      },
      {
        id: 'll-plex',
        label: 'Plex All',
        url: 'https://raw.githubusercontent.com/Llorchico/Plex/main/plex_all.m3u',
        repoUrl: 'https://github.com/Llorchico/Plex',
      },
      {
        id: 'll-lg',
        label: 'LG Channels All',
        url: 'https://raw.githubusercontent.com/Llorchico/LG/main/lg_all.m3u',
        repoUrl: 'https://github.com/Llorchico/LG',
      },
      {
        id: 'll-distro',
        label: 'Distro TV All',
        url: 'https://raw.githubusercontent.com/Llorchico/Distro/main/distro_all.m3u',
        repoUrl: 'https://github.com/Llorchico/Distro',
      },
      {
        id: 'll-sports',
        label: 'FreeLiveSports',
        url: 'https://raw.githubusercontent.com/Llorchico/FreeLiveSports/main/freelivesports.m3u',
        repoUrl: 'https://github.com/Llorchico/FreeLiveSports',
      },
      {
        id: 'll-ar',
        label: 'Iptv-github (AR)',
        url: 'https://raw.githubusercontent.com/Llorchico/Iptv-github/main/argentina.m3u',
        repoUrl: 'https://github.com/Llorchico/Iptv-github',
      },
      {
        id: 'll-es',
        label: 'Iptv-github (ES)',
        url: 'https://raw.githubusercontent.com/Llorchico/Iptv-github/main/espa%C3%B1a.m3u',
        repoUrl: 'https://github.com/Llorchico/Iptv-github',
      },
      {
        id: 'll-us',
        label: 'Iptv-github (US)',
        url: 'https://raw.githubusercontent.com/Llorchico/Iptv-github/main/estados_unidos.m3u',
        repoUrl: 'https://github.com/Llorchico/Iptv-github',
      },
    ],
  },
  {
    id: 'gh-ramys',
    name: 'Ramys / Iptv-Brasil-2026',
    description: 'Listas M3U8 de canais brasileiros 2026 (Canais, BR01–BR04 e Filmes/Séries).',
    repoUrl: 'https://github.com/Ramys/Iptv-Brasil-2026',
    playlists: [
      {
        id: 'ramys-canais',
        label: 'Canais',
        url: 'https://raw.githubusercontent.com/Ramys/Iptv-Brasil-2026/master/Canais.m3u8',
        repoUrl: 'https://github.com/Ramys/Iptv-Brasil-2026',
      },
      {
        id: 'ramys-br01',
        label: 'Canais BR01',
        url: 'https://raw.githubusercontent.com/Ramys/Iptv-Brasil-2026/master/CanaisBR01.m3u8',
        repoUrl: 'https://github.com/Ramys/Iptv-Brasil-2026',
      },
      {
        id: 'ramys-br02',
        label: 'Canais BR02',
        url: 'https://raw.githubusercontent.com/Ramys/Iptv-Brasil-2026/master/CanaisBR02.m3u8',
        repoUrl: 'https://github.com/Ramys/Iptv-Brasil-2026',
      },
      {
        id: 'ramys-br03',
        label: 'Canais BR03',
        url: 'https://raw.githubusercontent.com/Ramys/Iptv-Brasil-2026/master/CanaisBR03.m3u8',
        repoUrl: 'https://github.com/Ramys/Iptv-Brasil-2026',
      },
      {
        id: 'ramys-br04',
        label: 'Canais BR04',
        url: 'https://raw.githubusercontent.com/Ramys/Iptv-Brasil-2026/master/CanaisBR04.m3u8',
        repoUrl: 'https://github.com/Ramys/Iptv-Brasil-2026',
      },
      {
        id: 'ramys-vod',
        label: 'Filmes e Séries',
        url: 'https://raw.githubusercontent.com/Ramys/Iptv-Brasil-2026/master/Filmes-Series.m3u8',
        repoUrl: 'https://github.com/Ramys/Iptv-Brasil-2026',
        isVod: true,
      },
    ],
  },
  {
    id: 'gh-iptv-com',
    name: 'iptv-com / iptv',
    description: 'Playlists públicas mantidas para Brasil e canais internacionais.',
    repoUrl: 'https://github.com/iptv-com/iptv',
    playlists: [
      {
        id: 'iptv-com-br',
        label: 'Brasil',
        url: 'https://raw.githubusercontent.com/iptv-com/iptv/main/lists/brazil.m3u',
        repoUrl: 'https://github.com/iptv-com/iptv',
      },
      {
        id: 'iptv-com-world',
        label: 'World',
        url: 'https://raw.githubusercontent.com/iptv-com/iptv/main/lists/world.m3u',
        repoUrl: 'https://github.com/iptv-com/iptv',
      },
    ],
  },
  {
    id: 'gh-iptv-org',
    name: 'iptv-org / iptv',
    description: 'Maior diretório aberto de canais IPTV do mundo (lista Brasil e índice global).',
    repoUrl: 'https://github.com/iptv-org/iptv',
    playlists: [
      {
        id: 'iptv-org-br',
        label: 'Brasil',
        url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/br.m3u',
        repoUrl: 'https://github.com/iptv-org/iptv',
      },
      {
        id: 'iptv-org-global',
        label: 'Index Global',
        url: 'https://iptv-org.github.io/iptv/index.m3u',
        repoUrl: 'https://github.com/iptv-org/iptv',
      },
    ],
  },
];

export const PRIVATE_SAIMO_SOURCES: PrivateSaimoItem[] = [
  {
    id: 'saimo-downloads',
    name: 'Saimo Downloads',
    description: 'Repositório oficial com instaladores e versões de lançamento do Saimo TV.',
    url: 'https://github.com/SaimoTV/saimo-downloads',
    secondaryUrl: 'https://github.com/SaimoTV/saimo-downloads/releases',
    secondaryLabel: 'Abrir Releases',
    kind: 'downloads',
  },
  {
    id: 'saimo-canais',
    name: 'Canais Saimo',
    description: 'Catálogo ao vivo completo do Saimo (sem filtro +18 dentro da área privada).',
    url: 'https://canais-saimo.pages.dev/',
    kind: 'channels',
    playlist: {
      id: 'saimo-canais-live',
      label: 'Canais Saimo (Completo)',
      url: 'https://canais-saimo.pages.dev/catalogo.txt',
      repoUrl: 'https://canais-saimo.pages.dev/',
    },
  },
  {
    id: 'saimo-filmes',
    name: 'Filmes Saimo (VOD)',
    description: 'Catálogo integrado de filmes e séries sob demanda com novidades, busca e seleção A–Z.',
    url: 'https://filmes-saimo.pages.dev/',
    kind: 'vod',
  },
];
